import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import { QueryObserver } from '@tanstack/react-query';

import { queryClient } from '../src/api/query-client';
import { createExpense } from '../src/db/queries/expense';
import { createTrip } from '../src/db/queries/trips';
import { ExpectedError, logError } from '../src/lib/error';
import { trySave } from '../src/lib/save';
import { setupDatabase } from './db';

const { raw } = await setupDatabase();
const count = (table: string) => raw.prepare(`SELECT count(*) AS n FROM ${table}`).get()?.n;
const log = mock.method(console, 'error', () => {});
beforeEach(() => log.mock.resetCalls());

test('a full phone gives "could not save", and nothing is half saved', () => {
  const tripId = createTrip({ title: 'Lisbon', companions: [] });
  const me = raw.prepare('SELECT id FROM people').get()?.id as string;
  const addDinner = () =>
    createExpense({
      tripId,
      description: 'Dinner '.repeat(2000),
      amountMinor: 9000,
      currency: 'JPY',
      spentAt: new Date(),
      paidByPersonId: me,
      coveredPersonIds: [me],
    });

  const { page_count: size } = raw.prepare('PRAGMA page_count').get() as { page_count: number };
  raw.exec(`PRAGMA max_page_count = ${size}`);
  assert.equal(trySave(addDinner), false);
  assert.deepEqual([count('expenses'), count('expense_shares')], [0, 0]);
  assert.match(String(log.mock.calls[0].arguments[1]), /full/);

  raw.exec('PRAGMA max_page_count = 1000000');
  assert.equal(trySave(addDinner), true);
  assert.deepEqual([count('expenses'), count('expense_shares')], [1, 1]);
});

test('the log gets each problem once, and nothing about having no internet', () => {
  const broken = new Error('Weather failed (500)');
  logError(broken, 'weather');
  logError(broken, 'weather card');
  logError(new ExpectedError('No answer'), 'weather');
  assert.equal(log.mock.callCount(), 1);
  assert.equal(log.mock.calls[0].arguments[0], '[weather]');
});

test('a failed query is logged with its name', async () => {
  const search = new QueryObserver(queryClient, {
    queryKey: ['places', 'lisbon'],
    queryFn: async () => {
      throw new Error('Autocomplete failed (403)');
    },
  });
  const close = search.subscribe(() => {});
  await new Promise((done) => setTimeout(done, 10));
  close();
  queryClient.clear();
  assert.deepEqual(log.mock.calls.map((call) => call.arguments[0]), ['[places]']);
});
