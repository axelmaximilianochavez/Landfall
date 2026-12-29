import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

import { createExpense, deleteExpense } from '../src/db/queries/expense';
import { addPhoto, removePhoto } from '../src/db/queries/photos';
import { createItem, deleteItem, findTrip, type FullTrip } from '../src/db/queries/trip';
import { createTrip, setFeature, setTripAlbum } from '../src/db/queries/trips';
import { uploadPhotos } from '../src/db/sync/photo-files';
import { EVENT_KINDS, FEATURES, featureOn, featureUsed } from '../src/lib/features';
import { setupDatabase } from './db';

const phone = await setupDatabase();
const read = (id: string) => findTrip(id).sync() as FullTrip;
const shown = (id: string) => FEATURES.filter((feature) => featureOn(read(id), feature));
const waiting = (table: string) =>
  phone.raw.prepare('SELECT count(*) AS n FROM sync_outbox WHERE table_name = ?').get(table)?.n;
const dinner = () => createTrip({ title: 'Dinner', kind: 'hangout', features: EVENT_KINDS.hangout.features });
const photo = (tripId: string, itemId: string | null) =>
  addPhoto({ tripId, itemId, assetId: null, uri: 'file:///phone/p.jpg', takenAt: new Date() });

test('a trip has everything on, a hangout has no timeline', () => {
  assert.deepEqual(shown(createTrip({ title: 'Lisbon' })), ['timeline', 'expenses', 'photos']);
  const id = dinner();
  assert.equal(read(id).kind, 'hangout');
  assert.deepEqual(shown(id), ['expenses', 'photos']);
  setFeature(id, 'timeline', true);
  assert.deepEqual(shown(id), ['timeline', 'expenses', 'photos']);
  setFeature(id, 'timeline', false);
  setFeature(id, 'photos', false);
  assert.deepEqual(shown(id), ['expenses']);
});

test('what has something in it stays, also when a friend turned it off', () => {
  const id = dinner();
  const me = read(id).people[0].id;
  const expense = createExpense({
    tripId: id, description: 'Pizza', category: 'food', amountMinor: 3000, currency: 'JPY',
    paidByPersonId: me, spentAt: new Date(), coveredPersonIds: [me],
  });
  setFeature(id, 'expenses', false);
  assert.ok(featureUsed(read(id), 'expenses'));
  assert.ok(featureOn(read(id), 'expenses'));
  deleteExpense(expense);
  assert.ok(!featureOn(read(id), 'expenses'), 'empty again');

  setFeature(id, 'photos', false);
  setTripAlbum(id, 'https://photos.app.goo.gl/x');
  assert.ok(featureOn(read(id), 'photos'), 'an album counts');
  setTripAlbum(id, null);
  const picture = photo(id, null);
  assert.ok(featureOn(read(id), 'photos'), 'and so does a photo');
  removePhoto(picture);
  assert.ok(!featureOn(read(id), 'photos'));
});

test('photos of a removed place do not keep Photos on', () => {
  const id = createTrip({ title: 'Kyoto' });
  const place = createItem({ tripId: id, kind: 'activity', title: 'Temple' });
  photo(id, place);
  assert.ok(featureUsed(read(id), 'photos'));
  deleteItem(place);
  assert.ok(!featureUsed(read(id), 'photos'));
});

test("the event's own photo is synced and uploaded like any other", async () => {
  phone.raw.exec('DELETE FROM sync_outbox');
  const id = photo(dinner(), null);
  assert.equal(waiting('photos'), 1, 'a new photo waits to be sent');
  phone.raw.exec('DELETE FROM sync_outbox');
  const uploaded: string[] = [];
  await uploadPhotos(
    phone.db,
    { isOnPhone: () => true, upload: async (_, path) => !!uploaded.push(path), remove: async () => {} },
    () => {}
  );
  assert.equal(waiting('photos'), uploaded.length, 'and so does a changed one');
  assert.ok(phone.raw.prepare('SELECT storage_path FROM photos WHERE id = ?').get(id)?.storage_path);
});

test('the update keeps the photos that are already on the phone', () => {
  const file = (name: string) => readFileSync(new URL(`../drizzle/${name}.sql`, import.meta.url), 'utf8');
  const journal = JSON.parse(readFileSync(new URL('../drizzle/meta/_journal.json', import.meta.url), 'utf8'));
  const old = new DatabaseSync(':memory:');
  old.exec('PRAGMA foreign_keys = ON');
  const run = (tag: string) => {
    old.exec('BEGIN');
    for (const part of file(tag).split('--> statement-breakpoint')) old.exec(part);
    old.exec('COMMIT');
  };
  const tags = journal.entries.map((entry: { tag: string }) => entry.tag) as string[];
  const at = tags.indexOf('0011_events');
  tags.slice(0, at).forEach(run);
  old.exec(`
    INSERT INTO trips (id, title) VALUES ('t', 'Lisbon');
    INSERT INTO items (id, trip_id, kind, title) VALUES ('i', 't', 'activity', 'Tram');
    INSERT INTO photos (id, trip_id, item_id, uri, title, taken_at) VALUES ('p', 't', 'i', 'file:///p.jpg', 'Red tram', 5);
    DELETE FROM sync_outbox;`);
  run('0011_events');
  assert.deepEqual({ ...old.prepare('SELECT item_id, uri, title, taken_at FROM photos').get() }, {
    item_id: 'i', uri: 'file:///p.jpg', title: 'Red tram', taken_at: 5,
  });
  assert.deepEqual({ ...old.prepare('SELECT kind, has_timeline, has_expenses, has_photos FROM trips').get() }, {
    kind: 'trip', has_timeline: 1, has_expenses: 1, has_photos: 1,
  });
  assert.equal(old.prepare('SELECT count(*) AS n FROM sync_outbox').get()?.n, 0, 'nothing is sent again');
});
