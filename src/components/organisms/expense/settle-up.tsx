import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/atoms/button';
import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { EmptyState } from '@/components/molecules/empty-state';
import { ListCard } from '@/components/molecules/list-card';
import { FormHeader } from '@/components/molecules/page-header';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import { RequestSheet } from '@/components/organisms/expense/request-sheet';
import { TripConfirm } from '@/components/organisms/trip/trip-confirm';
import { deleteSettlement, recordSettlement } from '@/db/queries/settlement';
import type { FullTrip } from '@/db/queries/trip';
import type { Person, Settlement } from '@/db/schema';
import { useAsking } from '@/hooks/use-asking';
import { formatRelativeTime } from '@/lib/date';
import { haptics } from '@/lib/haptics';
import { plural, useT } from '@/lib/i18n';
import { formatMoney, isRatePending, personBalances } from '@/lib/money';
import { paidText, payText } from '@/lib/payment-text';
import { nameOrYou } from '@/lib/person';
import { trySave } from '@/lib/save';
import { settleUp, type Transfer } from '@/lib/settle';

/**
 * Who pays whom so everyone ends even, in as few payments as possible.
 * Worked out from the expenses and the payments marked as paid; only the
 * payments are stored.
 */
export function SettleUp({ trip }: { trip: FullTrip }) {
  const t = useT();
  const { people, settlements, baseCurrency } = trip;
  const personIds = people.map((person) => person.id);
  const transfers = settleUp(personBalances(trip.expenses, personIds, baseCurrency, settlements));
  const pendingCount = trip.expenses.filter(isRatePending).length;
  // The payment you are asking for, while the request sheet is open.
  const [asking, setAsking] = useState<Transfer | null>(null);
  const undoing = useAsking<Settlement>();

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <ScrollView contentContainerClassName="gap-4 px-5 pb-5 pt-4">
        <FormHeader title={t('Settle up')} leave={t('Done')} />

        {transfers.length ? (
          <>
            <Text variant="muted">
              {plural(t, transfers.length, '1 payment and everyone is even.', '{n} payments and everyone is even.')}{' '}
              {t('Amounts in {currency}. Tap Mark paid when the money is sent.', { currency: baseCurrency })}
            </Text>
            <ListCard>
              {transfers.map((transfer) => (
                <TransferRow
                  key={`${transfer.fromPersonId}-${transfer.toPersonId}`}
                  trip={trip}
                  transfer={transfer}
                  onAsk={() => setAsking(transfer)}
                />
              ))}
            </ListCard>
          </>
        ) : (
          <EmptyState title={t('Everyone is even')} message={t('Nobody owes anything right now.')} />
        )}

        {settlements.length ? (
          <View className="gap-2">
            <Text variant="eyebrow">{t('PAID BACK')}</Text>
            <ListCard>
              {[...settlements].reverse().map((settlement) => (
                <SettlementRow
                  key={settlement.id}
                  people={people}
                  settlement={settlement}
                  onUndo={() => undoing.ask(settlement)}
                />
              ))}
            </ListCard>
          </View>
        ) : null}

        {pendingCount ? (
          <Text variant="caption">
            {plural(
              t,
              pendingCount,
              '1 expense is still waiting for an exchange rate and not counted here yet.',
              '{n} expenses are still waiting for an exchange rate and not counted here yet.'
            )}
          </Text>
        ) : null}
      </ScrollView>

      <RequestSheet trip={trip} transfer={asking} onClose={() => setAsking(null)} />

      <TripConfirm
        visible={undoing.open}
        title={t('Undo this payment?')}
        message={
          undoing.about &&
          t('{payment} {amount}. It will count as not paid again.', {
            payment: paidText(t, people, undoing.about),
            amount: formatMoney(undoing.about.amountMinor, undoing.about.currency),
          })
        }
        confirmLabel={t('Undo payment')}
        people={people}
        onConfirm={() => {
          const { about } = undoing;
          if (about) trySave(() => deleteSettlement(about.id));
          undoing.close();
        }}
        onCancel={undoing.close}
      />
    </SafeAreaView>
  );
}

/** A payment still to make. The one who gets the money can ask for it. */
function TransferRow({ trip, transfer, onAsk }: { trip: FullTrip; transfer: Transfer; onAsk: () => void }) {
  const t = useT();
  const { people, baseCurrency } = trip;
  const payer = people.find((person) => person.id === transfer.fromPersonId);
  const receiver = people.find((person) => person.id === transfer.toPersonId);
  const from = nameOrYou(t, payer);
  const amount = formatMoney(transfer.amountMinor, baseCurrency);

  const markPaid = () => {
    haptics.press();
    trySave(() => recordSettlement({ tripId: trip.id, ...transfer, currency: baseCurrency }));
  };

  return (
    <PaymentRow people={people} payment={transfer} title={payText(t, people, transfer)} amount={amount}>
      <View className="flex-row gap-1.5">
        {receiver?.isSelf ? (
          <Button
            variant="transit"
            size="xs"
            icon="bell-ring-outline"
            onPress={onAsk}
            accessibilityLabel={t('Ask {name} for {amount}', { name: from, amount })}
          >
            <Text>{t('Ask')}</Text>
          </Button>
        ) : null}
        <Button
          variant="pill"
          size="xs"
          onPress={markPaid}
          accessibilityLabel={t('Mark {amount} from {from} to {to} as paid', {
            amount,
            from,
            to: nameOrYou(t, receiver),
          })}
        >
          <Text>{t('Mark paid')}</Text>
        </Button>
      </View>
    </PaymentRow>
  );
}

/** A payment that was made. */
function SettlementRow({
  people,
  settlement,
  onUndo,
}: {
  people: Person[];
  settlement: Settlement;
  onUndo: () => void;
}) {
  const t = useT();
  const payer = people.find((person) => person.id === settlement.fromPersonId);
  return (
    <PaymentRow
      people={people}
      payment={settlement}
      title={paidText(t, people, settlement)}
      subtitle={formatRelativeTime(t, settlement.paidAt)}
      amount={formatMoney(settlement.amountMinor, settlement.currency)}
    >
      <TextButton
        variant="caption"
        className="font-body-medium"
        onPress={onUndo}
        accessibilityLabel={t("Undo {name}'s payment", { name: nameOrYou(t, payer) })}
      >
        {t('Undo')}
      </TextButton>
    </PaymentRow>
  );
}

/** One "from → to" line. The buttons have their own row: some languages need the room. */
function PaymentRow({
  people,
  payment,
  title,
  subtitle,
  amount,
  children,
}: {
  people: Person[];
  payment: { fromPersonId: string; toPersonId: string };
  title: string;
  subtitle?: string;
  amount: string;
  children: ReactNode;
}) {
  const from = people.findIndex((person) => person.id === payment.fromPersonId);
  const to = people.findIndex((person) => person.id === payment.toPersonId);
  return (
    <View className="gap-2 px-4 py-3">
      <View className="flex-row items-center gap-3">
        <View className="flex-row items-center gap-1.5">
          <PersonAvatar person={people[from]} index={from} />
          <Icon name="ant:arrow-right" size="sm" color="subtle" />
          <PersonAvatar person={people[to]} index={to} />
        </View>
        <Text variant="body" className="flex-1" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="amount">{amount}</Text>
      </View>
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="caption">{subtitle}</Text>
        {children}
      </View>
    </View>
  );
}
