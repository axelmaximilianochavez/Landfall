import { eq } from 'drizzle-orm';
import { useEffect } from 'react';

import { toISODate } from '@/lib/date';
import { getRate } from '@/lib/fx';
import { newId } from '@/lib/id';
import { RATE_PENDING, rateToMicros } from '@/lib/money';
import { splitEqually, type Share } from '@/lib/split';

import { db, type Tx } from '../client';
import { expenseShares, expenses, type SplitMode } from '../schema';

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
  /** 'exact': the amounts in `exactShares` were typed in. Default 'equal'. */
  splitMode?: SplitMode;
  /** Each person's typed amount, for 'exact'. Must add up to amountMinor. */
  exactShares?: Share[];
  /** Frozen conversion into the trip's base currency. RATE_PENDING if offline. */
  rateToBaseMicros?: number;
  itemId?: string | null;
  /** Saved photo, see db/schema/expenses.ts. */
  photoUri?: string | null;
  notes?: string | null;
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
  splitMode = 'equal',
  exactShares = [],
  rateToBaseMicros = 1_000_000,
  itemId = null,
  photoUri = null,
  notes = null,
}: NewExpenseInput): string {
  const expenseId = newId();
  const shares = resolveShares(amountMinor, coveredPersonIds, splitMode, exactShares);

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
        splitMode,
        spentAt,
        itemId,
        photoUri,
        notes,
      })
      .run();

    writeShares(tx, expenseId, shares);
  });

  return expenseId;
}

/**
 * The shares to store: an equal split of the amount, or the typed amounts.
 * Typed amounts that do not add up would break the balances, so they throw.
 */
function resolveShares(
  amountMinor: number,
  personIds: string[],
  splitMode: SplitMode,
  exactShares: Share[]
): Share[] {
  if (splitMode !== 'exact') return splitEqually(amountMinor, personIds);
  const total = exactShares.reduce((sum, share) => sum + share.shareAmountMinor, 0);
  if (total !== amountMinor) throw new Error('The amounts do not add up to the total.');
  return exactShares;
}

/** Writes one share row per person. */
function writeShares(tx: Tx, expenseId: string, shares: Share[]) {
  for (const share of shares) {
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

export type ExpenseChanges = Omit<NewExpenseInput, 'tripId'> & { id: string };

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
  spentAt,
  coveredPersonIds,
  splitMode = 'equal',
  exactShares = [],
  rateToBaseMicros = 1_000_000,
  itemId = null,
  photoUri = null,
  notes = null,
}: ExpenseChanges): void {
  const shares = resolveShares(amountMinor, coveredPersonIds, splitMode, exactShares);
  db.transaction((tx) => {
    tx.update(expenses)
      .set({
        description,
        category,
        amountMinor,
        currency,
        rateToBaseMicros,
        paidByPersonId,
        splitMode,
        spentAt,
        itemId,
        photoUri,
        notes,
      })
      .where(eq(expenses.id, id))
      .run();
    // Hard delete: (expense, person) is unique, so a soft-deleted row would
    // block adding the same person back.
    tx.delete(expenseShares).where(eq(expenseShares.expenseId, id)).run();
    writeShares(tx, id, shares);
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
