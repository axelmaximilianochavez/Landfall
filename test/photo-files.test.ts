import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createExpense, deleteExpense, removeExpensePhoto, updateExpense } from '../src/db/queries/expense';
import { addPhoto, removePhoto, setPhotoFile } from '../src/db/queries/photos';
import { createItem, deleteItem } from '../src/db/queries/trip';
import { createTrip, deleteTrip } from '../src/db/queries/trips';
import { sync } from '../src/db/sync/engine';
import { emptyPhotoTrash, uploadPhotos, type PhotoFiles } from '../src/db/sync/photo-files';
import { setupDatabase, setupPhone } from './db';
import { FakeServer } from './fake-server';

// Phone A took the photos. Phone B is a friend on the same trip.
const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const server = new FakeServer();
const phoneA = await setupDatabase();
const phoneB = await setupPhone('phone-b');
const syncA = () => sync(phoneA.db, server.remote(USER_A), USER_A, { pull: true });
const syncB = () => sync(phoneB.db, server.remote(USER_B), USER_B, { pull: true });

/** The bucket, and the files each phone has. */
const cloud = new Set<string>();
const filesOf = (onPhone: (uri: string) => boolean): PhotoFiles => ({
  isOnPhone: onPhone,
  upload: async (_uri, path) => !!cloud.add(path),
  remove: async (paths) => paths.forEach((path) => cloud.delete(path)),
});
const filesA = filesOf((uri) => uri.startsWith('file:///a/'));
const filesB = filesOf(() => false);
const nothing = () => {};

/** What db/sync/index.ts does: rows, then files, then the rows that changed. */
async function syncAllA() {
  await syncA();
  await emptyPhotoTrash(phoneA.db, filesA);
  await uploadPhotos(phoneA.db, filesA, nothing);
  await syncA();
}

type PhotoRow = { uri: string; storage_path: string | null };
const photoOn = (phone: typeof phoneA, id: string) =>
  phone.raw.prepare('SELECT uri, storage_path FROM photos WHERE id = ?').get(id) as PhotoRow | undefined;
const expensePath = (phone: typeof phoneA, id: string) =>
  phone.raw.prepare('SELECT storage_path FROM expenses WHERE id = ?').get(id)?.storage_path as string | null;

const tripId = createTrip({ title: 'Lisbon' });
const me = phoneA.raw.prepare('SELECT id FROM people').get()?.id as string;
const place = createItem({ tripId, kind: 'activity', title: 'Alfama' });
const photo = (name: string, itemId = place) =>
  addPhoto({ tripId, itemId, assetId: name, uri: `file:///a/${name}.jpg`, takenAt: new Date() });
const lunch = {
  description: 'Lunch',
  category: 'food',
  amountMinor: 1200,
  currency: 'EUR',
  paidByPersonId: me,
  spentAt: new Date(),
  coveredPersonIds: [me],
};

const old = photo('old');
const receipt = createExpense({ tripId, ...lunch, photoUri: 'file:///a/receipt.jpg' });

test('photos that were already on the phone go up, and the friend gets them', async () => {
  await syncAllA();
  server.join(tripId, USER_B, crypto.randomUUID(), 'Bea');
  await syncB();

  const mine = photoOn(phoneA, old);
  assert.equal(mine?.uri, 'file:///a/old.jpg', 'my phone still knows its own file');
  assert.match(mine?.storage_path ?? '', new RegExp(`^${tripId}/[0-9a-f-]{36}\\.jpg$`));
  assert.ok(cloud.has(mine!.storage_path!));
  assert.deepEqual({ ...photoOn(phoneB, old) }, { uri: '', storage_path: mine?.storage_path });
  assert.ok(expensePath(phoneB, receipt));
  assert.equal(expensePath(phoneB, receipt), expensePath(phoneA, receipt));
  assert.equal('uri' in server.table('photos').get(old)!, false, 'the file name on my phone is not sent');
});

test('a second sync uploads nothing, and the friend never uploads my photos', async () => {
  const refuse = { ...filesA, upload: () => assert.fail('nothing to upload') };
  await uploadPhotos(phoneA.db, refuse, nothing);
  await uploadPhotos(phoneB.db, { ...filesB, upload: refuse.upload }, nothing);
});

test('a failed upload is tried again', async () => {
  const id = photo('no-network');
  await syncA();
  const offline = { ...filesA, upload: () => Promise.reject(new Error('no network')) };
  await assert.rejects(uploadPhotos(phoneA.db, offline, nothing), /no network/);
  assert.equal(photoOn(phoneA, id)?.storage_path, null);
  await syncAllA();
  assert.ok(photoOn(phoneA, id)?.storage_path);
});

test('a picture that cannot be read does not stop the others', async () => {
  const bad = photo('bad');
  const good = photo('good');
  await uploadPhotos(phoneA.db, { ...filesA, upload: async (uri) => !uri.includes('bad') }, nothing);
  assert.equal(photoOn(phoneA, bad)?.storage_path, null);
  assert.ok(photoOn(phoneA, good)?.storage_path);
  removePhoto(bad);
});

test('a removed photo leaves the cloud, but only after the friend can know', async () => {
  const path = photoOn(phoneA, old)!.storage_path!;
  removePhoto(old);
  await emptyPhotoTrash(phoneA.db, filesA);
  assert.ok(cloud.has(path), 'the removal is not sent yet');
  await syncAllA();
  assert.equal(cloud.has(path), false);
});

test('a photo removed during its upload leaves the cloud too', async () => {
  const id = photo('quick');
  const before = new Set(cloud);
  await syncA();
  const slow: PhotoFiles = { ...filesA, upload: async (uri, path) => (removePhoto(id), filesA.upload(uri, path)) };
  await uploadPhotos(phoneA.db, slow, nothing);
  assert.equal(cloud.size, before.size + 1);
  await syncAllA();
  assert.deepEqual(cloud, before);
});

test('editing an expense keeps its photo; a new photo replaces the old file', async () => {
  const first = expensePath(phoneA, receipt)!;
  updateExpense({ id: receipt, ...lunch, amountMinor: 1500 });
  await syncAllA();
  assert.equal(expensePath(phoneA, receipt), first);
  assert.ok(cloud.has(first));

  updateExpense({ id: receipt, ...lunch, photoUri: 'file:///a/new.jpg' });
  await syncAllA();
  const second = expensePath(phoneA, receipt)!;
  assert.notEqual(second, first);
  assert.deepEqual([cloud.has(first), cloud.has(second)], [false, true]);

  deleteExpense(receipt);
  await syncAllA();
  assert.equal(cloud.has(second), false);
});

/** What a friend's phone does: the same screens, so the same SQL as removeExpensePhoto and updateExpense. */
function friendEdits(expenseId: string, set: Record<string, string | null>) {
  if (set.storage_path === '') cloud.delete(expensePath(phoneB, expenseId)!); // their phone deletes the file
  const names = Object.keys(set);
  phoneB.raw
    .prepare(`UPDATE expenses SET ${names.map((name) => `${name} = ?`).join(', ')}, updated_at = ? WHERE id = ?`)
    .run(...names.map((name) => set[name]), Date.now() + 5, expenseId);
}
const receiptOn = (phone: typeof phoneA, id: string) => ({
  ...(phone.raw.prepare('SELECT receipt_uri, storage_path FROM expenses WHERE id = ?').get(id) as object),
});

test('a photo a friend removed from an expense does not come back', async () => {
  const id = createExpense({ tripId, ...lunch, description: 'Museum', photoUri: 'file:///a/museum.jpg' });
  await syncAllA();
  await syncB();
  const path = expensePath(phoneB, id);
  friendEdits(id, { storage_path: '' });
  await syncB();
  await syncAllA();
  assert.deepEqual(receiptOn(phoneA, id), { receipt_uri: null, storage_path: '' });
  assert.equal(server.table('expenses').get(id)?.storage_path, '');
  assert.ok(path && !cloud.has(path));
});

test("a friend's new photo replaces mine on my phone too", async () => {
  const id = createExpense({ tripId, ...lunch, description: 'Boat', photoUri: 'file:///a/boat.jpg' });
  await syncAllA();
  await syncB();
  // The row goes first, then the file, then its path.
  friendEdits(id, { storage_path: '' });
  await syncB();
  await syncAllA();
  friendEdits(id, { storage_path: `${tripId}/new.jpg` });
  await syncB();
  await syncAllA();
  assert.deepEqual(receiptOn(phoneA, id), { receipt_uri: null, storage_path: `${tripId}/new.jpg` });
  deleteExpense(id);
});

test("a friend's other edits keep my photo, also while it waits to go up", async () => {
  const id = createExpense({ tripId, ...lunch, description: 'Taxi', photoUri: 'file:///a/taxi.jpg' });
  await syncA();
  await syncB();
  friendEdits(id, { notes: 'With tip' });
  await syncB();
  await syncAllA();
  const path = expensePath(phoneA, id);
  assert.ok(path && cloud.has(path));
  await syncB();
  friendEdits(id, { notes: 'With a big tip' });
  await syncB();
  await syncAllA();
  assert.deepEqual(receiptOn(phoneA, id), { receipt_uri: 'file:///a/taxi.jpg', storage_path: path });
  deleteExpense(id);
});

test('my new photo goes up after I remove the old one', async () => {
  const id = createExpense({ tripId, ...lunch, description: 'Tram', photoUri: 'file:///a/tram.jpg' });
  await syncAllA();
  const first = expensePath(phoneA, id)!;
  removeExpensePhoto(id);
  await syncAllA();
  assert.deepEqual([cloud.has(first), receiptOn(phoneA, id)], [false, { receipt_uri: null, storage_path: '' }]);
  updateExpense({ id, ...lunch, description: 'Tram', photoUri: 'file:///a/tram-2.jpg' });
  await syncAllA();
  await syncAllA();
  const second = expensePath(phoneA, id)!;
  assert.ok(second && cloud.has(second));
  assert.deepEqual(receiptOn(phoneA, id), { receipt_uri: 'file:///a/tram-2.jpg', storage_path: second });
  deleteExpense(id);
});

test("a friend's photo saved on this phone is not an edit, and is not uploaded again", async () => {
  const id = photo('keep');
  await syncAllA();
  await syncB();
  const at = () => phoneB.raw.prepare('SELECT updated_at FROM photos WHERE id = ?').get(id)?.updated_at;
  const before = at();
  // setPhotoFile, on the friend's phone.
  phoneB.raw.prepare('UPDATE photos SET uri = ? WHERE id = ?').run('file:///b/saved.jpg', id);
  const refuse: PhotoFiles = { ...filesB, isOnPhone: () => true, upload: () => assert.fail('already in the cloud') };
  await uploadPhotos(phoneB.db, refuse, nothing);
  await syncB();
  assert.deepEqual([at(), photoOn(phoneB, id)?.uri], [before, 'file:///b/saved.jpg']);

  const mine = phoneA.raw.prepare('SELECT updated_at FROM photos WHERE id = ?').get(id)?.updated_at;
  setPhotoFile('photos', id, 'file:///a/saved.jpg');
  const row = phoneA.raw.prepare('SELECT uri, updated_at FROM photos WHERE id = ?').get(id);
  assert.deepEqual({ ...row }, { uri: 'file:///a/saved.jpg', updated_at: mine });
  removePhoto(id);
});

test('a phone that gets the new app later still gets the photos', async () => {
  const id = photo('late');
  await syncAllA();
  await syncB();
  // As the old app left it: the row is here, without storage_path.
  phoneB.raw.exec("UPDATE photos SET storage_path = NULL; UPDATE sync_state SET value = 'old' WHERE key = 'columns'");
  phoneB.raw.exec('DELETE FROM sync_outbox');
  await syncB();
  assert.equal(photoOn(phoneB, id)?.storage_path, photoOn(phoneA, id)?.storage_path);
});

test("a friend's new title reaches my phone, and my phone keeps its own file", async () => {
  const id = photo('title');
  await syncAllA();
  await syncB();
  phoneB.raw.prepare('UPDATE photos SET title = ?, updated_at = ? WHERE id = ?').run('Sunset', Date.now() + 1, id);
  await syncB();
  await syncA();
  const row = phoneA.raw.prepare('SELECT title, uri FROM photos WHERE id = ?').get(id);
  assert.deepEqual({ ...row }, { title: 'Sunset', uri: 'file:///a/title.jpg' });
});

test('deleting a place, then the whole trip, empties the cloud', async () => {
  const hotel = createItem({ tripId, kind: 'lodging', title: 'Hotel' });
  const id = photo('hotel', hotel);
  await syncAllA();
  const path = photoOn(phoneA, id)!.storage_path!;
  deleteItem(hotel);
  await syncAllA();
  assert.equal(cloud.has(path), false);
  assert.ok(cloud.size > 0);

  deleteTrip(tripId);
  await syncAllA();
  assert.equal(cloud.size, 0);
});
