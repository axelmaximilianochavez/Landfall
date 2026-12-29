import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { Divided } from '@/components/molecules/list-card';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import type { FullTrip } from '@/db/queries/trip';
import { useT, type T } from '@/lib/i18n';
import { formatMoney, personBalances, type PersonBalance } from '@/lib/money';
import { nameOrYou } from '@/lib/person';
import { cn } from '@/lib/utils';

/**
 * Who is up and who is down. Positive means the event owes them.
 *
 * The nets always sum to zero — that is the invariant worth remembering if
 * these numbers ever look wrong.
 *
 * No "¥X each" here: when an expense covers only some people, an even split
 * of the total is not what anyone owes. Each row shows the real share.
 */
export function BalancesCard({ trip }: { trip: FullTrip }) {
  const t = useT();
  const { people, baseCurrency } = trip;
  const personIds = people.map((person) => person.id);
  const balances = personBalances(trip.expenses, personIds, baseCurrency, trip.settlements);

  return (
    <View className="bg-paper gap-1 rounded-xl p-4">
      <Text variant="eyebrow" className="text-paper-foreground">
        {t('SPLITTING WITH')}
      </Text>
      <Divided>
        {people.map((person, index) => {
          const balance = balances[index];
          const net = balance?.netMinor ?? 0;
          return (
            <View key={person.id} className="flex-row items-center gap-3 py-2.75">
              <PersonAvatar person={person} index={index} />
              <View className="flex-1 gap-0.5">
                <Text variant="body" className="font-body-medium">
                  {nameOrYou(t, person)}
                </Text>
                {balance ? <Text variant="caption">{describe(t, balance, baseCurrency)}</Text> : null}
              </View>
              <Text
                variant="amount"
                className={cn(
                  net > 0 ? 'text-settled-strong' : net < 0 ? 'text-owed-strong' : 'text-muted-foreground'
                )}
              >
                {net > 0 ? '+' : net < 0 ? '−' : ''}
                {formatMoney(Math.abs(net), baseCurrency)}
              </Text>
            </View>
          );
        })}
      </Divided>
    </View>
  );
}

/** 'paid ¥30,000 · share ¥20,000', plus what was paid back with Settle up. */
function describe(t: T, balance: PersonBalance, baseCurrency: string): string {
  const money = (minor: number) => ({ amount: formatMoney(minor, baseCurrency) });
  const parts = [t('paid {amount}', money(balance.paidMinor)), t('share {amount}', money(balance.shareMinor))];
  const settled = balance.settledMinor;
  if (settled > 0) parts.push(t('paid back {amount}', money(settled)));
  if (settled < 0) parts.push(t('got {amount} back', money(-settled)));
  return parts.join(' · ');
}
