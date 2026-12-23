import { useLocalSearchParams } from 'expo-router';

import { ExpenseDetail } from '@/components/expense-detail';
import { FormFallback } from '@/components/item-form-fallback';
import { useTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import { useT } from '@/lib/i18n';

export default function ExpenseDetailScreen() {
  const t = useT();
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const { trip, error } = useTrip(id);
  useSeen(useUnread(id).filter((row) => row.id === expenseId));
  const expense = trip?.expenses.find((candidate) => candidate.id === expenseId);

  if (!trip) return <FormFallback error={error} />;
  if (!expense) return <FormFallback message={t('This expense is no longer in the event.')} />;
  return <ExpenseDetail trip={trip} expense={expense} />;
}
