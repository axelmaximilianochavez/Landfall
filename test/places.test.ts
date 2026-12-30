import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { autocomplete, mapPictureQuery, placeDetails } from '../src/api/places/places';
import { ExpectedError } from '../src/lib/error';
import { setLanguage } from '../src/lib/i18n';
import { saved } from './shims/expo-image';

setLanguage('en');
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.supabase.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'public';
const signIn = (expiresIn: number) =>
  AsyncStorage.setItem(
    'sb-abc-auth-token',
    JSON.stringify({ access_token: 'ana', refresh_token: 'x', expires_at: Date.now() / 1000 + expiresIn, user: { id: 'ana' } })
  );
await signIn(3600);

const suggestion = { placeId: 'ChIJ123456789', mainText: 'Senso-ji', secondaryText: 'Asakusa' };
type Source = { uri: string; headers?: Record<string, string> };
const picture = (isDark: boolean) => (mapPictureQuery(35.7148, 139.7967, isDark).queryFn as () => Promise<Source>)();

test('address search asks our server, as the person who is signed in', async () => {
  const bodies: unknown[] = [];
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://abc.supabase.test/functions/v1/maps');
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer ana');
    bodies.push(JSON.parse(String(init?.body)));
    return Response.json({ suggestions: [{ placePrediction: { placeId: 'p', text: { text: 'Senso-ji' } } }], location: { latitude: 1, longitude: 2 } });
  };
  assert.deepEqual(await autocomplete(' senso ', 's1'), [{ placeId: 'p', mainText: 'Senso-ji', secondaryText: '' }]);
  assert.deepEqual(await placeDetails(suggestion, 's1'), { name: 'Senso-ji', address: 'Asakusa', lat: 1, lng: 2, googlePlaceId: 'ChIJ123456789' });
  assert.deepEqual(bodies, [{ search: 'senso', session: 's1', language: 'en' }, { place: 'ChIJ123456789', session: 's1', language: 'en' }]);
});

test('a no from the server is an error, and no internet is not a bug to log', async () => {
  globalThis.fetch = async () => Response.json({ error: 'too_many' }, { status: 429 });
  await assert.rejects(autocomplete('senso', 's1'), /too_many/);
  globalThis.fetch = async () => { throw new TypeError('Network request failed'); };
  await assert.rejects(autocomplete('senso', 's1'), (error: Error) => error instanceof ExpectedError);
});

test('our server accepts the link of a map picture, light and dark', async () => {
  const light = await picture(false);
  assert.deepEqual(light.headers, { apikey: 'public', Authorization: 'Bearer ana' });
  assert.equal(light.uri, 'https://abc.supabase.test/functions/v1/maps?lat=35.714800&lng=139.796700&pin=FF6A3D');
  assert.equal((await picture(false)).uri, light.uri, 'the same place has the same link, so it is loaded once');

  Object.assign(globalThis, { Deno: { env: { get: () => 'https://db.test' } } });
  const { default: maps } = await import('../supabase/functions/maps/index.ts');
  globalThis.fetch = async (input) => (String(input).startsWith('https://db.test') ? Response.json('ok') : new Response('png'));
  for (const isDark of [false, true]) {
    const { uri, headers } = await picture(isDark);
    assert.equal((await maps.fetch(new Request(uri, { headers }))).status, 200);
  }
});

test('a picture on the phone needs no sign-in, so it shows at once offline', async () => {
  const { uri } = await picture(false);
  saved.add(uri);
  await signIn(-60);
  globalThis.fetch = async () => assert.fail('it asked the internet');
  assert.deepEqual(await picture(false), { uri });
});

test('the app has no Google key in its code', () => {
  assert.doesNotMatch(readFileSync('src/api/places/places.ts', 'utf8'), /GOOGLE_MAPS_KEY|googleapis/);
});
