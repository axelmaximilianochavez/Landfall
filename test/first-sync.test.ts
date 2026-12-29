import assert from 'node:assert/strict';
import { test } from 'node:test';

import { isFirstSync } from '../src/db/sync/status';

test('an empty list waits only for the first download', () => {
  assert.equal(isFirstSync({ state: 'idle' }), true, 'the app just opened');
  assert.equal(isFirstSync({ state: 'syncing' }), true);
  assert.equal(isFirstSync({ state: 'syncing', lastSyncedAt: 1 }), false, 'the sync of every minute');
  assert.equal(isFirstSync({ state: 'idle', lastSyncedAt: 1 }), false);
});

test('it never waits for a download that will not come', () => {
  assert.equal(isFirstSync({ state: 'signed-out' }), false);
  assert.equal(isFirstSync({ state: 'error' }), false, 'offline');
});
