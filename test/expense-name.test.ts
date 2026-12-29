import assert from 'node:assert/strict';
import { test } from 'node:test';

import { exifDate } from '../src/lib/date';
import { freeName, sameNameExpense } from '../src/lib/expense-name';
import { translatorFor } from '../src/lib/i18n';
import { everyoneNote } from '../src/lib/trip-friends';
import type { Person } from '../src/db/schema';

const t = translatorFor('en');

const list = [
  { id: '1', description: 'Clothing' },
  { id: '2', description: 'Lunch' },
  { id: '3', description: 'Lunch 2' },
  { id: '4', description: 'lunch' },
];

test('the same name is found, with other capitals or spaces', () => {
  for (const name of ['Clothing', ' clothing ', 'CLOTHING', 'Ｃｌｏｔｈｉｎｇ']) {
    assert.equal(sameNameExpense(list, name)?.id, '1', name);
  }
  assert.equal(sameNameExpense(list, 'Clothing for Ana'), undefined);
  assert.equal(sameNameExpense(list, '  '), undefined);
});

test('an edited expense keeps its own name, but cannot take another one', () => {
  assert.equal(sameNameExpense(list, 'clothing', list[0]), undefined);
  assert.equal(sameNameExpense(list, 'Lunch', list[3]), undefined, 'an old double can still be edited');
  assert.equal(sameNameExpense(list, 'Lunch', list[0])?.id, '2');
});

test('a free name is offered', () => {
  assert.equal(freeName(list, 'Clothing'), 'Clothing 2');
  assert.equal(freeName(list, 'Lunch'), 'Lunch 3');
  assert.equal(freeName(list, 'Lunch 2'), 'Lunch 3');
  assert.equal(freeName([{ id: '1', description: 'Room 101' }], 'Room 101'), 'Room 101 2');
});

test('the warning names only friends who joined', () => {
  const person = (displayName: string, rest: Partial<Person> = {}) =>
    ({ displayName, userId: null, isSelf: false, deletedAt: null, ...rest }) as Person;
  const me = person('Me', { userId: 'me', isSelf: true });
  const joined = (name: string) => person(name, { userId: name });

  assert.equal(everyoneNote(t, [me, person('Typed only')]), null);
  assert.equal(everyoneNote(t, [me, { ...joined('Left'), deletedAt: new Date() }]), null);
  assert.match(everyoneNote(t, [me, joined('Ana')])!, /\. Ana will see it too\.$/);
  assert.match(everyoneNote(t, [me, joined('Ana'), joined('Ben')])!, /\. Ana and Ben will/);
  assert.match(everyoneNote(t, [me, joined('A'), joined('B'), joined('C')])!, /\. A, B and C will/);
  assert.match(everyoneNote(t, [me, joined('A'), joined('B'), joined('C'), joined('D')])!, /\. A, B and 2 more will/);
});

test("a gallery photo keeps its own date", () => {
  assert.equal(exifDate('2026:12:20 14:33:02')?.getTime(), new Date(2026, 11, 20, 14, 33, 2).getTime());
  for (const broken of [undefined, null, '', '0000:00:00 00:00:00', 'yesterday']) {
    assert.equal(exifDate(broken), null);
  }
});
