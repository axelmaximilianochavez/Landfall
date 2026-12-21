import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { eq } from 'drizzle-orm';

import { createTrip } from '../db/queries/trips';
import { trips } from '../db/schema';
import journal from '../drizzle/meta/_journal.json';
import { setupDatabase } from './db';

/** Runs one migration file the way drizzle does: statement by statement. */
function runMigration(raw: DatabaseSync, tag: string) {
  const sql = readFileSync(new URL(`../drizzle/${tag}.sql`, import.meta.url), 'utf8');
  for (const statement of sql.split('--> statement-breakpoint')) raw.exec(statement);
}

function outbox(raw: DatabaseSync): string[] {
  return raw
    .prepare('SELECT table_name, row_id FROM sync_outbox ORDER BY seq')
    .all()
    .map((row) => `${row.table_name}:${row.row_id}`);
}

test('the first fill takes every row of live trips, and nothing from deleted trips', () => {
  const raw = new DatabaseSync(':memory:');
  const tags = journal.entries.map((entry) => entry.tag);
  const outboxAt = tags.indexOf('0006_sync_outbox');
  tags.slice(0, outboxAt).forEach((tag) => runMigration(raw, tag));

  raw.exec(`
    INSERT INTO trips (id, title, deleted_at) VALUES ('t1', 'Live', NULL), ('t2', 'Gone', 1);
    INSERT INTO people (id, trip_id, display_name) VALUES ('p1', 't1', 'Me'), ('p2', 't2', 'Me');
    INSERT INTO segments (id, trip_id, name) VALUES ('s1', 't1', 'Tokyo');
    INSERT INTO items (id, trip_id, kind, title) VALUES ('i1', 't1', 'activity', 'Ramen'), ('i2', 't2', 'activity', 'Old');
    INSERT INTO item_people (id, item_id, person_id) VALUES ('ip1', 'i1', 'p1'), ('ip2', 'i2', 'p2');
    INSERT INTO expenses (id, trip_id, description, amount_minor, currency, paid_by_person_id, spent_at)
      VALUES ('e1', 't1', 'Taxi', 1000, 'JPY', 'p1', 1), ('e2', 't2', 'Old', 500, 'JPY', 'p2', 1);
    INSERT INTO expense_shares (id, expense_id, person_id, share_amount_minor)
      VALUES ('es1', 'e1', 'p1', 1000), ('es2', 'e2', 'p2', 500);
  `);
  tags.slice(outboxAt).forEach((tag) => runMigration(raw, tag));

  assert.deepEqual(outbox(raw), [
    'trips:t1',
    'people:p1',
    'segments:s1',
    'items:i1',
    'item_people:ip1',
    'expenses:e1',
    'expense_shares:es1',
  ]);
});

test('every insert and update lands in the outbox once, unless it came from the server', async () => {
  const { db, raw } = await setupDatabase();

  const tripId = createTrip({ title: 'Kyoto', companions: ['Ana'] });
  const filled = outbox(raw);
  assert.equal(filled.filter((entry) => entry.startsWith('people:')).length, 2);
  assert.ok(filled.includes(`trips:${tripId}`));

  raw.exec('DELETE FROM sync_outbox');
  db.update(trips).set({ title: 'Kyoto!' }).where(eq(trips.id, tripId)).run();
  const firstSeq = raw.prepare('SELECT seq FROM sync_outbox').get()?.seq as number;
  db.update(trips).set({ title: 'Kyoto again' }).where(eq(trips.id, tripId)).run();
  assert.deepEqual(outbox(raw), [`trips:${tripId}`]);
  assert.ok((raw.prepare('SELECT seq FROM sync_outbox').get()?.seq as number) > firstSeq);

  raw.exec('DELETE FROM sync_outbox');
  raw.exec(`INSERT INTO sync_state (key) VALUES ('applying_remote')`);
  db.update(trips).set({ title: 'From the server' }).where(eq(trips.id, tripId)).run();
  raw.exec(`DELETE FROM sync_state WHERE key = 'applying_remote'`);
  assert.deepEqual(outbox(raw), []);
});
