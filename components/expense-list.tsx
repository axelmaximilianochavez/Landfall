import { AntDesign, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import ReanimatedSwipeable, {
  SwipeDirection,
  type SwipeableMethods,
} from 'react-native-gesture-handler/ReanimatedSwipeable';

import { DeleteExpenseDialog } from '@/components/trip-confirm';
import { NewDot } from '@/components/ui/new-mark';
import { Text } from '@/components/ui/text';
import { deleteExpense } from '@/db/queries/expense';
import type { TripExpense } from '@/db/queries/trip';
import type { Person } from '@/db/schema';
import { toISODate } from '@/lib/date';
import { plural, useT } from '@/lib/i18n';
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  asCategory,
  formatMoney,
  isRatePending,
  sharesInBase,
  toBaseMinor,
  type ExpenseCategory,
} from '@/lib/money';
import { displayNameOf } from '@/lib/person';
import { useColors } from '@/lib/theme';
import { formatDayLabel } from '@/lib/timeline';
import { cn } from '@/lib/utils';

const ICON: Record<ExpenseCategory, React.ComponentProps<typeof AntDesign>['name']> = {
  food: 'rest',
  transit: 'right',
  stay: 'home',
  other: 'tag',
};

/** Category tints, at the low opacity the design uses for the icon tiles. */
const TILE: Record<ExpenseCategory, string> = {
  food: 'bg-place-muted',
  transit: 'bg-transit-muted',
  stay: 'bg-stay-muted',
  other: 'bg-well',
};

type Filter = 'all' | ExpenseCategory | 'mine';

/** Width of the panel behind a card. Swiping past half of it runs the action. */
const ACTION_WIDTH = 96;

function ActionPanel({ kind }: { kind: 'edit' | 'delete' }) {
  const t = useT();
  const colors = useColors();
  const edit = kind === 'edit';
  return (
    <View
      style={{ width: ACTION_WIDTH }}
      className={cn('items-center justify-center gap-1', edit ? 'bg-ink' : 'bg-owed-muted')}
    >
      <AntDesign name={edit ? 'edit' : 'delete'} size={18} color={edit ? colors.inkForeground : colors.owedStrong} />
      <Text
        className={cn(
          'font-body-semibold text-[12.5px]',
          edit ? 'text-ink-foreground' : 'text-owed-strong'
        )}
      >
        {edit ? t('Edit') : t('Delete')}
      </Text>
    </View>
  );
}

/**
 * An expense card. Tap to open it; swipe right to edit, left to delete. The panel
 * shows behind the card, inside the same rounded box. A long press also edits,
 * like the timeline cards.
 */
function SwipeRow({
  children,
  onOpen,
  onEdit,
  onDelete,
}: {
  children: React.ReactNode;
  onOpen: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useT();
  const swipeable = useRef<SwipeableMethods>(null);
  // One action per swipe: a second event in quick succession is ignored.
  const lastRun = useRef(0);

  const run = (action: () => void) => {
    const now = Date.now();
    if (now - lastRun.current < 800) return;
    lastRun.current = now;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    swipeable.current?.close();
    action();
  };

  return (
    <ReanimatedSwipeable
      ref={swipeable}
      containerStyle={{ borderRadius: 16, overflow: 'hidden' }}
      overshootLeft={false}
      overshootRight={false}
      renderLeftActions={() => <ActionPanel kind="edit" />}
      renderRightActions={() => <ActionPanel kind="delete" />}
      // On release past half the panel, not when the slide ends: closing the
      // row here cancels the slide, so it never reports "open" a second time.
      onSwipeableWillOpen={(direction) =>
        run(direction === SwipeDirection.RIGHT ? onEdit : onDelete)
      }
    >
      <Pressable
        onPress={onOpen}
        onLongPress={() => run(onEdit)}
        delayLongPress={500}
        accessibilityHint={t('Swipe right to edit, left to delete')}
        accessibilityActions={[
          { name: 'edit', label: t('Edit') },
          { name: 'delete', label: t('Delete') },
        ]}
        onAccessibilityAction={(event) =>
          event.nativeEvent.actionName === 'edit' ? onEdit() : onDelete()
        }
      >
        {children}
      </Pressable>
    </ReanimatedSwipeable>
  );
}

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
  const colors = useColors();
  const [filter, setFilter] = useState<Filter>('all');
  const [pendingDelete, setPendingDelete] = useState<TripExpense | null>(null);

  const nameOf = (personId: string) => {
    const person = people.find((p) => p.id === personId);
    if (!person) return t('Someone');
    return person.isSelf ? t('You') : displayNameOf(person);
  };

  const visible = expenses.filter((expense) => {
    if (filter === 'all') return true;
    if (filter === 'mine') return expense.paidByPersonId === selfPersonId;
    return asCategory(expense.category) === filter;
  });

  // Newest first, grouped by the day they were spent.
  const byDay = new Map<string, TripExpense[]>();
  for (const expense of [...visible].sort((a, b) => b.spentAt.getTime() - a.spentAt.getTime())) {
    const key = toISODate(expense.spentAt);
    const bucket = byDay.get(key);
    if (bucket) bucket.push(expense);
    else byDay.set(key, [expense]);
  }

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('All') },
    { key: 'transit', label: t('Transit') },
    { key: 'stay', label: t('Stay') },
    { key: 'food', label: t('Food') },
    { key: 'mine', label: t('You paid') },
  ];

  return (
    <View className="gap-3">
      <View className="flex-row flex-wrap gap-2">
        {filters.map((option) => {
          const on = option.key === filter;
          return (
            <Pressable
              key={option.key}
              onPress={() => setFilter(option.key)}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              className={cn('rounded-full px-[15px] py-[9px]', on ? 'bg-primary' : 'bg-well')}
            >
              <Text
                className={cn(
                  'font-body-medium text-[13.5px]',
                  on ? 'text-primary-foreground' : 'text-muted-foreground'
                )}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {visible.length === 0 ? (
        <Text variant="bodySm" className="text-subtle py-4 text-center">
          {t('Nothing matches that filter.')}
        </Text>
      ) : null}

      {[...byDay.entries()].map(([day, dayExpenses]) => {
        const dayTotal = dayExpenses.reduce(
          (sum, e) => sum + toBaseMinor(e.amountMinor, e, baseCurrency),
          0
        );
        return (
          <View key={day} className="gap-2">
            <View className="flex-row items-baseline justify-between px-[2px]">
              <Text variant="mono" className="text-muted-foreground text-[11px]">
                {formatDayLabel(t, day)}
              </Text>
              <Text variant="mono" className="text-subtle text-[11px]">
                {formatMoney(dayTotal, baseCurrency)}
              </Text>
            </View>

            {dayExpenses.map((expense) => {
              const category = asCategory(expense.category);
              const pending = isRatePending(expense);
              const mine = sharesInBase(expense, baseCurrency).find((s) => s.personId === selfPersonId);
              const iPaid = expense.paidByPersonId === selfPersonId;
              const myShare = mine?.minor ?? 0;
              const inBase = toBaseMinor(expense.amountMinor, expense, baseCurrency);
              const owedToMe = iPaid ? inBase - myShare : 0;

              return (
                <SwipeRow
                  key={expense.id}
                  onOpen={() => router.navigate(`/trip/${expense.tripId}/expense/${expense.id}`)}
                  // navigate, not push: the same edit page never opens twice.
                  onEdit={() => router.navigate(`/trip/${expense.tripId}/expense/edit/${expense.id}`)}
                  onDelete={() => setPendingDelete(expense)}
                >
                  <View className="bg-card flex-row items-center gap-3 rounded-lg p-[13px]">
                    <View
                      className={cn('h-[38px] w-[38px] items-center justify-center rounded-[12px]', TILE[category])}
                    >
                      <AntDesign name={ICON[category]} size={16} color={CATEGORY_COLOR[category]} />
                      {newIds.has(expense.id) ? <NewDot className="absolute -right-[3px] -top-[3px]" /> : null}
                    </View>

                    <View className="flex-1 gap-[2px]">
                      <View className="flex-row items-center gap-[6px]">
                        <Text
                          variant="body"
                          className="font-body-medium shrink text-[14.5px]"
                          numberOfLines={1}
                        >
                          {expense.description}
                        </Text>
                        {expense.photoUri || expense.storagePath ? (
                          <MaterialCommunityIcons name="image-outline" size={14} color={colors.subtle} />
                        ) : null}
                        {expense.notes ? (
                          <MaterialCommunityIcons name="note-text-outline" size={14} color={colors.subtle} />
                        ) : null}
                      </View>
                      <Text variant="caption" numberOfLines={1}>
                        {iPaid ? t('You paid') : t('{name} paid', { name: nameOf(expense.paidByPersonId) })} ·{' '}
                        {plural(t, expense.shares.length, 'splits 1 way', 'splits {n} ways')}
                        {expense.currency !== baseCurrency && !pending
                          ? ` · ${formatMoney(expense.amountMinor, expense.currency)}`
                          : ''}
                      </Text>
                    </View>

                    <View className="items-end gap-[2px]">
                      <Text variant="metricSm" className="text-[16px]">
                        {pending
                          ? formatMoney(expense.amountMinor, expense.currency)
                          : formatMoney(inBase, baseCurrency)}
                      </Text>
                      {pending ? (
                        <Text variant="caption">{t('rate pending')}</Text>
                      ) : iPaid && owedToMe > 0 ? (
                        <Text variant="caption" className="text-settled-strong">
                          {t("you're owed {amount}", { amount: formatMoney(owedToMe, baseCurrency) })}
                        </Text>
                      ) : !iPaid && myShare > 0 ? (
                        <Text variant="caption" className="text-owed-strong">
                          {t('you owe {amount}', { amount: formatMoney(myShare, baseCurrency) })}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </SwipeRow>
              );
            })}
          </View>
        );
      })}

      {visible.length > 0 ? (
        <Text variant="caption" className="text-center">
          {t('Tap an expense to see it. Swipe right to edit, left to delete.')}
        </Text>
      ) : null}

      <DeleteExpenseDialog
        visible={!!pendingDelete}
        name={pendingDelete?.description ?? 'this expense'}
        people={people}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteExpense(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </View>
  );
}

export { CATEGORY_LABEL };
