import assert from 'node:assert/strict';
import { test } from 'node:test';

import { lookupFlight } from '../src/api/flights/flights';
import { setLanguage } from '../src/lib/i18n';

process.env.EXPO_PUBLIC_AERODATABOX_KEY = 'test-key';
setLanguage('en');

const answer = (body: unknown, status = 200) => {
  globalThis.fetch = async (url) => {
    assert.match(String(url), /\/flights\/number\/TR885\/2027-01-16\?/);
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
  answer({}, 404);
  await assert.rejects(look(), /No TR885 found on that date/);
  answer([]);
  await assert.rejects(look(), /No TR885 found on that date/);
  globalThis.fetch = async () => new Response(null, { status: 204 });
  await assert.rejects(look(), /No TR885 found on that date/);
  answer({}, 429);
  await assert.rejects(look(), /Too many lookups/);
  answer({}, 500);
  await assert.rejects(look(), /Lookup failed \(500\)/);
  answer({ message: 'You are not subscribed to this API.' });
  await assert.rejects(look(), /Could not reach the flight service/);
  globalThis.fetch = async () => new Response('not json');
  await assert.rejects(look(), /Could not reach the flight service/);
  globalThis.fetch = async () => {
    throw new TypeError('Network request failed');
  };
  await assert.rejects(look(), /Could not reach the flight service/);
  await assert.rejects(lookupFlight('', '2027-01-16'), /Enter a flight number/);
});
