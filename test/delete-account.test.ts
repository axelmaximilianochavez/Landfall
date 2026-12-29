import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { eraseAccount, eraseDatabase } from '../src/db/erase';
import { addPhoto } from '../src/db/queries/photos';
import { createExpense } from '../src/db/queries/expense';
import { createItem } from '../src/db/queries/trip';
import { createTrip } from '../src/db/queries/trips';
import { sync } from '../src/db/sync/engine';
import { isMyTrip } from '../src/lib/trip-friends';
import { setupDatabase, setupPhone } from './db';
import { FakeServer } from './fake-server';

// Phone A deletes the account. Phone B is a friend.
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const server = new FakeServer();
const phoneA = await setupDatabase();
const phoneB = await setupPhone('phone-b');
const syncA = () => sync(phoneA.db, server.remote(USER_A), USER_A, { pull: true });
const syncB = () => sync(phoneB.db, server.remote(USER_B), USER_B, { pull: true });

const tripId = createTrip({ title: 'Lisbon', companions: [] });
const me = phoneA.raw.prepare('SELECT id FROM people').get()?.id as string;
const itemId = createItem({ tripId, kind: 'activity', title: 'Tram 28', personIds: [me] });
createExpense({
  tripId,
  description: 'Dinner',
  amountMinor: 9000,
  currency: 'JPY',
  spentAt: new Date(),
  paidByPersonId: me,
  coveredPersonIds: [me],
});

const tables = () =>
  phoneA.raw
    .prepare(`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite%'`)
    .all()
    .map((table) => table.name as string);
const rowsIn = (name: string) => phoneA.raw.prepare(`SELECT count(*) AS n FROM "${name}"`).get()?.n as number;

test('the friend keeps the event, and it is theirs now', async () => {
  await syncA();
  server.join(tripId, USER_B, randomUUID(), 'Ben');
  await syncB();
  phoneB.raw.exec('DELETE FROM unread');

  server.deleteAccount(USER_A);
  await syncB();
  const trip = phoneB.db.query.trips.findFirst({ with: { people: true, expenses: true } }).sync()!;
  assert.equal(trip.ownerUserId, USER_B);
  assert.equal(isMyTrip(trip), true, 'Ben can delete and lock it');
  const left = trip.people.find((person) => person.id === me)!;
  assert.equal(left.userId, null);
  assert.equal(left.isSelf, false);
  assert.ok(left.displayName, 'the name stays');
  assert.equal(trip.expenses[0].paidByPersonId, me, 'and so do the costs');
  assert.equal(phoneB.raw.prepare('SELECT count(*) AS n FROM unread').get()?.n, 0, 'it is not marked as news');
});

test('a second phone of the deleted account cannot bring anything back', async () => {
  createItem({ tripId, kind: 'activity', title: 'Too late' });
  createTrip({ title: 'Ghost', companions: [] });
  await syncA();
  assert.deepEqual([...server.table('trips').values()].map((trip) => trip.title), ['Lisbon']);
  assert.equal([...server.table('items').values()].length, 1);
});

test('the phone ends up empty, like a new one', () => {
  phoneA.raw.exec(`
    INSERT INTO photo_trash (path) VALUES ('x.jpg');
    INSERT INTO unread (id, trip_id, kind) VALUES ('x', 'y', 'item');
    CREATE TABLE added_later (id TEXT);
    INSERT INTO added_later VALUES ('x')`);
  addPhoto({ tripId, itemId, uri: 'file:///a/1.jpg', takenAt: new Date() } as never);
  assert.ok(rowsIn('trips') && rowsIn('sync_outbox') && rowsIn('sync_state'));

  eraseDatabase(phoneA.db);
  const full = tables().filter((name) => rowsIn(name) > 0);
  assert.deepEqual(full, ['__drizzle_migrations'], 'only the list of migrations is left');
  assert.ok(createTrip({ title: 'New start', companions: [] }), 'and it still works');
});

test('the photo files go first, then the account', async () => {
  const did: string[] = [];
  const answers = [['1.jpg', '2.jpg'], ['3.jpg'], []];
  await eraseAccount({
    deleteAccount: async () => {
      did.push('ask');
      return answers.shift()!;
    },
    removeFiles: async (paths) => void did.push(...paths),
  });
  assert.deepEqual(did, ['ask', '1.jpg', '2.jpg', 'ask', '3.jpg', 'ask']);
});

test('it stops with an error when files cannot be removed', async () => {
  const stuck = { deleteAccount: async () => ['1.jpg'], removeFiles: async () => {} };
  await assert.rejects(eraseAccount(stuck), /could not be removed/);
  const offline = { deleteAccount: async () => ['1.jpg'], removeFiles: () => Promise.reject(new Error('offline')) };
  await assert.rejects(eraseAccount(offline), /offline/);
});
