import assert from 'node:assert/strict';
import { test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { loadProfile, storeProfile } from '../src/lib/profile';

const KEY = 'landfall.profile.v1';

test('your details are read once, then kept', async () => {
  await AsyncStorage.setItem(KEY, JSON.stringify({ name: 'Ana', email: 'ana@example.com' }));
  const first = await loadProfile();
  assert.equal(first.name, 'Ana');
  assert.equal(first.friendAlerts, true); // not in an older record: the default

  await AsyncStorage.removeItem(KEY);
  assert.equal(await loadProfile(), first);
});

test('a change is there at once, and saved', async () => {
  const next = { ...(await loadProfile()), name: 'Ana Maria' };
  const saving = storeProfile(next);
  assert.equal(await loadProfile(), next);
  await saving;
  assert.equal(JSON.parse((await AsyncStorage.getItem(KEY)) ?? '{}').name, 'Ana Maria');
});
