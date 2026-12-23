import assert from 'node:assert/strict';
import { test } from 'node:test';

import { photoLimitNote } from '../lib/photo-limit';

test('a stay takes 1 photo', () => {
  assert.equal(photoLimitNote('lodging', 0), null);
  assert.match(photoLimitNote('lodging', 1) ?? '', /a stay is 1 photo/);
});

test('a place takes 5 photos', () => {
  assert.equal(photoLimitNote('activity', 4), null);
  assert.match(photoLimitNote('activity', 5) ?? '', /a place is 5 photos/);
});

test('an item that already has more than the limit is full too', () => {
  assert.ok(photoLimitNote('lodging', 3));
});
