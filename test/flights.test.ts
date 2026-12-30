import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';

import { lookupFlight } from '../src/api/flights/flights';
import { ExpectedError } from '../src/lib/error';
import { setLanguage } from '../src/lib/i18n';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://abc.supabase.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'public';
await AsyncStorage.setItem(
  'sb-abc-auth-token',
  JSON.stringify({ access_token: 'ana', refresh_token: 'x', expires_at: Date.now() / 1000 + 3600, user: { id: 'ana' } })
);
setLanguage('en');

const answer = (body: unknown, status = 200) => {
  globalThis.fetch = async (url, init) => {
    assert.equal(String(url), 'https://abc.supabase.test/functions/v1/flights');
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer ana');
    assert.deepEqual(JSON.parse(String(init?.body)), { number: 'TR885', date: '2027-01-16' });
    return Response.json(body, { status });
  };
};
const leg = (from: string, to: string) => ({
  number: 'TR 885',
  departure: { airport: { iata: from }, scheduledTime: { local: '2027-01-16 08:20+09:00', utc: '2027-01-15 23:20Z' } },
  arrival: { airport: { iata: to }, scheduledTime: { local: '2027-01-16 14:35+08:00', utc: '2027-01-16 06:35Z' } },
});

test('every leg of the number comes back, one or many', async () => {
  answer([leg('NRT', 'TPE'), leg('TPE', 'SIN')]);
  const legs = await lookupFlight(' tr 885 ', '2027-01-16');
  assert.deepEqual(legs.map(({ fromIata, toIata }) => [fromIata, toIata]), [['NRT', 'TPE'], ['TPE', 'SIN']]);
  assert.deepEqual([legs[0].departTime, legs[0].arriveTime, legs[0].durationMinutes], ['08:20', '14:35', 435]);
  answer(leg('NRT', 'SIN'));
  assert.equal((await lookupFlight('TR885', '2027-01-16')).length, 1);
});

test('what the service does not know is left empty', async () => {
  const flight = leg('NRT', 'SIN');
  answer([{ ...flight, status: null, aircraft: { model: null }, arrival: { airport: { iata: null } } }]);
  const [{ status, aircraft, toIata, arriveTime, durationMinutes }] = await lookupFlight('TR885', '2027-01-16');
  assert.deepEqual([status, aircraft, toIata, arriveTime, durationMinutes], [null, null, null, null, null]);
});

test('each problem has its own text to show', async () => {
  const look = () => lookupFlight('TR885', '2027-01-16');
  answer([]);
  await assert.rejects(look(), /No TR885 found on that date/);
  answer({ error: 'bad_request' }, 400);
  await assert.rejects(look(), /No TR885 found on that date/);
  answer({ error: 'busy' }, 503);
  await assert.rejects(look(), /Too many lookups/);
  answer({ error: 'too_many' }, 429);
  await assert.rejects(look(), /used all your flight lookups/);
  // Something to fix goes in the log, no internet does not.
  answer({ error: 'failed' }, 502);
  await assert.rejects(look(), (error: Error) => /Could not reach/.test(error.message) && !(error instanceof ExpectedError));
  answer({ message: 'You are not subscribed to this API.' });
  await assert.rejects(look(), /Could not reach the flight service/);
  globalThis.fetch = async () => new Response('not json');
  await assert.rejects(look(), /Could not reach the flight service/);
  globalThis.fetch = async () => {
    throw new TypeError('Network request failed');
  };
  await assert.rejects(look(), (error: Error) => /Could not reach/.test(error.message) && error instanceof ExpectedError);
  await assert.rejects(lookupFlight('', '2027-01-16'), /Enter a flight number/);
});

test('the app has no flight key in its code', () => {
  assert.doesNotMatch(readFileSync('src/api/flights/flights.ts', 'utf8'), /AERODATABOX_KEY|rapidapi/);
});
