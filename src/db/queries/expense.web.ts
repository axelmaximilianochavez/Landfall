import { unavailable } from '../unavailable';

export type { ExpenseChanges, NewExpenseInput } from './expense';

type Native = typeof import('./expense');

export const createExpense: Native['createExpense'] = unavailable;
export const updateExpense: Native['updateExpense'] = unavailable;
export const deleteExpense: Native['deleteExpense'] = unavailable;
export const removeExpensePhoto: Native['removeExpensePhoto'] = unavailable;
export const setExpenseRate: Native['setExpenseRate'] = unavailable;

/** No database on web, so nothing is ever pending. */
export const useFillPendingRates: Native['useFillPendingRates'] = () => {};
