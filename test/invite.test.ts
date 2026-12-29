import assert from 'node:assert/strict';
import { test } from 'node:test';

import { translatorFor } from '../src/lib/i18n';
import { inviteLabel, inviteMessage, inviteTokenFrom, inviteUrl, isInviteToken } from '../src/lib/invite';
import { similarName } from '../src/lib/person';

const TOKEN = '99999999-9999-4999-8999-999999999999';

test('the link goes to the join page with the token', () => {
  assert.equal(inviteUrl(TOKEN), `https://axelchavez.com/landfall/join?t=${TOKEN}`);
  assert.equal(inviteLabel(TOKEN), `axelchavez.com/landfall/join?t=${TOKEN}`);
});

test('the message for Share, WhatsApp and email has the trip and the link', () => {
  assert.equal(inviteMessage(translatorFor('en'), 'Lisbon', TOKEN), `Join "Lisbon" on Landfall: ${inviteUrl(TOKEN)}`);
});

test('only a whole token counts as a token', () => {
  assert.equal(isInviteToken(TOKEN), true);
  assert.equal(isInviteToken(TOKEN.slice(0, 30)), false);
  assert.equal(isInviteToken('8KQ2-TYO'), false);
});

test('a scanned QR opens only if it is an invite', () => {
  assert.equal(inviteTokenFrom(inviteUrl(TOKEN)), TOKEN);
  assert.equal(inviteTokenFrom(`landfall://j/${TOKEN}`), TOKEN);
  assert.equal(inviteTokenFrom('https://example.com'), null);
  assert.equal(inviteTokenFrom(`https://example.com/landfall/join?t=${TOKEN}`), null);
  assert.equal(inviteTokenFrom(inviteUrl('not-a-token')), null);
});

test('a name that looks like one on the list is found, to ask "is this you?"', () => {
  const list = ['Dani', 'José Pérez', '太郎'].map((name) => ({ name }));
  for (const [typed, found] of [
    ['Dani', 'Dani'],
    [' DANI ', 'Dani'],
    ['Daniel Gómez', 'Dani'],
    ['Jose', 'José Pérez'],
    ['山田 太郎', '太郎'],
  ]) {
    assert.equal(similarName(list, typed)?.name, found, typed);
  }
  for (const other of ['Axel Chavez', 'José Gómez', 'Mia', '', '  ']) {
    assert.equal(similarName(list, other), undefined, other);
  }
});
