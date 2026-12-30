import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { beforeEach, test } from 'node:test';

import { createExpense, deleteExpense } from '../src/db/queries/expense';
import { createItem, updateItem } from '../src/db/queries/trip';
import { createTrip } from '../src/db/queries/trips';
import { findUnread, markSeen } from '../src/db/queries/unread';
import { sync } from '../src/db/sync/engine';
import type { Row } from '../src/db/sync/tables';
import { RATE_PENDING } from '../src/lib/money';
import { setupDatabase } from './db';
import { FakeServer } from './fake-server';

// This phone is A's. The friend, Bea, writes to the server directly.
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const server = new FakeServer();
const phone = await setupDatabase();
const syncA = () => sync(phone.db, server.remote(USER_A), USER_A, { pull: true });
/** What is new now, like ['expense', 'item']. */
const news = () => findUnread().all().map((row) => row.kind).sort();

const tripId = createTrip({ title: 'Lisbon' });
const itemId = createItem({ tripId, kind: 'activity', title: 'Tram 28' });
const me = phone.raw.prepare('SELECT id FROM people').get()?.id as string;
const expenseId = createExpense({
  tripId, description: 'Dinner', category: 'food', amountMinor: 3000, currency: 'JPY',
  paidByPersonId: me, spentAt: new Date(), coveredPersonIds: [me],
});
await syncA();
const bea = randomUUID();
server.join(tripId, USER_B, bea, 'Bea');

/** Bea adds a row, or changes the one with this id. */
function friendSaves(table: string, id: string, values: Row) {
  const old = server.table(table).get(id);
  const now = Math.max(Date.now(), ((old?.updated_at as number) ?? 0) + 1);
  const blank = { id, created_at: now, deleted_at: null, trip_id: tripId };
  server.write(USER_B, table, [{ ...(old ?? blank), ...values, updated_at: now }]);
}
const photo = () => ({ item_id: itemId, taken_at: 1, title: null, storage_path: null });

beforeEach(() => phone.raw.exec('DELETE FROM unread'));

test('a friend who joins is new, your own changes are not', async () => {
  updateItem({ id: itemId, kind: 'activity', title: 'Tram 28, early' });
  await syncA();
  assert.deepEqual(news(), ['person']);
  await syncA();
  assert.equal(news().length, 1, 'syncing again adds nothing');
});

test('3 photos on one place are one new thing, and it goes away when opened', async () => {
  const ids = [randomUUID(), randomUUID(), randomUUID()];
  for (const id of ids) friendSaves('photos', id, photo());
  await syncA();
  assert.deepEqual(findUnread().all(), [{ id: itemId, tripId, kind: 'item' }]);

  markSeen([itemId]);
  assert.deepEqual(news(), []);
  // The photo files finish uploading a moment later: nothing new for you.
  for (const id of ids) friendSaves('photos', id, { storage_path: `${tripId}/${id}.jpg` });
  await syncA();
  assert.deepEqual(news(), []);
});

test('a changed place and expense are new again', async () => {
  friendSaves('items', itemId, { title: 'Tram 28, late' });
  friendSaves('expenses', expenseId, { amount_minor: 4000 });
  await syncA();
  assert.deepEqual(news(), ['expense', 'item']);
});

test('a flight a friend refreshed is not news, one they changed is', async () => {
  const flight = { kind: 'flight', seat: '1A', gate: '10', from: 'NRT' } as const;
  const id = createItem({ tripId, kind: 'flight', title: 'TP 1', details: flight });
  await syncA();
  // The server gives the fields back in its own order.
  const refreshed = {
    lookedUpAt: '2027-01-01T09:00:00Z', from: 'NRT', gate: '22', seat: '1A', kind: 'flight', liveStatus: 'Expected',
  };
  friendSaves('items', id, { details: refreshed });
  await syncA();
  assert.deepEqual(news(), []);
  const saved = phone.raw.prepare('SELECT details FROM items WHERE id = ?').get(id)?.details as string;
  assert.equal(JSON.parse(saved).gate, '22', 'you still get the new gate');

  for (const change of [{ gate: '30' }, { seat: '2B', lookedUpAt: '2027-01-01T10:00:00Z' }]) {
    friendSaves('items', id, { details: { ...refreshed, ...change } });
    await syncA();
    assert.deepEqual(news(), ['item'], JSON.stringify(change));
    markSeen([id]);
  }
  friendSaves('items', id, { title: 'TP 2', details: { ...refreshed, seat: '2B', lookedUpAt: '2027-01-01T11:00:00Z' } });
  await syncA();
  assert.deepEqual(news(), ['item'], 'another flight number');
});

test('an exchange rate the app fills in later is not news', async () => {
  friendSaves('expenses', expenseId, { currency: 'EUR', rate_to_base_micros: RATE_PENDING });
  await syncA();
  assert.deepEqual(news(), ['expense']);
  markSeen([expenseId]);
  friendSaves('expenses', expenseId, { rate_to_base_micros: 165_123_456 });
  await syncA();
  assert.deepEqual(news(), []);
});

test("photos of the event itself are one new thing, on its Details page", async () => {
  for (const id of [randomUUID(), randomUUID()]) friendSaves('photos', id, { ...photo(), item_id: null });
  await syncA();
  assert.deepEqual(findUnread().all(), [{ id: tripId, tripId, kind: 'photo' }]);
});

test("a friend's new name is not news", async () => {
  friendSaves('people', bea, { display_name: 'Beatriz' });
  await syncA();
  assert.deepEqual(news(), []);
});

test('deleted things do not count, whoever deletes them', async () => {
  friendSaves('items', itemId, { title: 'Tram 15' });
  friendSaves('expenses', expenseId, { amount_minor: 5000 });
  await syncA();
  assert.equal(news().length, 2);
  deleteExpense(expenseId);
  friendSaves('items', itemId, { deleted_at: Date.now() });
  await syncA();
  assert.deepEqual(news(), []);
});

test('a trip you just joined starts at zero, and counts from then on', async () => {
  const rome = randomUUID();
  const blank = { created_at: 1, updated_at: 1, deleted_at: null };
  server.write(USER_B, 'trips', [{ ...blank, id: rome, title: 'Rome', base_currency: 'EUR', owner_user_id: USER_B }]);
  const colosseum = { ...blank, id: randomUUID(), trip_id: rome, kind: 'activity', title: 'Colosseum', is_all_day: false, sort_order: 0 };
  server.write(USER_B, 'items', [colosseum]);
  server.join(rome, USER_A, randomUUID(), 'Axel');
  await syncA();
  assert.equal(phone.raw.prepare('SELECT count(*) AS n FROM items WHERE trip_id = ?').get(rome)?.n, 1);
  assert.deepEqual(news(), []);

  server.write(USER_B, 'items', [{ ...colosseum, id: randomUUID(), title: 'Pantheon' }]);
  await syncA();
  assert.deepEqual(news(), ['item']);
});
