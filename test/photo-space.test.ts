import assert from 'node:assert/strict';
import { test } from 'node:test';

import { loadPhotoSpace, savedPhotoSpace } from '../src/db/sync/photo-space';
import { formatSpace } from '../src/lib/photo-limit';
import { setupDatabase } from './db';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';
await setupDatabase();

test('the last answer is saved, and stays when there is no internet', async () => {
  assert.equal(savedPhotoSpace(), null);

  let asked = '';
  globalThis.fetch = async (url) => {
    asked = String(url);
    return Response.json({ photos: 48, bytes: 12_400_000 });
  };
  assert.deepEqual(await loadPhotoSpace(), { photos: 48, bytes: 12_400_000 });
  assert.match(asked, /\/rpc\/my_photo_space$/);

  globalThis.fetch = async () => {
    throw new TypeError('Network request failed');
  };
  await assert.rejects(loadPhotoSpace());
  globalThis.fetch = async () => Response.json({ photos: 'many' });
  await assert.rejects(loadPhotoSpace());
  assert.deepEqual(savedPhotoSpace(), { photos: 48, bytes: 12_400_000 });
});

test('space is short to read', () => {
  assert.equal(formatSpace(0), '0 MB');
  assert.equal(formatSpace(20_000), '0.1 MB'); // never "0 MB" when there is a photo
  assert.equal(formatSpace(340_000), '0.3 MB');
  assert.equal(formatSpace(2_000_000), '2 MB');
  assert.equal(formatSpace(9_960_000), '10 MB');
  assert.equal(formatSpace(12_400_000), '12 MB');
});
