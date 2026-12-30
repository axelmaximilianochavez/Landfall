import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { secureStorage } from '../src/lib/secure-storage';
import { supabase } from '../src/lib/supabase';
import { broken, values as encrypted } from './shims/expo-secure-store';

// These tests break things on purpose, and each problem is logged.
mock.method(console, 'error', () => {});

beforeEach(() => {
  broken.read = broken.write = false;
});

test('a sign-in from before the update moves, and no plain copy stays', async () => {
  await AsyncStorage.setItem('old', 'token');
  assert.deepEqual(await Promise.all([secureStorage.getItem('old'), secureStorage.getItem('old')]), ['token', 'token']);
  assert.equal(encrypted.get('old'), 'token');
  assert.equal(await AsyncStorage.getItem('old'), null);
});

test('an old copy never replaces a newer sign-in', async () => {
  await AsyncStorage.setItem('both', 'old');
  encrypted.set('both', 'new');
  assert.equal(await secureStorage.getItem('both'), 'new');
  assert.equal(await AsyncStorage.getItem('both'), null);

  await AsyncStorage.setItem('saved-first', 'old');
  await Promise.all([secureStorage.getItem('saved-first'), secureStorage.setItem('saved-first', 'new')]);
  assert.equal(await secureStorage.getItem('saved-first'), 'new');
});

test('a phone that cannot encrypt never gets a new plain copy', async () => {
  broken.write = true;
  await AsyncStorage.setItem('stuck', 'old');
  assert.equal(await secureStorage.getItem('stuck'), null);
  assert.equal(await AsyncStorage.getItem('stuck'), 'old', 'kept for the next start');

  await assert.rejects(secureStorage.setItem('fresh', 'token'));
  assert.equal(await AsyncStorage.getItem('fresh'), null);
});

test('a sign-in the phone cannot read is the same as signed out', async () => {
  await secureStorage.setItem('lost', 'token');
  broken.read = true;
  assert.equal(await secureStorage.getItem('lost'), null);
});

test('removing takes both copies', async () => {
  broken.write = true;
  await AsyncStorage.setItem('gone', 'old');
  await secureStorage.getItem('gone');
  encrypted.set('gone', 'new');
  await secureStorage.removeItem('gone');
  assert.equal(encrypted.has('gone'), false);
  assert.equal(await AsyncStorage.getItem('gone'), null);
});

test('people stay signed in after the update, and logging out without internet leaves nothing', async () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'key';
  const KEY = 'sb-localhost-auth-token';
  const inAnHour = Math.floor(Date.now() / 1000) + 3600;
  const session = { access_token: 'a.b.c', refresh_token: 'r', expires_at: inAnHour, user: { id: 'me' } };
  await AsyncStorage.setItem(KEY, JSON.stringify(session));

  const { data } = await supabase().auth.getSession();
  assert.equal(data.session?.user.id, 'me');
  assert.equal(await AsyncStorage.getItem(KEY), null, 'no plain copy');
  assert.ok(encrypted.has(KEY));

  const offline = mock.method(globalThis, 'fetch', async () => {
    throw new TypeError('Network request failed');
  });
  await supabase().auth.signOut({ scope: 'local' }).catch(() => {});
  offline.mock.restore();
  assert.equal(encrypted.has(KEY), false);
  assert.equal(await AsyncStorage.getItem(KEY), null);
});
