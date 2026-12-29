import { useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';

import { ScreenMessage } from '@/components/templates/screen-message';
import { useTrip, type FullTrip, type TimelineItem, type TripExpense } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import type { UnreadKind } from '@/db/schema';
import { useT } from '@/lib/i18n';

type TripScreenProps = {
  /** It changes the plan, so it does not open while the plan is locked. */
  editsPlan?: boolean;
  /** Friends' changes of this kind are on this screen, so opening it is seeing them. */
  shows?: UnreadKind;
  children: (trip: FullTrip) => ReactNode;
};

/** A screen about the event in the address. Says why when it cannot be shown. */
export function TripScreen({ editsPlan, shows, children }: TripScreenProps) {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);
  useSeen(useUnread(id).filter((row) => row.kind === shows));

  if (!trip) return <ScreenMessage message={error?.message} />;
  if (editsPlan && trip.lockedAt) {
    return (
      <ScreenMessage message={t('The plan is locked. Only the person who created the event can unlock it.')} />
    );
  }
  return children(trip);
}

/** The same, for one stay, flight or place of the event. */
export function ItemScreen({
  editsPlan,
  children,
}: {
  editsPlan?: boolean;
  children: (trip: FullTrip, item: TimelineItem) => ReactNode;
}) {
  const t = useT();
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  useSeen(useUnread(id).filter((row) => row.id === itemId));
  return (
    <TripScreen editsPlan={editsPlan}>
      {(trip) => {
        const item = trip.items.find((other) => other.id === itemId);
        // Normal for a moment after deleting it, before the screen closes.
        if (!item) return <ScreenMessage message={t('This item is no longer in the event.')} />;
        return children(trip, item);
      }}
    </TripScreen>
  );
}

/** The same, for one expense of the event. */
export function ExpenseScreen({ children }: { children: (trip: FullTrip, expense: TripExpense) => ReactNode }) {
  const t = useT();
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  useSeen(useUnread(id).filter((row) => row.id === expenseId));
  return (
    <TripScreen>
      {(trip) => {
        const expense = trip.expenses.find((other) => other.id === expenseId);
        if (!expense) return <ScreenMessage message={t('This expense is no longer in the event.')} />;
        return children(trip, expense);
      }}
    </TripScreen>
  );
}
