import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import { askToPay } from '../src/api/ask-to-pay/ask-to-pay';
import { clearFriendAlerts, setFriendAlerts } from '../src/lib/friend-alerts';
import { listenForTaps } from '../src/lib/notify';
import { phone, shown, tap } from './shims/expo-notifications';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';

// What the app asks the server, e.g. "save_push_phone ExponentPushToken[me]".
let asked: string[] = [];
let online = true;
globalThis.fetch = async (url, init) => {
  if (!online) throw new TypeError('Network request failed');
  const name = String(url).split('/rpc/')[1];
  const body = JSON.parse(String(init?.body));
  asked.push(`${name} ${body.phone_token ?? Object.values(body).join(' ')}`);
  if (name === 'ask_to_pay') return Response.json('too_soon');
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

test("a tap on a friend's change opens the trip, a reminder its item, a payment Settle up, an album the details", () => {
  const opened: unknown[] = [];
  listenForTaps((target) => opened.push(target));
  tap({ type: 'trip-change', tripId: 'trip-1' });
  tap({ tripId: 'trip-1', itemId: 'item-1', fingerprint: 'x' });
  tap({ type: 'trip-change', tripId: 'trip-1', screen: 'settle' });
  tap({ type: 'trip-change', tripId: 'trip-1', screen: 'details' });
  tap({ type: 'trip-change' }); // A deleted trip: only opens the app.
  assert.deepEqual(opened, [
    { tripId: 'trip-1' },
    { tripId: 'trip-1', itemId: 'item-1' },
    { tripId: 'trip-1', screen: 'settle' },
    { tripId: 'trip-1', screen: 'details' },
  ]);
});

test('asking a friend to pay passes on what the server says', async () => {
  assert.equal(await askToPay({ tripId: 'trip-1', payerId: 'ben', message: 'Hi Ben' }), 'too_soon');
  assert.deepEqual(asked, ['ask_to_pay trip-1 ben Hi Ben']);
  online = false;
  await assert.rejects(askToPay({ tripId: 'trip-1', payerId: 'ben', message: 'Hi Ben' }), /connection/);
});

test('opening a trip removes only its own messages from the phone', async () => {
  shown.set('a', { type: 'trip-change', tripId: 'trip-1' });
  shown.set('b', { type: 'trip-change', tripId: 'trip-2' });
  shown.set('reminder', { tripId: 'trip-1', itemId: 'item-1' });
  await clearFriendAlerts('trip-1');
  assert.deepEqual([...shown.keys()], ['b', 'reminder']);
});
