import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { setFriendAlerts } from '../lib/friend-alerts';
import { listenForTaps } from '../lib/notify';
import { phone, tap } from './shims/expo-notifications';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';

// What the app asks the server, e.g. "save_push_phone ExponentPushToken[me]".
let asked: string[] = [];
let online = true;
globalThis.fetch = async (url, init) => {
  if (!online) throw new TypeError('Network request failed');
  asked.push(`${String(url).split('/rpc/')[1]} ${JSON.parse(String(init?.body)).phone_token}`);
  return new Response(null, { status: 204 });
};

beforeEach(() => {
  asked = [];
  online = true;
  Object.assign(phone, { granted: true, canAskAgain: true });
});

test('turning alerts on saves this phone on the server', async () => {
  assert.equal(await setFriendAlerts(true), 'on');
  assert.deepEqual(asked, ['save_push_phone ExponentPushToken[me]']);
  // Android drops a message whose channel does not exist.
  assert.ok(phone.channels.includes('friend-alerts'));
});

test('turning them off without internet is tried again later', async () => {
  online = false;
  await assert.rejects(setFriendAlerts(false));
  online = true;
  assert.equal(await setFriendAlerts(false), 'off');
  assert.deepEqual(asked, ['forget_push_phone ExponentPushToken[me]']);
  // Now there is nothing left to take back.
  await setFriendAlerts(false);
  assert.equal(asked.length, 1);
});

test('when Android blocks notifications, the server is not asked', async () => {
  Object.assign(phone, { granted: false, canAskAgain: false });
  assert.equal(await setFriendAlerts(true), 'blocked');
  assert.deepEqual(asked, []);
});

test("a tap on a friend's change opens the trip, a reminder opens its item", () => {
  const opened: unknown[] = [];
  listenForTaps((target) => opened.push(target));
  tap({ type: 'trip-change', tripId: 'trip-1' });
  tap({ tripId: 'trip-1', itemId: 'item-1', fingerprint: 'x' });
  tap({ type: 'trip-change' }); // A deleted trip: only opens the app.
  assert.deepEqual(opened, [{ tripId: 'trip-1' }, { tripId: 'trip-1', itemId: 'item-1' }]);
});
