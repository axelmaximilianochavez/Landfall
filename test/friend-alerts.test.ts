import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { beforeEach, test } from 'node:test';

import { askToPay } from '../src/api/ask-to-pay/ask-to-pay';
import { clearFriendAlerts, setFriendAlerts } from '../src/lib/friend-alerts';
import { listenForTaps, syncReminders } from '../src/lib/notify';
import app from '../app.json';
import { phone, scheduled, shown, tap } from './shims/expo-notifications';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';

// What the app asks the server, e.g. "save_push_phone ExponentPushToken[me]".
let asked: string[] = [];
let online = true;
// The channel the server will use for this phone.
let sentTo: string | undefined;
globalThis.fetch = async (url, init) => {
  if (!online) throw new TypeError('Network request failed');
  const name = String(url).split('/rpc/')[1];
  const body = JSON.parse(String(init?.body));
  asked.push(`${name} ${body.phone_token ?? Object.values(body).join(' ')}`);
  sentTo = body.phone_channel;
  if (name === 'ask_to_pay') return Response.json('too_soon');
  return new Response(null, { status: 204 });
};

beforeEach(() => {
  asked = [];
  online = true;
  Object.assign(phone, { granted: true, canAskAgain: true });
});

// First: the app makes its channels once per start.
test('after an update, the old channel stays until the server knows the new one', async () => {
  phone.channels.set('friend-alerts', { importance: 6 });
  online = false;
  await assert.rejects(setFriendAlerts(true));
  assert.ok(phone.channels.has('friend-alerts'));
  online = true;
  await setFriendAlerts(true);
  assert.deepEqual([...phone.channels.keys()], [sentTo]);
});

test('turning alerts on saves this phone on the server', async () => {
  assert.equal(await setFriendAlerts(true), 'on');
  assert.deepEqual(asked, ['save_push_phone ExponentPushToken[me]']);
  // Android has no sound for a message whose channel does not exist.
  assert.equal(phone.channels.get(sentTo!)?.sound, 'landfall_landing.wav');
});

test('reminders have their own sound, also the ones the old version made', async () => {
  phone.channels.set('trip-reminders', { importance: 2 }); // Silenced in Android's settings.
  const reminder = {
    identifier: 'reminder:item-1',
    tripId: 'trip-1',
    itemId: 'item-1',
    title: 'Flight',
    body: 'In 3 hours',
    fireAt: new Date(2030, 0, 1),
  };
  scheduled.set(reminder.identifier, {
    identifier: reminder.identifier,
    content: { data: { fingerprint: `${reminder.fireAt.getTime()}|Flight|In 3 hours` } },
    trigger: { channelId: 'trip-reminders' },
  });
  syncReminders([reminder]);
  await new Promise((done) => setTimeout(done, 20));

  const { content, trigger } = scheduled.get(reminder.identifier)!;
  const channel = phone.channels.get(trigger.channelId!);
  assert.equal(content.sound, 'landfall_takeoff.wav');
  assert.equal(channel?.sound, 'landfall_takeoff.wav');
  assert.equal(channel?.importance, 2, 'still silenced');
  assert.ok(!phone.channels.has('trip-reminders'));
});

test('every sound is in the build', () => {
  const plugin = app.expo.plugins.find((p) => p[0] === 'expo-notifications')?.[1] as { sounds: string[] };
  for (const { sound } of phone.channels.values()) {
    const file = plugin.sounds.find((path) => path.endsWith(`/${sound}`));
    assert.ok(file && existsSync(file), sound);
    assert.match(sound!, /^[a-z0-9_]+\.wav$/); // Android's rule for names
  }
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
