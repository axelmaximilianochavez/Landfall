import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { focusManager, QueryObserver } from '@tanstack/react-query';

import { getRate } from '../src/api/exchange-rate/exchange-rate';
import { MINUTE, queryClient } from '../src/api/query-client';
import { weatherQuery } from '../src/api/weather/weather';

const NOON = Date.parse('2027-01-16T12:00:00');
let calls: string[] = [];

/** The internet, for one test. A null answer is no connection. */
function online(answer: (url: string) => unknown) {
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    const body = answer(String(url));
    if (body === null) throw new TypeError('Network request failed');
    return Response.json(body);
  };
}

/** Lets the answers that are ready arrive. */
const settle = async () => {
  for (let i = 0; i < 20; i++) {
    mock.timers.tick(0);
    await new Promise((done) => setImmediate(done));
  }
};
const wait = async (ms: number) => {
  mock.timers.tick(ms);
  await settle();
};

const sunny = (degrees: number) => ({
  current: { temperature_2m: degrees, weather_code: 0, is_day: 1 },
  daily: {
    time: ['2027-01-16'],
    weather_code: [0],
    temperature_2m_max: [9 as number | null],
    temperature_2m_min: [1 as number | null],
    sunrise: ['2027-01-16T06:58'],
    sunset: ['2027-01-16T16:52'],
  },
});

beforeEach(() => {
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: NOON });
  calls = [];
  // What QueryClientProvider does in the app: listen for coming back to it.
  queryClient.mount();
});
afterEach(() => {
  queryClient.unmount();
  queryClient.clear();
  focusManager.setFocused(undefined);
  mock.timers.reset();
});

test('the weather now is asked again after half an hour, when you come back to the app', async () => {
  let degrees = 5;
  online(() => sunny(degrees));
  const card = new QueryObserver(queryClient, weatherQuery(36.65, 138.18, null));
  const close = card.subscribe(() => {});
  await settle();
  assert.equal(card.getCurrentResult().data?.weather?.currentC, 5);

  const comeBackAfter = async (minutes: number) => {
    focusManager.setFocused(false);
    await wait(minutes * MINUTE);
    focusManager.setFocused(true);
    await settle();
  };
  degrees = 8;
  await comeBackAfter(10);
  assert.equal(calls.length, 1, 'ten minutes: the same answer');
  await comeBackAfter(25);
  assert.equal(calls.length, 2);
  assert.equal(card.getCurrentResult().data?.weather?.currentC, 8);

  // An old temperature must not say NOW.
  online(() => null);
  await comeBackAfter(60);
  await wait(MINUTE);
  assert.equal(card.getCurrentResult().isError, true);
  close();
});

test('two pins on one street share a call, and a failure is not kept', async () => {
  online(() => null);
  const first = queryClient.fetchQuery(weatherQuery(36.651, 138.181, null));
  const failed = assert.rejects(first);
  await settle();
  await wait(MINUTE);
  await failed;
  assert.equal(calls.length, 2, 'one more try, not three');

  online(() => sunny(5));
  await queryClient.fetchQuery(weatherQuery(36.651, 138.181, null));
  await queryClient.fetchQuery(weatherQuery(36.652, 138.182, null));
  assert.equal(calls.length, 3);
});

test('a day too far away needs no call', async () => {
  online(() => null);
  const far = await queryClient.fetchQuery(weatherQuery(36.65, 138.18, '2027-03-01'));
  assert.deepEqual(far, { availableFrom: '2027-02-14' });
  assert.deepEqual(await queryClient.fetchQuery(weatherQuery(36.65, 138.18, '2026-01-01')), {});
  assert.equal(calls.length, 0);
});

test('a day with no numbers yet says when it opens, and never shows 0 degrees', async () => {
  const empty = sunny(5);
  Object.assign(empty.daily, { weather_code: [null], temperature_2m_max: [null], temperature_2m_min: [null] });
  online(() => empty);
  const lastDay = await queryClient.fetchQuery(weatherQuery(21.3, -157.8, '2027-01-31'));
  assert.deepEqual(lastDay, { availableFrom: '2027-01-17' });
  assert.deepEqual(await queryClient.fetchQuery(weatherQuery(21.3, -157.8, '2027-01-02')), {});

  online(() => ({ daily: { time: ['2027-01-20'] } }));
  const failed = assert.rejects(queryClient.fetchQuery(weatherQuery(21.3, -157.8, '2027-01-20')), /Something went wrong/);
  await settle();
  await wait(MINUTE);
  await failed;
});

test('a rate that is not a number above 0 is not used', async () => {
  online((url) => (url.includes('frankfurter') ? { rates: { JPY: 0 } } : { eur: { jpy: 162, usd: 'n/a' } }));
  assert.equal(await getRate('EUR', 'JPY', '2027-01-10'), 162);
});

test('a rate comes from the backup when the first one does not have it, once', async () => {
  online((url) => (url.includes('frankfurter') ? { rates: {} } : { twd: { jpy: 4.8 } }));
  const rate = () => getRate('TWD', 'JPY', '2027-01-10');
  assert.deepEqual(await Promise.all([rate(), rate()]), [4.8, 4.8]);
  assert.equal(await rate(), 4.8);
  assert.equal(calls.length, 2);
});

test('with no rate anywhere it fails, so the expense waits for the next time', async () => {
  const failsWith = async (answer: unknown, message: RegExp) => {
    online(() => answer);
    const failed = assert.rejects(getRate('USD', 'JPY', '2027-01-10'), message);
    await settle();
    await wait(MINUTE);
    await failed;
  };
  await failsWith({}, /No rate/);
  await failsWith(null, /No answer/);
});

test('a call that can cost money is never repeated on its own', async () => {
  const search = new QueryObserver(queryClient, {
    queryKey: ['places', 'en', 'gwangjang'],
    queryFn: async () => {
      calls.push('google');
      throw new Error('Autocomplete failed (500)');
    },
    staleTime: Infinity,
  });
  const close = search.subscribe(() => {});
  await settle();
  await wait(5 * MINUTE);
  focusManager.setFocused(false);
  focusManager.setFocused(true);
  await settle();
  assert.equal(search.getCurrentResult().isError, true);
  assert.equal(calls.length, 1);
  close();
});
