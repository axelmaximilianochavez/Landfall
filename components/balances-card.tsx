import { View } from 'react-native';

import { PersonAvatar } from '@/components/ui/avatar-stack';
import { Text } from '@/components/ui/text';
import type { TripExpense } from '@/db/queries/trip';
import type { Person, Settlement } from '@/db/schema';
import { useT, type T } from '@/lib/i18n';
import { formatMoney, personBalances, type PersonBalance } from '@/lib/money';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { cn } from '@/lib/utils';

/**
 * Who is up and who is down. Positive means the trip owes them.
 *
 * The nets always sum to zero — that is the invariant worth remembering if
 * these numbers ever look wrong.
 */
export function BalancesCard({
  people,
  expenses,
  settlements,
  baseCurrency,
}: {
  people: Person[];
  expenses: TripExpense[];
  settlements: Settlement[];
  baseCurrency: string;
}) {
  const t = useT();
  const balances = personBalances(
    expenses,
    people.map((p) => p.id),
    baseCurrency,
    settlements
  );
  // No "¥X each" here: when an expense covers only some people, an even
  // split of the total is not what anyone owes. Each row shows the real share.
  return (
    <View className="bg-paper gap-1 rounded-xl p-4">
      <Text variant="monoSm" className="text-paper-foreground">
        {t('SPLITTING WITH')}
      </Text>

      {people.map((person, index) => {
        const balance = balances[index];
        const net = balance?.netMinor ?? 0;
        return (
          <View
            key={person.id}
            className={cn(
              'flex-row items-center gap-3 py-[11px]',
              index > 0 && 'border-border border-t'
            )}
          >
            <PersonAvatar
              index={index}
              initial={initialOfPerson(person)}
              photo={person.avatarUri}
              size={34}
              fontSize={13}
            />

            <View className="flex-1 gap-[2px]">
              <Text variant="body" className="font-body-medium text-[15px]">
                {person.isSelf ? t('You') : displayNameOf(person)}
              </Text>
              {balance ? <Text variant="caption">{caption(t, balance, baseCurrency)}</Text> : null}
            </View>

            <Text
              variant="metricSm"
              className={cn(
                'text-[16px]',
                net > 0 ? 'text-settled-strong' : net < 0 ? 'text-owed-strong' : 'text-muted-foreground'
              )}
            >
              {net > 0 ? '+' : net < 0 ? '−' : ''}
              {formatMoney(Math.abs(net), baseCurrency)}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** 'paid ¥30,000 · share ¥20,000', plus what was paid back with Settle up. */
function caption(t: T, balance: PersonBalance, baseCurrency: string): string {
  const parts = [
    t('paid {amount}', { amount: formatMoney(balance.paidMinor, baseCurrency) }),
    t('share {amount}', { amount: formatMoney(balance.shareMinor, baseCurrency) }),
  ];
  const settled = balance.settledMinor;
  if (settled > 0) parts.push(t('paid back {amount}', { amount: formatMoney(settled, baseCurrency) }));
  if (settled < 0) parts.push(t('got {amount} back', { amount: formatMoney(-settled, baseCurrency) }));
  return parts.join(' · ');
}
