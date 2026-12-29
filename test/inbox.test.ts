import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';

import type { Notice } from '../src/db/sync/sync-types';
import { setLanguage, getT } from '../src/lib/i18n';
import { noticeDetail, noticeTarget, noticeTitle } from '../src/lib/notices';
import { setupDatabase } from './db';

process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://server.test';
process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY = 'test-key';
const { db } = await setupDatabase();
const { emptyInbox, loadInbox, seeInbox } = await import('../src/db/sync/inbox');
const { getState } = await import('../src/db/sync/engine');

const line = (rest: Partial<Notice>): Notice => ({
  id: 1, at: '2026-12-24T07:00:00.123456+00:00', seen: false, what: 'updated', who: 'Ana', event: 'Lisbon',
  event_id: 'lisbon', count: 0, names: [], thing: null, message: null, ...rest,
});

// The server's list, and what the app asked.
let list: Notice[] = [];
let asked: unknown[] = [];
let online = true;
let onList = async () => {};
globalThis.fetch = async (url, init) => {
  if (!online) throw new TypeError('Network request failed');
  const name = String(url).split('/rpc/')[1];
  asked.push(name === 'my_inbox' ? name : JSON.parse(String(init?.body)));
  if (name !== 'my_inbox') return new Response(null, { status: 204 });
  const answer = JSON.stringify(list);
  await onList();
  return new Response(answer, { headers: { 'content-type': 'application/json' } });
};
const saved = () => (JSON.parse(getState(db, 'inbox') ?? '[]') as Notice[]).map(({ id, seen }) => `${id}${seen ? '' : ' new'}`);

beforeEach(() => {
  list = [line({ id: 3, at: '2026-12-24T09:00:00.5+00:00', event_id: 'porto' }), line({ id: 2 }), line({ id: 1, seen: true })];
  asked = [];
  online = true;
  onList = async () => {};
});

test('the list is saved on the phone, and stays when there is no internet', async () => {
  await loadInbox();
  assert.deepEqual(saved(), ['3 new', '2 new', '1']);
  online = false;
  await assert.rejects(loadInbox());
  assert.deepEqual(saved(), ['3 new', '2 new', '1']);
  // Also when the answer is wrong.
  online = true;
  list = [line({ names: null as never })];
  await assert.rejects(loadInbox(), /Something went wrong/);
  assert.deepEqual(saved(), ['3 new', '2 new', '1']);
});

test('opening an event marks only its own lines, opening the list marks all', async () => {
  await loadInbox();
  asked = [];
  await seeInbox('lisbon');
  assert.deepEqual(saved(), ['3 new', '2', '1']);
  // The exact time, so a line that comes later stays new.
  assert.deepEqual(asked, [{ up_to: '2026-12-24T07:00:00.123456+00:00', on_trip: 'lisbon' }]);
  await seeInbox();
  assert.deepEqual(saved(), ['3', '2', '1']);
  assert.deepEqual(asked[1], { up_to: '2026-12-24T09:00:00.5+00:00', on_trip: null });
  // Nothing new: the server is not asked.
  await seeInbox();
  assert.equal(asked.length, 2);
});

test('an answer from before you saw the list does not make it new again', async () => {
  await loadInbox();
  onList = async () => {
    onList = async () => {};
    await seeInbox();
    list = list.map((notice) => ({ ...notice, seen: true }));
  };
  await loadInbox();
  assert.deepEqual(saved(), ['3', '2', '1']);
});

test('signing out empties it', async () => {
  await loadInbox();
  emptyInbox();
  assert.deepEqual(saved(), []);
});

test('a line says who did what, in the language of the app', () => {
  setLanguage('en');
  assert.equal(noticeTitle(getT(), line({ what: 'expense_added', count: 1 })), 'Ana added an expense');
  assert.equal(noticeTitle(getT(), line({ what: 'expense_added', count: 4 })), 'Ana added 4 expenses');
  assert.equal(noticeTitle(getT(), line({ what: 'joined', who: null })), 'Someone joined the event');
  // From a newer server.
  assert.equal(noticeTitle(getT(), line({ what: 'poll_added', count: 1 })), 'Ana updated the event');
  setLanguage('es');
  assert.equal(noticeTitle(getT(), line({ what: 'photo_added', count: 2 })), 'Ana agregó 2 fotos');
  setLanguage('en');

  assert.equal(noticeDetail(line({ count: 5, names: ['Taxi', 'Tea', 'Lunch'] })), 'Taxi, Tea, Lunch +2');
  assert.equal(noticeDetail(line({ count: 1, names: ['Taxi'] })), 'Taxi');
  assert.equal(noticeDetail(line({ count: 2 })), ''); // photos without a title
  assert.equal(noticeDetail(line({ message: 'Dinner was fun' })), 'Dinner was fun');
});

test('a tap opens the thing itself when it can', () => {
  const tripId = 'lisbon';
  const cases: [Partial<Notice>, unknown][] = [
    [{ what: 'expense_added', count: 1, thing: 'taxi' }, { tripId, expenseId: 'taxi' }],
    [{ what: 'expense_added', count: 2 }, { tripId }],
    [{ what: 'plan_changed', count: 1, thing: 'tram' }, { tripId, itemId: 'tram' }],
    [{ what: 'photo_added', count: 2, thing: 'tram' }, { tripId, itemId: 'tram' }],
    [{ what: 'photo_added', count: 1 }, { tripId, screen: 'details' }],
    [{ what: 'album' }, { tripId, screen: 'details' }],
    [{ what: 'paid_you' }, { tripId, screen: 'settle' }],
    [{ what: 'payment_added', count: 1 }, { tripId, screen: 'settle' }],
    [{ what: 'joined' }, { tripId }],
    [{ what: 'deleted', event_id: null }, null],
  ];
  for (const [rest, target] of cases) assert.deepEqual(noticeTarget(line(rest)), target, rest.what);
});
