import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, mock, test } from 'node:test';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

import { ExpectedError } from '../src/lib/error';
import { fetchInTime } from '../src/lib/online';

// Never answers. /slow starts an answer and does not finish it.
const calls: string[] = [];
const server = createServer((request, response) => {
  calls.push(request.url!);
  if (request.url === '/slow') response.write('{"half":');
});
await new Promise<void>((ready) => server.listen(0, '127.0.0.1', ready));
const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
after(() => {
  server.closeAllConnections();
  server.close();
});

test('a call with no answer stops, and is not a bug to log', async () => {
  await assert.rejects(fetchInTime(url, undefined, 50), (error: Error) => {
    assert.ok(error instanceof ExpectedError);
    assert.match(error.message, /No answer/);
    return true;
  });
});

test('an answer that stops halfway stops too', async () => {
  const response = await fetchInTime(`${url}/slow`, undefined, 50);
  await assert.rejects(response.json());
});

test('the caller can still stop it', async () => {
  const typing = new AbortController();
  const search = fetchInTime(url, { signal: typing.signal });
  typing.abort();
  await assert.rejects(search, (error: Error) => !(error instanceof ExpectedError));
});

test('Supabase does not repeat a call that was too slow', async () => {
  const { serverError } = await import('../src/lib/supabase');
  const client = createClient(url, 'key', { global: { fetch: (to, init) => fetchInTime(to, init, 50) } });
  const { error } = await client.from('trips').select('id');
  assert.equal(calls.filter((path) => path.startsWith('/rest/')).length, 1);
  assert.ok(serverError(error!) instanceof ExpectedError);
});

test('a refused row is an error to log, with the words of the server', async () => {
  const { serverError } = await import('../src/lib/supabase');
  const said = { code: '42501', message: 'not allowed', details: '', hint: '', name: 'PostgrestError' };
  const error = serverError(said as never, 'Could not send it');
  assert.ok(!(error instanceof ExpectedError));
  assert.equal(error.message, 'Could not send it');
  assert.match(String(error.cause), /42501: not allowed/);
});

test('an old sign-in without internet is not the same as signed out', async () => {
  process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost';
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'key';
  const { getSession } = await import('../src/lib/supabase');
  assert.equal(await getSession(), null, 'nobody signed in');

  const anHourAgo = Math.floor(Date.now() / 1000) - 3600;
  await AsyncStorage.setItem(
    'sb-localhost-auth-token',
    JSON.stringify({ access_token: 'a.b.c', refresh_token: 'r', expires_at: anHourAgo, user: { id: 'me' } })
  );
  const online = globalThis.fetch;
  globalThis.fetch = async () => {
    throw new TypeError('Network request failed');
  };
  mock.timers.enable({ apis: ['Date', 'setTimeout'], now: Date.now() });
  try {
    const asked = assert.rejects(getSession(), ExpectedError);
    let done = false;
    asked.finally(() => (done = true)).catch(() => {});
    while (!done) {
      mock.timers.tick(1000);
      await new Promise((next) => setImmediate(next));
    }
    await asked;
    assert.ok(await AsyncStorage.getItem('sb-localhost-auth-token'), 'still signed in on this phone');
  } finally {
    mock.timers.reset();
    globalThis.fetch = online;
  }
});
