import { useState } from 'react';

import { useExchangeRate } from '@/api/exchange-rate/exchange-rate';
import { createExpense, updateExpense } from '@/db/queries/expense';
import type { FullTrip, TimelineItem, TripExpense } from '@/db/queries/trip';
import { toISODate } from '@/lib/date';
import {
  CATEGORY_FOR_KIND,
  cleanAmount,
  expenseFormState,
  inCurrency,
  missingInExpense,
  onDay,
  sharesAsText,
  splitOf,
  type ExpenseFormState,
  type SplitMode,
} from '@/lib/expense-form';
import { sameNameExpense } from '@/lib/expense-name';
import { useT } from '@/lib/i18n';
import { isRatePending, parseAmountToMinor, RATE_PENDING, rateToMicros, toBaseMinor } from '@/lib/money';
import { dropPhoto, keepPhoto } from '@/lib/photo-capture';
import { trySave } from '@/lib/save';

/** Everything the expense form knows and can do. The form itself only draws it. */
export function useExpenseForm(trip: FullTrip, expense?: TripExpense) {
  const t = useT();
  const [state, setState] = useState(() => expenseFormState(trip, expense));
  const [saving, setSaving] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const patch = (changes: Partial<ExpenseFormState>) => setState((now) => ({ ...now, ...changes }));

  const { currency, day, newPhoto } = state;
  const base = trip.baseCurrency;
  const foreign = currency !== base;

  // Editing without changing the currency or the day keeps the rate already saved.
  const keptRate =
    expense && currency === expense.currency && day === toISODate(expense.spentAt) && !isRatePending(expense)
      ? expense.rateToBaseMicros
      : null;
  const rate = useExchangeRate(currency, base, day, foreign && keptRate === null);
  // No rate yet (offline): save anyway, the event screen fills it in later.
  const rateToBaseMicros = foreign ? (keptRate ?? (rate ? rateToMicros(rate) : RATE_PENDING)) : 1_000_000;

  const amountMinor = parseAmountToMinor(state.amountText, currency);
  const split = splitOf(
    state,
    trip.people.map((person) => person.id),
    amountMinor
  );
  const payer = state.paidBy
    ? trip.people.find((person) => person.id === state.paidBy)
    : (trip.people.find((person) => person.isSelf) ?? trip.people[0]);
  const payerId = state.paidBy ?? payer?.id;

  // Two expenses with one name are easy to mix up, or the same thing added twice.
  const twin = sameNameExpense(trip.expenses, state.description, expense);
  const missing = missingInExpense(t, state, { amountMinor, split, payerId, nameTaken: !!twin });

  // What the form holds now, to notice when an edit changed nothing.
  const draft = JSON.stringify([
    state.description.trim(),
    state.category,
    amountMinor,
    currency,
    payerId,
    state.splitMode,
    state.splitMode === 'exact' ? split.exactShares : split.coveredIds,
    state.itemId,
    day,
    state.notes.trim(),
    // In an object, so a removed photo (null) differs from an unchanged one (undefined).
    { newPhoto },
  ]);
  const [firstDraft] = useState(draft);

  const changeAmount = (text: string) => {
    const amountText = cleanAmount(text, currency);
    if (amountText !== null) patch({ amountText });
  };

  const changeExact = (personId: string, text: string) => {
    const typed = cleanAmount(text, currency);
    if (typed !== null) patch({ exactText: { ...state.exactText, [personId]: typed } });
  };

  // Typed amounts start from the equal split, so they already add up.
  const changeSplitMode = (splitMode: SplitMode) =>
    patch({ splitMode, ...(splitMode === 'exact' && { exactText: sharesAsText(split.equalShares, currency) }) });

  const toggleCover = (personId: string) => {
    const covers = state.covers ?? split.coveredIds;
    patch({ covers: covers.includes(personId) ? covers.filter((id) => id !== personId) : [...covers, personId] });
  };

  /** Links a booking, or lets go of the one that is linked. */
  const linkTo = (item: TimelineItem) => {
    if (item.id === state.itemId) return patch({ itemId: null });
    const linked = trip.items.find((other) => other.id === state.itemId);
    const typed = state.description.trim();
    patch({
      itemId: item.id,
      category: CATEGORY_FOR_KIND[item.kind],
      // Never wipes something you typed.
      ...((!typed || typed === linked?.title) && { description: item.title }),
    });
  };

  const changePhoto = (uri: string | null) => {
    patch({ newPhoto: uri });
    setPhotoFailed(false);
  };

  /** true once it is saved. */
  const save = async (): Promise<boolean> => {
    if (missing || saving || !amountMinor || !payerId) return false;
    setSaving(true);
    let photoUri: string | null | undefined;
    try {
      photoUri = newPhoto ? await keepPhoto(newPhoto) : newPhoto;
    } catch {
      setSaving(false);
      setPhotoFailed(true);
      return false;
    }
    const fields = {
      description: state.description.trim(),
      category: state.category,
      amountMinor,
      currency,
      rateToBaseMicros,
      paidByPersonId: payerId,
      coveredPersonIds: split.coveredIds,
      splitMode: state.splitMode,
      exactShares: split.exactShares,
      itemId: state.itemId,
      spentAt: onDay(day, expense?.spentAt ?? new Date()),
      photoUri,
      notes: state.notes.trim() || null,
    };
    const saved = trySave(() => {
      if (expense) updateExpense({ id: expense.id, ...fields });
      else createExpense({ tripId: trip.id, ...fields });
    });
    if (!saved) {
      setSaving(false);
      // The next try makes its own copy.
      dropPhoto(photoUri);
      return false;
    }
    // The old photo was replaced or removed: delete it if it was the app's own copy.
    if (newPhoto !== undefined) dropPhoto(expense?.photoUri);
    return true;
  };

  return {
    state,
    patch,
    split,
    payer,
    twin,
    amountMinor,
    /** The amount in the currency of the event. null: it is already in it, or not known yet. */
    inBaseMinor:
      foreign && amountMinor && rateToBaseMicros !== RATE_PENDING
        ? toBaseMinor(amountMinor, { currency, rateToBaseMicros }, base)
        : null,
    rateLoading: foreign && !!amountMinor && keptRate === null && rate === undefined,
    /** Nobody could tell the rate: it is added later. */
    rateMissing: foreign && !!amountMinor && keptRate === null && rate === null,
    /** What to fill in first. null: it can be saved. */
    missing,
    changed: draft !== firstDraft,
    saving,
    photoFailed,
    changeAmount,
    changeCurrency: (next: string) => setState((now) => inCurrency(now, next)),
    changeExact,
    changeSplitMode,
    toggleCover,
    linkTo,
    changePhoto,
    save,
  };
}

export type ExpenseFormModel = ReturnType<typeof useExpenseForm>;
