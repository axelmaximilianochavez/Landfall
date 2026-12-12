import { eq } from 'drizzle-orm';
import { useEffect } from 'react';

import { toISODate } from '@/lib/date';
import { getRate } from '@/lib/fx';
import { newId } from '@/lib/id';
import { RATE_PENDING, rateToMicros } from '@/lib/money';
import { splitEqually } from '@/lib/split';

import { db, type Tx } from '../client';
import { expenseShares, expenses } from '../schema';

export type NewExpenseInput = {
  tripId: string;
  description: string;
  category: string;
  /** Integer minor units, in `currency`. */
  amountMinor: number;
  currency: string;
  paidByPersonId: string;
  spentAt: Date;
  /** Who the expense covers. The split is resolved now and stored. */
  coveredPersonIds: string[];
  /** Frozen conversion into the trip's base currency. RATE_PENDING if offline. */
  rateToBaseMicros?: number;
  itemId?: string | null;
};

/**
 * Writes an expense and its resolved shares in one transaction.
 *
 * The shares are computed here, once, rather than derived at read time — an
 * equal split leaves a remainder and somebody has to carry it, so it must be
 * decided and stored or the balances shift between renders.
 */
export function createExpense({
  tripId,
  description,
  category,
  amountMinor,
  currency,
  paidByPersonId,
  spentAt,
  coveredPersonIds,
  rateToBaseMicros = 1_000_000,
  itemId = null,
}: NewExpenseInput): string {
  const expenseId = newId();

  db.transaction((tx) => {
    tx.insert(expenses)
      .values({
        id: expenseId,
        tripId,
        description,
        category,
        amountMinor,
        currency,
        rateToBaseMicros,
        paidByPersonId,
        splitMode: 'equal',
        spentAt,
        itemId,
      })
      .run();

    writeShares(tx, expenseId, amountMinor, coveredPersonIds);
  });

  return expenseId;
}

/** Splits the amount equally and writes one share row per person. */
function writeShares(tx: Tx, expenseId: string, amountMinor: number, personIds: string[]) {
  for (const share of splitEqually(amountMinor, personIds)) {
    tx.insert(expenseShares)
      .values({
        id: newId(),
        expenseId,
        personId: share.personId,
        shareAmountMinor: share.shareAmountMinor,
      })
      .run();
  }
}

export type ExpenseChanges = Omit<NewExpenseInput, 'tripId' | 'spentAt'> & { id: string };

/**
 * Saves edits to an expense. The old shares are removed and new ones written,
 * so a new amount or new people always get a fresh, exact split.
 */
export function updateExpense({
  id,
  description,
  category,
  amountMinor,
  currency,
  paidByPersonId,
  coveredPersonIds,
  rateToBaseMicros = 1_000_000,
  itemId = null,
}: ExpenseChanges): void {
  db.transaction((tx) => {
    tx.update(expenses)
      .set({ description, category, amountMinor, currency, rateToBaseMicros, paidByPersonId, itemId })
      .where(eq(expenses.id, id))
      .run();
    // Hard delete: (expense, person) is unique, so a soft-deleted row would
    // block adding the same person back.
    tx.delete(expenseShares).where(eq(expenseShares.expenseId, id)).run();
    writeShares(tx, id, amountMinor, coveredPersonIds);
  });
}

/** Soft-deletes an expense, so a future sync can propagate the removal. */
export function deleteExpense(expenseId: string): void {
  db.update(expenses).set({ deletedAt: new Date() }).where(eq(expenses.id, expenseId)).run();
}

/** Saves the rate for an expense that was logged without one. */
export function setExpenseRate(expenseId: string, rateToBaseMicros: number): void {
  db.update(expenses).set({ rateToBaseMicros }).where(eq(expenses.id, expenseId)).run();
}

type PendingCandidate = { id: string; currency: string; rateToBaseMicros: number; spentAt: Date };

/**
 * Fetches the rate for expenses saved offline, using the day they were spent.
 * Runs when the trip opens. Anything that still fails waits for the next time.
 */
export function useFillPendingRates(list: PendingCandidate[], baseCurrency: string): void {
  useEffect(() => {
    for (const expense of list) {
      if (expense.rateToBaseMicros !== RATE_PENDING || expense.currency === baseCurrency) continue;
      getRate(expense.currency, baseCurrency, toISODate(expense.spentAt)).then((rate) => {
        if (rate) setExpenseRate(expense.id, rateToMicros(rate));
      });
    }
  }, [list, baseCurrency]);
}
