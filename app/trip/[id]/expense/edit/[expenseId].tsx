import { useLocalSearchParams } from 'expo-router';

import { ExpenseForm } from '@/components/expense-form';
import { FormFallback } from '@/components/item-form-fallback';
import { useTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import { useT } from '@/lib/i18n';

export default function EditExpense() {
  const t = useT();
  const { id, expenseId } = useLocalSearchParams<{ id: string; expenseId: string }>();
  const { trip, error } = useTrip(id);
  useSeen(useUnread(id).filter((row) => row.id === expenseId));
  const expense = trip?.expenses.find((candidate) => candidate.id === expenseId);

  if (!trip) return <FormFallback error={error} />;
  // Deleting pops this screen, but the live query can render once more first.
  if (!expense) return <FormFallback message={t('This expense is no longer in the event.')} />;

  // Keyed so the form starts fresh if the route is reused for another expense.
  return <ExpenseForm key={expense.id} trip={trip} expense={expense} />;
}
