import assert from 'node:assert/strict';
import { test } from 'node:test';

import { KEEP_IF_LEFT_MS, saveInvite, savedInvite } from '../src/db/sync/saved-invites';
import { setupDatabase } from './db';

await setupDatabase();
const DAY = 24 * 60 * 60 * 1000;

test('a saved link shows at once while it has 3+ days left', () => {
  saveInvite('trip-1', 'token-1', Date.now() + 10 * DAY);
  assert.equal(savedInvite('trip-1'), 'token-1');
});

test('a link close to its end is not shown, so the card gets a new one', () => {
  saveInvite('trip-2', 'token-2', Date.now() + KEEP_IF_LEFT_MS - 60_000);
  assert.equal(savedInvite('trip-2'), null);
});

test('a trip with no saved link has none', () => {
  assert.equal(savedInvite('trip-3'), null);
});

test('saving again (e.g. after New link) replaces the old link', () => {
  saveInvite('trip-1', 'token-new', Date.now() + 14 * DAY);
  assert.equal(savedInvite('trip-1'), 'token-new');
});
