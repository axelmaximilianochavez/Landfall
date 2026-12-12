export type NewExpenseInput = {
  tripId: string;
  description: string;
  category: string;
  amountMinor: number;
  currency: string;
  paidByPersonId: string;
  spentAt: Date;
  coveredPersonIds: string[];
  rateToBaseMicros?: number;
  itemId?: string | null;
};

const unavailable = () => {
  throw new Error('The database is unavailable on web. Run on iOS or Android.');
};

export function createExpense(_input: NewExpenseInput): string {
  return unavailable();
}

export type ExpenseChanges = Omit<NewExpenseInput, 'tripId' | 'spentAt'> & { id: string };

export function updateExpense(_changes: ExpenseChanges): void {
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
