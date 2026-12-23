import assert from 'node:assert/strict';
import { test } from 'node:test';

import { createExpense, updateExpense, type ExpenseChanges } from '../db/queries/expense';
import { createItem, findTrip, updateItem } from '../db/queries/trip';
import { createTrip } from '../db/queries/trips';
import { pairId } from '../lib/id';
import { setupDatabase } from './db';

const { raw } = await setupDatabase();
const tripId = createTrip({ title: 'Osaka', companions: ['Ana', 'Ben'] });
const ids = Object.fromEntries(
  raw
    .prepare('SELECT id, display_name FROM people WHERE trip_id = ?')
    .all(tripId)
    .map((row) => [row.display_name, row.id as string])
);
const [me, ana, ben] = [ids.Me, ids.Ana, ids.Ben];

type JoinRow = { id: string; person_id: string; deleted_at: number | null; updated_at: number };

function rows(table: 'item_people' | 'expense_shares', parent: string, parentId: string) {
  const list = raw.prepare(`SELECT * FROM ${table} WHERE ${parent} = ?`).all(parentId) as JoinRow[];
  return new Map(list.map((row) => [row.person_id, row]));
}

test('pairId is the same on every call, and the order of the pair matters', () => {
  assert.equal(pairId('a', 'b'), pairId('a', 'b'));
  assert.notEqual(pairId('a', 'b'), pairId('b', 'a'));
  assert.match(pairId('a', 'b'), /^[0-9a-f]{8}-[0-9a-f]{4}-5[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
});

test('who is on an item: removed people are soft-deleted, and come back with the same row', () => {
  const base = { kind: 'activity' as const, title: 'Ramen' };
  const itemId = createItem({ tripId, ...base, personIds: [me, ana] });
  const first = rows('item_people', 'item_id', itemId);
  assert.equal(first.get(me)?.id, pairId(itemId, me));
  assert.equal(first.get(ana)?.id, pairId(itemId, ana));

  updateItem({ id: itemId, ...base, personIds: [ana, ben] });
  const second = rows('item_people', 'item_id', itemId);
  assert.ok(second.get(me)?.deleted_at, 'me is soft-deleted, not gone');
  assert.equal(second.get(ana)?.updated_at, first.get(ana)?.updated_at, 'ana is not touched');
  assert.equal(second.get(ben)?.id, pairId(itemId, ben));

  updateItem({ id: itemId, ...base, personIds: [me, ana, ben] });
  const third = rows('item_people', 'item_id', itemId);
  assert.equal(third.size, 3);
  assert.equal(third.get(me)?.id, first.get(me)?.id);
  assert.equal(third.get(me)?.deleted_at, null);

  updateItem({ id: itemId, ...base, personIds: [ana] });
  const shown = findTrip(tripId).sync().items.find((item) => item.id === itemId);
  assert.deepEqual(shown?.people.map((p) => p.personId), [ana]);
});

test('expense shares: the split is redone, removed people are soft-deleted and can come back', () => {
  const expense: Omit<ExpenseChanges, 'id'> = {
    description: 'Taxi',
    category: 'transport',
    amountMinor: 1000,
    currency: 'JPY',
    paidByPersonId: me,
    spentAt: new Date(),
    coveredPersonIds: [me, ana],
    storagePath: null,
  };
  const expenseId = createExpense({ tripId, ...expense });
  const first = rows('expense_shares', 'expense_id', expenseId);
  assert.equal(first.get(ana)?.id, pairId(expenseId, ana));

  updateExpense({ id: expenseId, ...expense, coveredPersonIds: [me, ana, ben] });
  const amounts = () =>
    raw
      .prepare('SELECT person_id, share_amount_minor FROM expense_shares WHERE expense_id = ? AND deleted_at IS NULL')
      .all(expenseId)
      .map((row) => [row.person_id, row.share_amount_minor]);
  assert.deepEqual(new Map(amounts() as [string, number][]), new Map([[me, 334], [ana, 333], [ben, 333]]));

  updateExpense({ id: expenseId, ...expense, coveredPersonIds: [me] });
  assert.deepEqual(amounts(), [[me, 1000]]);
  const shown = findTrip(tripId).sync().expenses.find((e) => e.id === expenseId);
  assert.deepEqual(shown?.shares.map((s) => s.personId), [me]);

  updateExpense({ id: expenseId, ...expense, coveredPersonIds: [me, ana] });
  const last = rows('expense_shares', 'expense_id', expenseId);
  assert.equal(last.get(ana)?.id, first.get(ana)?.id, 'Ana gets the old row back');
  assert.deepEqual(new Map(amounts() as [string, number][]), new Map([[me, 500], [ana, 500]]));
  assert.equal(last.size, 3, 'no new rows, only the 3 people ever on it');
});
