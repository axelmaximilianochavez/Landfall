import { router } from 'expo-router';
import { View } from 'react-native';

import { Icon } from '@/components/atoms/icon';
import { NewDot } from '@/components/atoms/new-mark';
import { Text } from '@/components/atoms/text';
import { SwipeRow } from '@/components/molecules/swipe-row';
import type { TripExpense } from '@/db/queries/trip';
import type { Person } from '@/db/schema';
import { plural, useT } from '@/lib/i18n';
import { asCategory, formatMoney, isRatePending, sharesInBase, toBaseMinor } from '@/lib/money';
import { nameOrYou } from '@/lib/person';
import { cn } from '@/lib/utils';
import { CATEGORY_LOOK } from '@/theme/looks';

/** One expense in the list. Tap to open it, swipe right to edit, left to delete. */
export function ExpenseRow({
  expense,
  isNew,
  payer,
  baseCurrency,
  selfPersonId,
  onDelete,
}: {
  expense: TripExpense;
  isNew: boolean;
  payer: Person | undefined;
  baseCurrency: string;
  selfPersonId?: string | null;
  onDelete: () => void;
}) {
  const t = useT();
  const { icon, tile, color } = CATEGORY_LOOK[asCategory(expense.category)];
  const pending = isRatePending(expense);
  const iPaid = expense.paidByPersonId === selfPersonId;
  const page = `/trip/${expense.tripId}/expense` as const;

  return (
    <SwipeRow
      // navigate, not push: the same page never opens twice.
      onOpen={() => router.navigate(`${page}/${expense.id}`)}
      onEdit={() => router.navigate(`${page}/edit/${expense.id}`)}
      onDelete={onDelete}
    >
      <View className="bg-card flex-row items-center gap-3 rounded-lg p-3.25">
        <View className={cn('h-9.5 w-9.5 items-center justify-center rounded', tile)}>
          <Icon name={`ant:${icon}`} size="md" color={color} />
          {isNew ? <NewDot className="absolute -right-0.75 -top-0.75" /> : null}
        </View>

        <View className="flex-1 gap-0.5">
          <View className="flex-row items-center gap-1.5">
            <Text variant="body" className="font-body-medium shrink" numberOfLines={1}>
              {expense.description}
            </Text>
            {expense.photoUri || expense.storagePath ? <Icon name="image-outline" size="sm" color="subtle" /> : null}
            {expense.notes ? <Icon name="note-text-outline" size="sm" color="subtle" /> : null}
          </View>
          <Text variant="caption" numberOfLines={1}>
            {iPaid ? t('You paid') : t('{name} paid', { name: nameOrYou(t, payer) })} ·{' '}
            {plural(t, expense.shares.length, 'splits 1 way', 'splits {n} ways')}
            {expense.currency !== baseCurrency && !pending
              ? ` · ${formatMoney(expense.amountMinor, expense.currency)}`
              : ''}
          </Text>
        </View>

        <View className="items-end gap-0.5">
          <Text variant="amount">
            {pending
              ? formatMoney(expense.amountMinor, expense.currency)
              : formatMoney(toBaseMinor(expense.amountMinor, expense, baseCurrency), baseCurrency)}
          </Text>
          {pending ? (
            <Text variant="caption">{t('rate pending')}</Text>
          ) : (
            <YourPart expense={expense} iPaid={iPaid} baseCurrency={baseCurrency} selfPersonId={selfPersonId} />
          )}
        </View>
      </View>
    </SwipeRow>
  );
}

/** What this expense means for you: you're owed the rest, or you owe your share. */
function YourPart({
  expense,
  iPaid,
  baseCurrency,
  selfPersonId,
}: {
  expense: TripExpense;
  iPaid: boolean;
  baseCurrency: string;
  selfPersonId?: string | null;
}) {
  const t = useT();
  const myShare = sharesInBase(expense, baseCurrency).find((share) => share.personId === selfPersonId)?.minor ?? 0;
  const owedToMe = toBaseMinor(expense.amountMinor, expense, baseCurrency) - myShare;
  if (iPaid && owedToMe > 0) {
    return (
      <Text variant="caption" className="text-settled-strong">
        {t("you're owed {amount}", { amount: formatMoney(owedToMe, baseCurrency) })}
      </Text>
    );
  }
  if (!iPaid && myShare > 0) {
    return <Text variant="error">{t('you owe {amount}', { amount: formatMoney(myShare, baseCurrency) })}</Text>;
  }
  return null;
}
