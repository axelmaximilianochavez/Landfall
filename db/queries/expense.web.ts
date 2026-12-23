import type { Share } from '@/lib/split';

import type { SplitMode } from '../schema';

export type NewExpenseInput = {
  tripId: string;
  description: string;
  category: string;
  amountMinor: number;
  currency: string;
  paidByPersonId: string;
  spentAt: Date;
  coveredPersonIds: string[];
  /** 'exact': the amounts in `exactShares` were typed in. Default 'equal'. */
  splitMode?: SplitMode;
  /** Each person's typed amount, for 'exact'. Must add up to amountMinor. */
  exactShares?: Share[];
  rateToBaseMicros?: number;
  itemId?: string | null;
  /** Saved photo, see db/schema/expenses.ts. */
  photoUri?: string | null;
  notes?: string | null;
};

const unavailable = () => {
  throw new Error('The database is unavailable on web. Run on iOS or Android.');
};

export function createExpense(_input: NewExpenseInput): string {
  return unavailable();
}

export type ExpenseChanges = Omit<NewExpenseInput, 'tripId'> & { id: string };

export function updateExpense(_changes: ExpenseChanges): void {
  unavailable();
}

export function removeExpensePhoto(_expenseId: string): void {
  unavailable();
}

export function deleteExpense(_expenseId: string): void {
  unavailable();
}

export function setExpenseRate(_expenseId: string, _rateToBaseMicros: number): void {
  unavailable();
}

/** No database on web, so nothing is ever pending. */
export function useFillPendingRates(
  _list: { id: string; currency: string; rateToBaseMicros: number; spentAt: Date }[],
  _baseCurrency: string
): void {}
