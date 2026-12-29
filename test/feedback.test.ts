import assert from 'node:assert/strict';
import { test } from 'node:test';

import { sendFeedback } from '../src/api/feedback/feedback';
import { setLanguage } from '../src/lib/i18n';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';
setLanguage('en');

test('feedback goes to the server with the version and the phone', async () => {
  let sent: unknown;
  globalThis.fetch = async (url, init) => {
    assert.match(String(url), /\/rpc\/send_feedback$/);
    sent = JSON.parse(String(init?.body));
    return Response.json('sent');
  };
  await sendFeedback('The map is slow.');
  assert.deepEqual(sent, {
    message: 'The map is slow.',
    app_version: '1.0.0 (build 11)',
    phone: 'Android 16, Pixel 9 Pro',
  });
});

test('when it is not sent, the person is told why', async () => {
  globalThis.fetch = async () => Response.json('too_many');
  await assert.rejects(sendFeedback('Hi'), /try again tomorrow/);
  globalThis.fetch = async () => Response.json(null);
  await assert.rejects(sendFeedback('Hi'), /Something went wrong/);
  globalThis.fetch = async () => {
    throw new TypeError('Network request failed');
  };
  await assert.rejects(sendFeedback('Hi'), /Check your connection/);
});
