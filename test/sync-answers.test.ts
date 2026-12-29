import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mock, test } from 'node:test';

import { createItem } from '../src/db/queries/trip';
import { createTrip } from '../src/db/queries/trips';
import { sync } from '../src/db/sync/engine';
import { supabaseRemote } from '../src/db/sync/remote';
import { SYNC_TABLES } from '../src/db/sync/tables';
import { setupDatabase, setupPhone } from './db';
import { FakeServer, serverColumns } from './fake-server';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

/** Each type of the server as JSON has it. */
const EXAMPLES: Record<string, unknown> = {
  uuid: randomUUID(), text: 'x', date: '2027-01-16', boolean: false, integer: 1, bigint: 1_800_000_000_000, double: 0.5, jsonb: {},
};

test('every row the server can have passes its check', () => {
  const server = serverColumns();
  for (const { name, columns, answer } of SYNC_TABLES) {
    const all = columns.map((column) => ({ column: column.name, ...server.get(`${name}.${column.name}`)! }));
    const full = Object.fromEntries(all.map(({ column, type }) => [column, EXAMPLES[type]]));
    assert.ok(Object.values(full).every((value) => value !== undefined), `${name}: a type with no example`);
    answer.parse(full);
    // As empty as the server allows.
    answer.parse(Object.fromEntries(all.map(({ column, required }) => [column, required ? full[column] : null])));
    // And a wrong type is seen in every column but the free JSON.
    for (const { column, type } of all) {
      if (type !== 'jsonb') assert.ok(answer.safeParse({ ...full, [column]: ['wrong'] }).error, `${name}.${column}`);
    }
  }
});

test('one wrong row waits, the others come in, and the log does not say what was in it', async () => {
  const server = new FakeServer();
  const a = await setupDatabase();
  const b = await setupPhone('phone-b');
  const tripId = createTrip({ title: 'Lisbon', companions: [] });
  const [tram, tower] = ['Tram 28', 'Secret tower'].map((title) => createItem({ tripId, kind: 'activity', title, personIds: [] }));
  await sync(a.db, server.remote(USER_A), USER_A, { pull: true });
  server.join(tripId, USER_B, randomUUID(), 'Ben');

  const items = server.table('items');
  const good = items.get(tower)!;
  items.set(tower, { ...good, title: { text: 'Secret tower' } });
  // A newer app's kind and column are no problem.
  items.set(tram, { ...items.get(tram)!, kind: 'balloon', color: 'red' });

  const log = mock.method(console, 'error', () => {});
  const syncB = () => sync(b.db, server.remote(USER_B), USER_B, { pull: true });
  const titles = () => b.raw.prepare('SELECT title FROM items ORDER BY title').all().map((row) => row.title);
  for (let minute = 0; minute < 3; minute++) await syncB();
  assert.deepEqual(titles(), ['Tram 28']);
  assert.equal(log.mock.callCount(), 1, 'told once, not every minute');
  const text = log.mock.calls[0].arguments.map(String).join(' ');
  assert.match(text, /items: .*expected string/);
  assert.match(text, /at title/);
  assert.doesNotMatch(text, /Secret/);
  log.mock.restore();

  items.set(tower, good);
  await syncB();
  assert.deepEqual(titles(), ['Secret tower', 'Tram 28']);
});

test('a page that cannot say where the next one starts stops the sync', async () => {
  let answer: unknown;
  globalThis.fetch = async () => Response.json(answer);
  const remote = supabaseRemote(USER_A);
  const changes = () => remote.changes('trips', { at: '1970-01-01T00:00:00+00:00', id: USER_A }, 500);
  answer = [{ id: 'trip-1', title: 'Lisbon' }];
  await assert.rejects(changes(), /Something went wrong/);
  answer = [{ id: 'trip-1', server_updated_at: '2026-12-21T00:00:00.001234+00:00', title: 'Lisbon' }];
  assert.deepEqual(await changes(), answer, 'the whole row is still there');
  answer = [{ trip_id: 'trip-1' }];
  assert.deepEqual(await remote.myTripIds(), ['trip-1']);
  answer = [{ trip_id: null }];
  await assert.rejects(remote.myTripIds());
});
