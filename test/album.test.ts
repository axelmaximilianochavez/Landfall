import assert from 'node:assert/strict';
import { test } from 'node:test';

import { albumLink } from '../src/lib/album';

test('a shared album link is found, also inside a message', () => {
  assert.equal(albumLink('https://photos.app.goo.gl/AbC123_-x'), 'https://photos.app.goo.gl/AbC123_-x');
  assert.equal(
    albumLink('Our trip!\nhttps://photos.app.goo.gl/AbC123 see you'),
    'https://photos.app.goo.gl/AbC123'
  );
  const long = 'https://photos.google.com/share/AF1Qip-x_1?key=a1B2_c';
  assert.equal(albumLink(long), long);
  assert.equal(albumLink('https://photos.google.com/u/0/share/AF1Q'), 'https://photos.google.com/u/0/share/AF1Q');
});

test('anything else is not an album', () => {
  for (const text of [
    null,
    '',
    'hello',
    'https://photos.google.com/',
    'https://photos.google.com/album/AF1Qip', // only its owner can open it
    'http://photos.app.goo.gl/AbC123',
    'https://photos.app.goo.gl.evil.com/AbC123',
    'https://evil.com/photos.app.goo.gl/AbC123',
    'intent://photos.app.goo.gl/AbC123',
  ]) {
    assert.equal(albumLink(text), null, String(text));
  }
});
