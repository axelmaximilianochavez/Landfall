import assert from 'node:assert/strict';
import { test } from 'node:test';

import { redirectSystemPath } from '../src/app/+native-intent';
import { setLinkingURL } from './shims/expo-linking';

const INVITE = 'landfall://j/99999999-9999-4999-8999-999999999999';

test('the link that opened the app is used, even when the router gave up waiting for it', () => {
  setLinkingURL(INVITE);
  assert.equal(redirectSystemPath({ path: 'landfall:///', initial: true }), INVITE);
  assert.equal(redirectSystemPath({ path: 'landfall:///', initial: true }), 'landfall:///', 'only once');
});

test('a link that comes while the app is open does not open again at the next start', () => {
  setLinkingURL(INVITE);
  assert.equal(redirectSystemPath({ path: INVITE, initial: false }), INVITE);
  assert.equal(redirectSystemPath({ path: 'landfall:///', initial: true }), 'landfall:///');
});

test('a link with broken % codes opens the home screen, and cannot freeze the app', () => {
  const broken = `${INVITE}?x=${'%80'.repeat(20000)}`;
  setLinkingURL(broken);
  assert.equal(redirectSystemPath({ path: 'landfall:///', initial: true }), '/');
  assert.equal(redirectSystemPath({ path: broken, initial: false }), '/');
});

test('a link with good % codes still opens', () => {
  const link = `${INVITE}?name=${encodeURIComponent('Añana 京都 100%')}`;
  assert.equal(redirectSystemPath({ path: link, initial: false }), link);
});
