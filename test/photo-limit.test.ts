import assert from 'node:assert/strict';
import { test } from 'node:test';

import { translatorFor } from '../src/lib/i18n';
import { photoLimitNote } from '../src/lib/photo-limit';

const t = translatorFor('en');

test('a stay takes 1 photo', () => {
  assert.equal(photoLimitNote(t, 'lodging', 0), null);
  assert.match(photoLimitNote(t, 'lodging', 1) ?? '', /a stay is 1 photo/);
});

test('a place takes 5 photos', () => {
  assert.equal(photoLimitNote(t, 'activity', 4), null);
  assert.match(photoLimitNote(t, 'activity', 5) ?? '', /a place is 5 photos/);
});

test('an item that already has more than the limit is full too', () => {
  assert.ok(photoLimitNote(t, 'lodging', 3));
});
