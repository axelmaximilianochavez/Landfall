import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { renameSelf } from '../src/db/queries/account';
import { createExpense } from '../src/db/queries/expense';
import { createItem, findTrip, isOnTrip, saveStops, updateItem } from '../src/db/queries/trip';
import { createTrip, deleteTrip, setTripAlbum, setTripLock } from '../src/db/queries/trips';
import { OtherAccountError, pull, sync } from '../src/db/sync/engine';
import { pairId } from '../src/lib/id';
import { rateToMicros } from '../src/lib/money';
import { isCreator, isMyTrip } from '../src/lib/trip-friends';
import { setupDatabase, setupPhone } from './db';
import { FakeServer } from './fake-server';

// Phone A is the app's own database, so the app's query functions write to it.
// Phone B belongs to a friend. Both talk to the same fake server.
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const server = new FakeServer();
const phoneA = await setupDatabase();
const phoneB = await setupPhone('phone-b');
const backups: string[] = [];

const syncA = () => sync(phoneA.db, server.remote(USER_A), USER_A, { pull: true, backup: () => backups.push('A') });
const syncB = () => sync(phoneB.db, server.remote(USER_B), USER_B, { pull: true, backup: () => backups.push('B') });

const one = (raw: DatabaseSync, query: string, ...params: (string | number)[]) =>
  raw.prepare(query).get(...params) as Record<string, unknown> | undefined;
const tripOn = ({ db }: typeof phoneA, id: string) =>
  db.query.trips.findFirst({ where: (trips, { eq }) => eq(trips.id, id), with: { people: true } }).sync()!;
const outboxSize = (raw: DatabaseSync) => one(raw, 'SELECT count(*) AS n FROM sync_outbox')?.n;

const tripId = createTrip({ title: 'Lisbon', companions: ['Ana'] });
const person = (name: string) => one(phoneA.raw, 'SELECT id FROM people WHERE display_name = ?', name)?.id as string;
const [me, ana] = [person('Me'), person('Ana')];
const itemId = createItem({
  tripId,
  kind: 'flight',
  title: 'TP 1234',
  isAllDay: true,
  details: { flightNumber: 'TP1234' } as never,
  personIds: [me, ana],
});
const bea = randomUUID();

test('the first sync backs up, uploads every trip, and fills in your account', async () => {
  // A join row from before pairId existed.
  const oldItem = createItem({ tripId, kind: 'activity', title: 'Tram 28' });
  phoneA.raw.prepare('INSERT INTO item_people (id, item_id, person_id) VALUES (?, ?, ?)').run(randomUUID(), oldItem, me);

  const result = await syncA();
  assert.deepEqual(backups, ['A']);
  assert.equal(result.failed, 0);
  assert.equal(outboxSize(phoneA.raw), 0);

  assert.equal(server.table('trips').get(tripId)?.owner_user_id, USER_A);
  assert.equal(server.table('people').get(me)?.user_id, USER_A);
  assert.equal(server.table('people').get(ana)?.user_id, null);
  for (const row of server.table('item_people').values()) {
    assert.equal(row.id, pairId(row.item_id as string, row.person_id as string));
  }
  const flight = server.table('items').get(itemId);
  assert.equal(flight?.is_all_day, true);
  assert.deepEqual(flight?.details, { flightNumber: 'TP1234' });

  const again = await syncA();
  assert.equal(again.pushed, 0, 'nothing left to send');
  assert.deepEqual(backups, ['A'], 'the backup runs only once');
});

test('the invite screen knows if you are already on the trip', () => {
  assert.equal(isOnTrip(tripId, USER_A), true);
  assert.equal(isOnTrip(tripId, USER_B), false, 'the friend has not joined yet');
  assert.equal(isOnTrip(randomUUID(), USER_A), false, 'a trip that is not on this phone');
});

test('a friend who joins gets the whole trip, and only their own person is "self"', async () => {
  server.join(tripId, USER_B, bea, 'Bea');
  await syncB();

  assert.equal(one(phoneB.raw, 'SELECT title FROM trips WHERE id = ?', tripId)?.title, 'Lisbon');
  const selves = phoneB.raw.prepare('SELECT id FROM people WHERE is_self = 1').all();
  assert.deepEqual(selves.map((row) => row.id), [bea]);
  const flight = one(phoneB.raw, 'SELECT is_all_day, details FROM items WHERE id = ?', itemId);
  assert.equal(flight?.is_all_day, 1);
  assert.deepEqual(JSON.parse(flight?.details as string), { flightNumber: 'TP1234' });
  assert.equal(one(phoneB.raw, 'SELECT count(*) AS n FROM item_people')?.n, 3);
  assert.equal(outboxSize(phoneB.raw), 0, 'rows from the server are not sent back');
});

test('only the person who created the trip can delete it', async () => {
  const creators = (trip: ReturnType<typeof tripOn>) =>
    trip.people.filter((person) => isCreator(trip, person)).map((person) => person.id);

  assert.equal(isMyTrip(tripOn(phoneA, tripId)), true);
  assert.equal(isMyTrip(tripOn(phoneB, tripId)), false);
  assert.deepEqual(creators(tripOn(phoneA, tripId)), [me]);
  assert.deepEqual(creators(tripOn(phoneB, tripId)), [me], 'the friend sees the same owner');

  // An older app version on the friend's phone could still try.
  const now = Date.now();
  phoneB.raw.prepare('UPDATE trips SET deleted_at = ?, updated_at = ? WHERE id = ?').run(now, now, tripId);
  const result = await syncB();
  assert.equal(result.failed, 0);
  assert.equal(server.table('trips').get(tripId)?.deleted_at, null, 'the server keeps the trip');
  assert.equal(tripOn(phoneB, tripId).deletedAt, null, 'and the friend gets it back');
  assert.equal(outboxSize(phoneB.raw), 0);
});

test('a locked plan undoes what a friend changes, without a dot for anyone', async () => {
  await syncA();
  await new Promise((done) => setTimeout(done, 5)); // later than the test before
  setTripLock(tripId, true);
  await syncA();
  // The friend's phone does not know about the lock yet.
  const late = randomUUID();
  const now = Date.now() + 1000;
  phoneB.raw.prepare('UPDATE items SET title = ?, updated_at = ? WHERE id = ?').run('Moved', now, itemId);
  phoneB.raw
    .prepare("INSERT INTO items (id, trip_id, kind, title, created_at, updated_at) VALUES (?, ?, 'activity', 'Late', ?, ?)")
    .run(late, tripId, now, now);
  const result = await syncB();
  assert.equal(result.failed, 0);
  assert.ok(tripOn(phoneB, tripId).lockedAt, 'now it knows');
  assert.equal(one(phoneB.raw, 'SELECT title FROM items WHERE id = ?', itemId)?.title, 'TP 1234');
  assert.ok(one(phoneB.raw, 'SELECT deleted_at FROM items WHERE id = ?', late)?.deleted_at, 'the new item is gone');
  assert.equal(outboxSize(phoneB.raw), 0);

  phoneA.raw.exec('DELETE FROM unread');
  await syncA();
  assert.equal(one(phoneA.raw, 'SELECT count(*) AS n FROM unread')?.n, 0, 'nothing new to see');

  setTripLock(tripId, false);
  await syncA();
  await syncB();
  assert.equal(tripOn(phoneB, tripId).lockedAt, null);
});

test('what an event is and uses reaches the friend', async () => {
  const dinner = createTrip({ title: 'Dinner', kind: 'hangout', features: ['expenses', 'photos'] });
  await syncA();
  server.join(dinner, USER_B, randomUUID(), 'Bea');
  await syncB();
  const { kind, hasTimeline, hasExpenses, hasPhotos } = tripOn(phoneB, dinner);
  assert.deepEqual([kind, hasTimeline, hasExpenses, hasPhotos], ['hangout', false, true, true]);

  // An older app on the friend's phone sends the event back without the new columns.
  const { kind: _k, has_timeline: _t, has_expenses: _e, has_photos: _p, ...old } = server.table('trips').get(dinner)!;
  server.write(USER_B, 'trips', [{ ...old, title: 'Big dinner', updated_at: Date.now() + 5 }]);
  await syncA();
  assert.equal(tripOn(phoneA, dinner).title, 'Big dinner');
  assert.equal(tripOn(phoneA, dinner).hasTimeline, false, 'and nothing is turned on by it');
  deleteTrip(dinner);
  await syncA();
});

test('last write wins, whichever phone syncs first', async () => {
  const edit = (raw: DatabaseSync, title: string, at: number) =>
    raw.prepare('UPDATE items SET title = ?, updated_at = ? WHERE id = ?').run(title, at, itemId);
  const titles = () => [
    one(phoneA.raw, 'SELECT title FROM items WHERE id = ?', itemId)?.title,
    one(phoneB.raw, 'SELECT title FROM items WHERE id = ?', itemId)?.title,
    server.table('items').get(itemId)?.title,
  ];
  const now = Date.now();

  // B's edit is newer, but A syncs first.
  edit(phoneA.raw, 'A first', now + 1000);
  edit(phoneB.raw, 'B newer', now + 2000);
  await syncA();
  await syncB();
  await syncA();
  assert.deepEqual(titles(), ['B newer', 'B newer', 'B newer']);

  // A's edit is newer, but B syncs first.
  edit(phoneA.raw, 'A newer', now + 4000);
  edit(phoneB.raw, 'B older', now + 3000);
  await syncB();
  await syncA();
  await syncB();
  assert.deepEqual(titles(), ['A newer', 'A newer', 'A newer']);
  assert.equal(outboxSize(phoneB.raw), 0, 'the losing edit is not sent again');
});

test('a download never overwrites a newer change that is still on the phone', async () => {
  const sintra = randomUUID();
  const name = (raw: DatabaseSync) => one(raw, 'SELECT name FROM segments WHERE id = ?', sintra)?.name;
  const rename = (raw: DatabaseSync, value: string, at: number) =>
    raw.prepare('UPDATE segments SET name = ?, updated_at = ? WHERE id = ?').run(value, at, sintra);
  phoneA.raw.prepare('INSERT INTO segments (id, trip_id, name) VALUES (?, ?, ?)').run(sintra, tripId, 'Sintra');
  await syncA();
  await syncB();

  const now = Date.now();
  rename(phoneA.raw, 'From A', now + 1000);
  await syncA();
  rename(phoneB.raw, 'From B, later', now + 2000); // not uploaded yet
  await pull(phoneB.db, server.remote(USER_B), USER_B);
  assert.equal(name(phoneB.raw), 'From B, later');

  await syncB();
  await syncA();
  assert.equal(name(phoneA.raw), 'From B, later');
});

test('a newer change from the server replaces an older one still waiting on the phone', async () => {
  const cascais = randomUUID();
  const name = (raw: DatabaseSync) => one(raw, 'SELECT name FROM segments WHERE id = ?', cascais)?.name;
  const rename = (raw: DatabaseSync, value: string, at: number) =>
    raw.prepare('UPDATE segments SET name = ?, updated_at = ? WHERE id = ?').run(value, at, cascais);
  phoneA.raw.prepare('INSERT INTO segments (id, trip_id, name) VALUES (?, ?, ?)').run(cascais, tripId, 'Cascais');
  await syncA();
  await syncB();

  const now = Date.now();
  rename(phoneB.raw, 'From B', now + 1000); // not uploaded yet
  rename(phoneA.raw, 'From A, later', now + 2000);
  await syncA();
  await pull(phoneB.db, server.remote(USER_B), USER_B);
  assert.equal(name(phoneB.raw), 'From A, later');
  assert.equal(outboxSize(phoneB.raw), 0, "B's older change is dropped, not sent");
});

test('taking someone off an item reaches the other phone', async () => {
  updateItem({ id: itemId, kind: 'flight', title: 'TP 1234', personIds: [me] });
  await syncA();
  await syncB();
  const row = one(phoneB.raw, 'SELECT deleted_at FROM item_people WHERE id = ?', pairId(itemId, ana));
  assert.ok(row?.deleted_at, 'Ana is soft-deleted on phone B too');
});

test('stays, places and trains reach the friend, with the exact map position', async () => {
  const day = { tripId, startAt: new Date(2027, 2, 3), isAllDay: true, personIds: [me, ana] };
  const hotel = { name: 'Hotel', address: 'Rua Augusta 1', lat: 38.7139, lng: -9.1334, googlePlaceId: 'g1' };
  const stay = createItem({ ...day, kind: 'lodging', title: 'Hotel', place: hotel });
  const place = createItem({ ...day, kind: 'activity', title: 'Castle', place: { ...hotel, googlePlaceId: 'g2' } });
  const train = createItem({ ...day, kind: 'transport', title: 'Lisbon to Porto' });

  const result = await syncA();
  assert.equal(result.reason, undefined);
  assert.equal(result.failed, 0);

  await syncB();
  for (const id of [stay, place, train]) {
    assert.ok(one(phoneB.raw, 'SELECT id FROM items WHERE id = ?', id), 'the friend has it');
  }
  const position = one(
    phoneB.raw,
    'SELECT lat, lng FROM places WHERE id = (SELECT from_place_id FROM items WHERE id = ?)',
    stay
  );
  assert.deepEqual({ ...position }, { lat: 38.7139, lng: -9.1334 });
});

test('a refused row stays in the outbox, and the other rows still upload', async () => {
  // B makes a trip that says A owns it: the server refuses it, and its destination too.
  const stray = randomUUID();
  phoneB.raw.prepare('INSERT INTO trips (id, title, owner_user_id) VALUES (?, ?, ?)').run(stray, 'Not mine', USER_A);
  phoneB.raw.prepare('INSERT INTO segments (id, trip_id, name) VALUES (?, ?, ?)').run(randomUUID(), stray, 'Nowhere');
  renamePersonOn(phoneB.raw, bea, 'Beatriz');
  // A good change in the same table as the refused trip, so in the same upload.
  phoneB.raw.prepare('UPDATE trips SET notes = ?, updated_at = ? WHERE id = ?').run('Bring sunscreen', Date.now(), tripId);

  const result = await syncB();
  assert.equal(result.failed, 2);
  assert.match(result.reason ?? '', /^trips: /, 'says which table and why');
  assert.equal(outboxSize(phoneB.raw), 2);
  assert.equal(server.table('people').get(bea)?.display_name, 'Beatriz');
  assert.equal(server.table('trips').get(tripId)?.notes, 'Bring sunscreen');

  await syncA();
  assert.equal(one(phoneA.raw, 'SELECT display_name FROM people WHERE id = ?', bea)?.display_name, 'Beatriz');
  assert.equal((await syncB()).failed, 2, 'tried again, still refused');
});

test('a row whose parent is not on the phone yet is saved on the next sync', async () => {
  const lateItem = randomUUID();
  const now = Date.now();
  let done = false;
  // While B downloads, A adds an item and its person, after B already got the items.
  server.beforeChanges = (table) => {
    if (table !== 'item_people' || done) return;
    done = true;
    server.write(USER_A, 'items', [
      { id: lateItem, created_at: now, updated_at: now, deleted_at: null, trip_id: tripId, segment_id: null,
        kind: 'activity', title: 'Late', start_at: null, end_at: null, is_all_day: false, from_place_id: null,
        to_place_id: null, sort_order: 0, details: null, notes: null },
    ]);
    server.write(USER_A, 'item_people', [
      { id: pairId(lateItem, bea), created_at: now, updated_at: now, deleted_at: null, item_id: lateItem, person_id: bea },
    ]);
    // A newer row, well past the look-back, comes in the same download.
    server.wait(10 * 60_000);
    const mine = server.table('item_people').get(pairId(itemId, me))!;
    server.write(USER_A, 'item_people', [{ ...mine, updated_at: (mine.updated_at as number) + 1 }]);
  };

  await syncB();
  server.beforeChanges = undefined;
  assert.equal(one(phoneB.raw, 'SELECT id FROM item_people WHERE item_id = ?', lateItem), undefined);

  await syncB();
  assert.ok(one(phoneB.raw, 'SELECT id FROM items WHERE id = ?', lateItem));
  assert.ok(one(phoneB.raw, 'SELECT id FROM item_people WHERE item_id = ?', lateItem));
});

test('joining a trip brings its older rows too', async () => {
  const porto = createTrip({ title: 'Porto' });
  await syncA();
  // Much later, a change in Lisbon moves B's download cursors past Porto's rows.
  server.wait(60 * 60_000);
  renamePersonOn(phoneA.raw, ana, 'Ana Sofia');
  await syncA();
  await syncB();

  server.join(porto, USER_B, randomUUID(), 'Bea');
  await syncB();
  assert.equal(one(phoneB.raw, 'SELECT title FROM trips WHERE id = ?', porto)?.title, 'Porto');
  assert.equal(one(phoneB.raw, 'SELECT count(*) AS n FROM people WHERE trip_id = ?', porto)?.n, 2);
});

test('a phone synced with one account does not sync with another', async () => {
  await assert.rejects(sync(phoneA.db, server.remote(USER_B), USER_B, { pull: true }), OtherAccountError);
});

/** Renames a person on a phone the app's functions do not write to. */
function renamePersonOn(raw: DatabaseSync, id: string, name: string) {
  raw.prepare('UPDATE people SET display_name = ?, updated_at = ? WHERE id = ?').run(name, Date.now(), id);
}

test('a friend who picks a typed name becomes that person, on every phone', async () => {
  const USER_C = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
  const phoneC = await setupPhone('phone-c');
  server.claim(tripId, USER_C, ana);
  await sync(phoneC.db, server.remote(USER_C), USER_C, { pull: true });
  await syncA();

  const selves = phoneC.raw.prepare('SELECT id FROM people WHERE is_self = 1').all();
  assert.deepEqual(selves.map((row) => row.id), [ana], 'on the friend\'s phone, Ana is "you"');
  assert.deepEqual(
    { ...one(phoneA.raw, 'SELECT user_id, is_self FROM people WHERE id = ?', ana) },
    { user_id: USER_C, is_self: 0 },
    'your phone learns Ana now has an account'
  );
});

test('a trip deleted before it was ever sent, and everything in it, stays on this phone', async () => {
  const gone = createTrip({ title: 'Never sent', companions: ['Rui'] });
  createItem({ tripId: gone, kind: 'activity', title: 'Fado', personIds: [person('Rui')] });
  assert.equal(isMyTrip(tripOn(phoneA, gone)), true, 'no owner yet, so it is yours');
  deleteTrip(gone);

  const result = await syncA();
  assert.equal(result.failed, 0, 'nothing refused');
  assert.equal(server.table('trips').has(gone), false);
  assert.equal([...server.table('people').values()].some((row) => row.trip_id === gone), false);
  assert.equal([...server.table('items').values()].some((row) => row.trip_id === gone), false);
  assert.equal(outboxSize(phoneA.raw), 0);
});

test('a new name goes only to your person on live trips, and only once', async () => {
  const selfOn = (deleted: boolean) =>
    phoneA.raw
      .prepare(
        `SELECT p.id FROM people p JOIN trips t ON t.id = p.trip_id
         WHERE p.is_self = 1 AND (t.deleted_at IS NOT NULL) = ? ORDER BY p.id`
      )
      .all(deleted ? 1 : 0)
      .map((row) => row.id);

  renameSelf('Axel');
  const queued = phoneA.raw
    .prepare("SELECT row_id FROM sync_outbox WHERE table_name = 'people' ORDER BY row_id")
    .all()
    .map((row) => row.row_id);
  assert.deepEqual(queued, selfOn(false), 'you on each live trip');
  assert.equal(selfOn(true).length, 1, 'there is a deleted trip with you on it');
  assert.ok(!queued.includes(selfOn(true)[0]), 'but not you on the deleted trip');
  await syncA();

  renameSelf('Axel');
  assert.equal(outboxSize(phoneA.raw), 0, 'the same name again sends nothing');
});

test('deleting a trip the server has reaches the server, but other changes in it are not sent', async () => {
  const titleBefore = server.table('items').get(itemId)?.title;
  phoneA.raw.prepare('UPDATE items SET title = ?, updated_at = ? WHERE id = ?').run('Changed', Date.now(), itemId);
  deleteTrip(tripId);
  assert.equal(isOnTrip(tripId, USER_A), false, 'a deleted trip does not count');

  const result = await syncA();
  assert.equal(result.failed, 0);
  assert.notEqual(server.table('trips').get(tripId)?.deleted_at, null, 'the delete reached the server');
  assert.equal(server.table('items').get(itemId)?.title, titleBefore, 'the item change in the deleted trip was not sent');
  assert.equal(outboxSize(phoneA.raw), 0);
});

test('a trip in another currency reaches the friend, with the exact exchange rate', async () => {
  const id = createTrip({ title: 'Hanoi', baseCurrency: 'EUR' });
  const payer = one(phoneA.raw, 'SELECT id FROM people WHERE trip_id = ?', id)?.id as string;
  createExpense({
    tripId: id,
    description: 'Hotel',
    category: 'stay',
    amountMinor: 10_000_000,
    currency: 'VND',
    rateToBaseMicros: rateToMicros(0.000035839559),
    paidByPersonId: payer,
    spentAt: new Date(),
    coveredPersonIds: [payer],
  });
  assert.equal((await syncA()).failed, 0);
  server.join(id, USER_B, randomUUID(), 'Bea');
  await syncB();

  assert.equal(one(phoneB.raw, 'SELECT base_currency FROM trips WHERE id = ?', id)?.base_currency, 'EUR');
  const hotel = one(phoneB.raw, 'SELECT rate_to_base_micros AS rate FROM expenses WHERE trip_id = ?', id);
  assert.equal(hotel?.rate, 35.839559);
});

test('the album link reaches the friend, and a friend can remove it for everyone', async () => {
  const link = 'https://photos.app.goo.gl/AbC123';
  const id = createTrip({ title: 'Oslo' });
  setTripAlbum(id, link);
  await syncA();
  server.join(id, USER_B, randomUUID(), 'Bea');
  await syncB();
  assert.equal(tripOn(phoneB, id).albumUrl, link);

  phoneB.raw.prepare('UPDATE trips SET album_url = NULL, updated_at = ? WHERE id = ?').run(Date.now() + 1000, id);
  await syncB();
  await syncA();
  assert.equal(tripOn(phoneA, id).albumUrl, null);
});

test('edited destinations reach the friend: new order, new name, one added, one removed', async () => {
  const id = createTrip({ title: 'Italy', destinations: [{ name: 'Rome' }, { name: 'Florence' }, { name: 'Pisa' }] });
  const stops = () => findTrip(id).sync()!.segments;
  const [rome, florence, pisa] = stops();
  await syncA();
  server.join(id, USER_B, randomUUID(), 'Bea');

  const bologna = { id: randomUUID(), name: 'Bologna', startDate: '2027-03-03', endDate: null };
  saveStops(id, [rome, florence, pisa], [{ ...florence, name: 'Firenze' }, bologna, rome]);
  assert.deepEqual(stops().map((stop) => stop.name), ['Firenze', 'Bologna', 'Rome']);

  assert.equal((await syncA()).failed, 0);
  await syncB();
  const onB = phoneB.raw
    .prepare('SELECT name FROM segments WHERE trip_id = ? AND deleted_at IS NULL ORDER BY sort_order')
    .all(id);
  assert.deepEqual(onB.map((row) => row.name), ['Firenze', 'Bologna', 'Rome']);
});
