import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { EmptyState } from '@/components/molecules/empty-state';
import { FooterBar } from '@/components/molecules/footer-bar';
import { PersonChip } from '@/components/molecules/person-avatar';
import { SegmentedControl } from '@/components/molecules/segmented-control';
import { BalancesCard } from '@/components/organisms/expense/balances-card';
import { ExpenseList } from '@/components/organisms/expense/expense-list';
import { MoneySummary } from '@/components/organisms/expense/money-summary';
import { MyBalanceCard } from '@/components/organisms/expense/my-balance-card';
import type { FullTrip } from '@/db/queries/trip';
import { currencySymbol } from '@/lib/currencies';
import { useT } from '@/lib/i18n';

/** What was spent, or who owes whom. */
export type MoneyView = 'expenses' | 'balances';

/** The Money tab: the expenses of the event, and the balances they make. */
export function MoneyTab({
  trip,
  view,
  newIds,
  newIn,
  onView,
}: {
  trip: FullTrip;
  view: MoneyView;
  /** Expenses a friend added or changed that you have not opened yet. */
  newIds: Set<string>;
  /** Which of the two has something new. */
  newIn: Record<MoneyView, boolean>;
  onView: (view: MoneyView) => void;
}) {
  return (
    <View className="gap-4">
      <SegmentedControl
        options={[
          { value: 'expenses', label: 'Expenses', isNew: newIn.expenses },
          { value: 'balances', label: 'Balances', isNew: newIn.balances },
        ]}
        value={view}
        onChange={onView}
      />
      {view === 'expenses' ? <Expenses trip={trip} newIds={newIds} /> : <Balances trip={trip} />}
    </View>
  );
}

function Expenses({ trip, newIds }: { trip: FullTrip; newIds: Set<string> }) {
  const t = useT();
  return (
    <>
      <MoneySummary trip={trip} />
      {trip.expenses.length ? (
        <ExpenseList
          expenses={trip.expenses}
          newIds={newIds}
          people={trip.people}
          baseCurrency={trip.baseCurrency}
          selfPersonId={trip.people.find((person) => person.isSelf)?.id}
        />
      ) : (
        <EmptyState
          logo
          title={t('No expenses yet')}
          message={t('Log what anyone spends and Landfall keeps the split and the running total. Nobody has to hold the receipts.')}
        >
          <Button size="sm" onPress={() => router.push(`/trip/${trip.id}/expense/new`)}>
            <Text>{t('Add first expense')}</Text>
          </Button>
        </EmptyState>
      )}
    </>
  );
}

function Balances({ trip }: { trip: FullTrip }) {
  const t = useT();
  if (trip.expenses.length) {
    return (
      <>
        <MyBalanceCard trip={trip} />
        <BalancesCard trip={trip} />
      </>
    );
  }
  return (
    <View className="bg-paper gap-3 rounded-xl p-4">
      <Text variant="eyebrow" className="text-paper-foreground">
        {t('SPLITTING WITH')}
      </Text>
      <View className="flex-row flex-wrap gap-2">
        {trip.people.map((person, index) => (
          <PersonChip key={person.id} person={person} index={index} />
        ))}
      </View>
      <View className="border-border flex-row items-center justify-between border-t pt-3">
        <Text className="font-body-medium text-chip">{t('Show totals in')}</Text>
        <Text variant="monoMd">
          {trip.baseCurrency} · {currencySymbol(trip.baseCurrency)}
        </Text>
      </View>
    </View>
  );
}

/** The two buttons of the Money tab, always in view. */
export function MoneyFooter({ trip }: { trip: FullTrip }) {
  const t = useT();
  return (
    <FooterBar className="flex-row gap-3 pb-3">
      <Button className="flex-1" size="md" onPress={() => router.push(`/trip/${trip.id}/expense/new`)}>
        <Text>{t('Add expense')}</Text>
      </Button>
      <Button
        className="flex-1"
        variant={trip.expenses.length ? 'settle' : 'outline'}
        size="md"
        disabled={trip.expenses.length + trip.settlements.length === 0}
        onPress={() => router.push(`/trip/${trip.id}/settle`)}
      >
        <Text>{t('Settle up')}</Text>
      </Button>
    </FooterBar>
  );
}
