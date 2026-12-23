import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createExpense, deleteExpense, updateExpense } from '../db/queries/expense';
import { addPhoto, removePhoto } from '../db/queries/photos';
import { createItem, deleteItem } from '../db/queries/trip';
import { createTrip, deleteTrip } from '../db/queries/trips';
import { sync } from '../db/sync/engine';
import { emptyPhotoTrash, uploadPhotos, type PhotoFiles } from '../db/sync/photo-files';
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
  // Like the friend's phone: no file here, only the copy in the cloud.
  updateExpense({ id: receipt, ...lunch, amountMinor: 1500, storagePath: first });
  await syncAllA();
  assert.equal(expensePath(phoneA, receipt), first);
  assert.ok(cloud.has(first));

  updateExpense({ id: receipt, ...lunch, photoUri: 'file:///a/new.jpg', storagePath: null });
  await syncAllA();
  const second = expensePath(phoneA, receipt)!;
  assert.notEqual(second, first);
  assert.deepEqual([cloud.has(first), cloud.has(second)], [false, true]);

  deleteExpense(receipt);
  await syncAllA();
  assert.equal(cloud.has(second), false);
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
