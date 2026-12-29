import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { BalanceDial, type Mood } from '@/components/atoms/balance-dial';
import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import type { FullTrip } from '@/db/queries/trip';
import { useT } from '@/lib/i18n';
import { formatMoney, personBalances } from '@/lib/money';
import { cn } from '@/lib/utils';

const BOX: Record<Mood, string> = { owed: 'bg-settled-muted', owe: 'bg-owed-muted', square: 'bg-well' };

/**
 * Your side of the money in one row: a balance gauge, then what you are owed
 * or owe. Tapping it opens Settle up, to mark payments as paid.
 */
export function MyBalanceCard({ trip }: { trip: FullTrip }) {
  const t = useT();
  const self = trip.people.find((person) => person.isSelf);
  if (!self) return null;

  const balances = personBalances(
    trip.expenses,
    trip.people.map((person) => person.id),
    trip.baseCurrency,
    trip.settlements
  );
  const net = balances.find((balance) => balance.personId === self.id)?.netMinor ?? 0;
  const mood: Mood = net > 0 ? 'owed' : net < 0 ? 'owe' : 'square';
  const amount = formatMoney(Math.abs(net), trip.baseCurrency);
  const title = {
    owed: t("You're owed {amount}", { amount }),
    owe: t('You owe {amount}', { amount }),
    square: t("You're all square"),
  }[mood];
  // The amount is drawn bigger, wherever the language puts it.
  const [before, after] = title.split(amount);

  return (
    <Pressable
      onPress={() => router.push(`/trip/${trip.id}/settle`)}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={t('Opens Settle up')}
      className="bg-card flex-row items-center gap-4 rounded-xl p-3 pr-4 active:opacity-80"
    >
      <View className={cn('overflow-hidden rounded-xl', BOX[mood])}>
        <BalanceDial mood={mood} />
      </View>

      <View className="flex-1 gap-0.75">
        {mood === 'square' ? (
          <Text className="font-body-medium">{title}</Text>
        ) : (
          <Text className="font-body-medium">
            {before}
            <Text
              className={cn(
                'font-display-medium text-metric-sm',
                mood === 'owed' ? 'text-settled-strong' : 'text-owed-strong'
              )}
            >
              {amount}
            </Text>
            {after}
          </Text>
        )}
        <Text variant="caption">
          {mood === 'square' ? t('Nothing to pay or get back') : t('Tap to settle up')}
        </Text>
      </View>

      <Icon name="ant:right" size="sm" color="subtle" />
    </Pressable>
  );
}
