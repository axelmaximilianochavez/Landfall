import { useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/atoms/chip';
import { Text } from '@/components/atoms/text';
import { PartBoundary } from '@/components/molecules/part-boundary';
import { ExpenseRow } from '@/components/organisms/expense/expense-row';
import { DeleteExpenseDialog } from '@/components/organisms/trip/trip-confirm';
import { deleteExpense } from '@/db/queries/expense';
import type { TripExpense } from '@/db/queries/trip';
import type { Person } from '@/db/schema';
import { useAsking } from '@/hooks/use-asking';
import { toISODate } from '@/lib/date';
import { useT, type Label } from '@/lib/i18n';
import { asCategory, formatMoney, toBaseMinor, type ExpenseCategory } from '@/lib/money';
import { trySave } from '@/lib/save';
import { formatDayLabel } from '@/lib/timeline';

type Filter = 'all' | ExpenseCategory | 'mine';

const FILTERS: { key: Filter; label: Label }[] = [
  { key: 'all', label: 'All' },
  { key: 'transit', label: 'Transit' },
  { key: 'stay', label: 'Stay' },
  { key: 'food', label: 'Food' },
  { key: 'mine', label: 'You paid' },
];

/** The expenses of an event, newest day first, with filters on top. */
export function ExpenseList({
  expenses,
  newIds,
  people,
  baseCurrency,
  selfPersonId,
}: {
  expenses: TripExpense[];
  /** Expenses a friend added or changed that you have not opened yet. */
  newIds: Set<string>;
  people: Person[];
  baseCurrency: string;
  selfPersonId?: string | null;
}) {
  const t = useT();
  const [filter, setFilter] = useState<Filter>('all');
  const deleting = useAsking<TripExpense>();

  const visible = expenses.filter((expense) => {
    if (filter === 'all') return true;
    if (filter === 'mine') return expense.paidByPersonId === selfPersonId;
    return asCategory(expense.category) === filter;
  });

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {FILTERS.map(({ key, label }) => (
          <Chip key={key} label={t(label)} selected={key === filter} onPress={() => setFilter(key)} />
        ))}
      </View>

      {byDay(visible).map(([day, spent]) => (
        <View key={day} className="gap-2">
          <View className="flex-row items-baseline justify-between px-0.5">
            <Text variant="monoSm" className="text-muted-foreground">
              {formatDayLabel(t, day)}
            </Text>
            <Text variant="monoSm" className="text-subtle">
              {formatMoney(
                spent.reduce((sum, expense) => sum + toBaseMinor(expense.amountMinor, expense, baseCurrency), 0),
                baseCurrency
              )}
            </Text>
          </View>
          {spent.map((expense) => (
            <PartBoundary key={expense.id} name="expense row">
              <ExpenseRow
                expense={expense}
                isNew={newIds.has(expense.id)}
                payer={people.find((person) => person.id === expense.paidByPersonId)}
                baseCurrency={baseCurrency}
                selfPersonId={selfPersonId}
                onDelete={() => deleting.ask(expense)}
              />
            </PartBoundary>
          ))}
        </View>
      ))}

      {visible.length ? (
        <Text variant="caption" className="text-center">
          {t('Tap an expense to see it. Swipe right to edit, left to delete.')}
        </Text>
      ) : (
        <Text variant="bodySm" className="text-subtle py-4 text-center">
          {t('Nothing matches that filter.')}
        </Text>
      )}

      <DeleteExpenseDialog
        visible={deleting.open}
        name={deleting.about?.description ?? ''}
        people={people}
        onCancel={deleting.close}
        onConfirm={() => {
          const { about } = deleting;
          if (about) trySave(() => deleteExpense(about.id));
          deleting.close();
        }}
      />
    </View>
  );
}

/** Newest first, grouped by the day they were spent. */
function byDay(expenses: TripExpense[]): [day: string, expenses: TripExpense[]][] {
  const days = new Map<string, TripExpense[]>();
  for (const expense of [...expenses].sort((a, b) => b.spentAt.getTime() - a.spentAt.getTime())) {
    const day = toISODate(expense.spentAt);
    days.set(day, [...(days.get(day) ?? []), expense]);
  }
  return [...days];
}
