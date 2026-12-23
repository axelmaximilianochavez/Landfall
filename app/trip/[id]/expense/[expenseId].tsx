import { useLocalSearchParams } from 'expo-router';

import { ExpenseDetail } from '@/components/expense-detail';
import { FormFallback } from '@/components/item-form-fallback';
import { useTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';

export default function ExpenseDetailScreen() {
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const { trip, error } = useTrip(id);
  useSeen(useUnread(id).filter((row) => row.id === expenseId));
  const expense = trip?.expenses.find((candidate) => candidate.id === expenseId);

  if (!trip) return <FormFallback error={error} />;
  if (!expense) return <FormFallback message="This expense is no longer on the trip." />;
  return <ExpenseDetail trip={trip} expense={expense} />;
}
