import type { FullTrip, TripExpense } from '@/db/queries/trip';
import type { ItemKind } from '@/db/schema';

import { fromISODate, toISODate } from './date';
import type { T } from './i18n';
import { asCategory, formatMoney, minorToInput, parseAmountToMinor, sanitizeAmountInput, type ExpenseCategory } from './money';
import { splitEqually, type Share } from './split';

/** 'equal' shares the total evenly. 'exact' uses an amount typed for each person. */
export type SplitMode = 'equal' | 'exact';

/** What the add and edit form of an expense holds. */
export type ExpenseFormState = {
  amountText: string;
  currency: string;
  description: string;
  category: ExpenseCategory;
  /** The day it was spent, 'YYYY-MM-DD'. Foreign money uses the rate of that day. */
  day: string;
  /** null: you. */
  paidBy: string | null;
  /** Who it is for. null: everyone. */
  covers: string[] | null;
  splitMode: SplitMode;
  /** The typed amounts, by person. */
  exactText: Record<string, string>;
  /** The booking it paid for. */
  itemId: string | null;
  notes: string;
  /** A photo added here, or null for removed. undefined: still the saved one. */
  newPhoto: string | null | undefined;
};

/** Longest amount a field accepts. Separators do not count. */
const MAX_DIGITS = 7;

/** Linking a booking picks the obvious category. You can still change it. */
export const CATEGORY_FOR_KIND: Record<ItemKind, ExpenseCategory> = {
  flight: 'transit',
  transport: 'transit',
  lodging: 'stay',
  activity: 'other',
};

/** The currencies of this event: used ones first, newest on top, then its own. */
export const recentCurrencies = (trip: FullTrip): string[] => [
  ...new Set([...trip.expenses.map((expense) => expense.currency).reverse(), trip.baseCurrency]),
];

/** The shares as text to type over. */
export const sharesAsText = (shares: Share[], currency: string): Record<string, string> =>
  Object.fromEntries(shares.map((share) => [share.personId, minorToInput(share.shareAmountMinor, currency)]));

/** Digits only, with one separator. null when it is too long: then the key press is dropped. */
export const cleanAmount = (text: string, currency: string): string | null =>
  sanitizeAmountInput(text, currency, MAX_DIGITS);

export function expenseFormState(trip: FullTrip, expense?: TripExpense): ExpenseFormState {
  // The last currency used is the first choice, so in Europe you pick EUR once and it stays.
  const currency = expense?.currency ?? recentCurrencies(trip)[0];
  return {
    amountText: expense ? minorToInput(expense.amountMinor, currency) : '',
    currency,
    description: expense?.description ?? '',
    category: expense ? asCategory(expense.category) : 'food',
    day: toISODate(expense?.spentAt ?? new Date()),
    paidBy: expense?.paidByPersonId ?? null,
    covers: expense ? expense.shares.map((share) => share.personId) : null,
    splitMode: expense?.splitMode === 'exact' ? 'exact' : 'equal',
    exactText: expense ? sharesAsText(expense.shares, currency) : {},
    itemId: expense?.itemId ?? null,
    notes: expense?.notes ?? '',
    newPhoto: undefined,
  };
}

/** The form in another currency. '5.50' is fine in EUR but not in JPY, so the amounts are cleaned. */
export function inCurrency(state: ExpenseFormState, currency: string): ExpenseFormState {
  const clean = (text: string) => cleanAmount(text, currency) ?? '';
  return {
    ...state,
    currency,
    amountText: clean(state.amountText),
    exactText: Object.fromEntries(Object.entries(state.exactText).map(([id, text]) => [id, clean(text)])),
  };
}

export type Split = {
  /** Who it is for, in the order of the event. An equal split then gives any extra yen to the same people. */
  coveredIds: string[];
  equalShares: Share[];
  exactShares: Share[];
  /** Still to share out with typed amounts. Below zero: more than the total. */
  leftMinor: number;
};

/** Who pays how much, from what the form holds. */
export function splitOf(state: ExpenseFormState, personIds: string[], amountMinor: number | null): Split {
  const covers = state.covers;
  const coveredIds = covers ? personIds.filter((id) => covers.includes(id)) : personIds;
  const exactShares = coveredIds
    .map((personId) => ({
      personId,
      shareAmountMinor: parseAmountToMinor(state.exactText[personId] ?? '', state.currency) ?? 0,
    }))
    .filter((share) => share.shareAmountMinor > 0);
  const leftMinor = (amountMinor ?? 0) - exactShares.reduce((sum, share) => sum + share.shareAmountMinor, 0);

  return {
    coveredIds,
    equalShares: amountMinor ? splitEqually(amountMinor, coveredIds) : [],
    exactShares,
    leftMinor,
  };
}

/** Typed amounts that do not add up: how much is left, or too much. */
export function leftToSplit(t: T, leftMinor: number, currency: string): string {
  const amount = formatMoney(Math.abs(leftMinor), currency);
  return leftMinor > 0 ? t('{amount} left to split.', { amount }) : t('{amount} more than the total.', { amount });
}

/** What stops an expense from being saved, first field first. null: nothing. */
export function missingInExpense(
  t: T,
  state: ExpenseFormState,
  { amountMinor, split, payerId, nameTaken }: {
    amountMinor: number | null;
    split: Split;
    payerId: string | undefined;
    nameTaken: boolean;
  }
): string | null {
  if (!amountMinor) return t('Add an amount.');
  if (!state.description.trim()) return t('Say what it was for.');
  if (nameTaken) return t('This name is already used. Pick another one.');
  if (!payerId) return t('Pick who paid.');
  if (!split.coveredIds.length) return t('Pick who it is for.');
  if (state.splitMode === 'exact' && split.leftMinor !== 0) return leftToSplit(t, split.leftMinor, state.currency);
  return null;
}

/** `day` at the clock time of `time`, so the order within a day does not change. */
export function onDay(day: string, time: Date): Date {
  const date = fromISODate(day);
  date.setHours(time.getHours(), time.getMinutes(), time.getSeconds(), time.getMilliseconds());
  return date;
}

/** Bookings an expense can be for. One already paid for drops off, so the same flight is not added twice. */
export function linkableItems(trip: FullTrip, expense?: TripExpense) {
  const paidFor = new Set(trip.expenses.filter((other) => other.id !== expense?.id).map((other) => other.itemId));
  return trip.items.filter((item) => !paidFor.has(item.id));
}
