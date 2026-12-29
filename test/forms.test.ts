import assert from 'node:assert/strict';
import { test } from 'node:test';

import { toISODate } from '../src/lib/date';
import { BLANK_EVENT, eventFromState, missingInEvent, type EventFormState } from '../src/lib/event-form';
import { missingInExpense, splitOf, type ExpenseFormState } from '../src/lib/expense-form';
import { translatorFor } from '../src/lib/i18n';
import { formStateFromItem, missingInItem, type ItemFormState } from '../src/lib/item-form';

const t = translatorFor('en');
const event = (changes: Partial<EventFormState>): EventFormState => ({ ...BLANK_EVENT, title: 'Tokyo', ...changes });

test('a new event says what is missing', () => {
  assert.equal(missingInEvent(t, BLANK_EVENT), 'Add a name for the event.');
  assert.equal(missingInEvent(t, event({ title: '  ' })), 'Add a name for the event.');
  assert.match(missingInEvent(t, event({ companionDraft: ' Ana ' })) ?? '', /^“Ana” is not added yet/);
  assert.equal(missingInEvent(t, event({})), null);
});

test('only a trip has two dates and destinations', () => {
  const filled = {
    startDate: '2027-01-16',
    endDate: '2027-01-20',
    destinations: [{ name: 'Kyoto' }, { name: ' ' }],
  };
  const trip = eventFromState(event({ ...filled, title: ' Tokyo ' }));
  assert.equal(trip.title, 'Tokyo');
  assert.deepEqual([trip.startDate, trip.endDate], ['2027-01-16', '2027-01-20']);
  assert.deepEqual(trip.destinations, [{ name: 'Kyoto' }], 'one with no name is left out');
  assert.deepEqual(eventFromState(event({ ...filled, features: ['expenses'] })).destinations, []);

  const day = eventFromState(event({ ...filled, kind: 'day' }));
  assert.deepEqual([day.startDate, day.endDate], ['2027-01-16', '2027-01-16']);
  assert.deepEqual(day.destinations, []);
});

test('a day plan is today until you pick a day, and only expenses has no day', () => {
  const today = toISODate(new Date());
  assert.deepEqual([eventFromState(event({ kind: 'hangout' })).startDate], [today]);
  const costs = eventFromState(event({ kind: 'costs' }));
  assert.deepEqual([costs.startDate, costs.endDate], [null, null]);
});

test('an expense says what is missing, one thing at a time', () => {
  const missing = (changes: Partial<ExpenseFormState>, amountMinor: number | null, nameTaken = false) => {
    const state = { currency: 'JPY', description: 'Ramen', covers: null, splitMode: 'equal', exactText: {}, ...changes } as ExpenseFormState;
    return missingInExpense(t, state, { amountMinor, split: splitOf(state, ['a', 'b'], amountMinor), payerId: 'a', nameTaken });
  };
  assert.equal(missing({ description: '' }, null), 'Add an amount.');
  assert.equal(missing({}, 0), 'Add an amount.');
  assert.equal(missing({ description: ' ' }, 1000), 'Say what it was for.');
  assert.equal(missing({}, 1000, true), 'This name is already used. Pick another one.');
  assert.equal(missing({ covers: [] }, 1000), 'Pick who it is for.');
  assert.equal(missing({}, 1000), null);

  const exact = (a: string, b: string) => missing({ splitMode: 'exact', exactText: { a, b } }, 1000);
  assert.equal(exact('', ''), '¥1,000 left to split.');
  assert.equal(exact('500', ''), '¥500 left to split.');
  assert.equal(exact('900', '300'), '¥200 more than the total.');
  assert.equal(exact('1000', ''), null);
});

test('a flight needs its number or both ends, the others a name', () => {
  const missing = (changes: Partial<ItemFormState>) => missingInItem(t, { ...formStateFromItem(), ...changes });
  assert.equal(missing({}), 'Add the flight number, or both From and To.');
  assert.equal(missing({ from: 'NRT' }), 'Add the flight number, or both From and To.');
  assert.equal(missing({ from: 'NRT', to: 'SIN' }), null);
  assert.equal(missing({ code: 'TR 885' }), null);
  assert.equal(missing({ kind: 'train' }), 'Add the operator, or both From and To.');
  assert.equal(missing({ kind: 'stay', code: 'TR 885' }), 'Add a name.');
  assert.equal(missing({ kind: 'place', name: 'Gwangjang Market' }), null);
});
