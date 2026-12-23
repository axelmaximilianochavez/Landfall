import { AntDesign, MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequestSheet } from '@/components/request-sheet';
import { TripConfirm } from '@/components/trip-confirm';
import { PersonAvatar } from '@/components/ui/avatar-stack';
import { Text } from '@/components/ui/text';
import { deleteSettlement, recordSettlement } from '@/db/queries/settlement';
import type { FullTrip } from '@/db/queries/trip';
import type { Person } from '@/db/schema';
import { formatRelativeTime } from '@/lib/date';
import { plural, useT, type T } from '@/lib/i18n';
import { formatMoney, isRatePending, personBalances } from '@/lib/money';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { settleUp, type Transfer } from '@/lib/settle';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/**
 * Who pays whom so everyone ends even, in as few payments as possible.
 * Worked out from the expenses and the payments marked as paid; only the
 * payments are stored.
 */
export function SettleUp({ trip }: { trip: FullTrip }) {
  const t = useT();
  const colors = useColors();
  const base = trip.baseCurrency;
  const people = trip.people;
  const transfers = settleUp(
    personBalances(trip.expenses, people.map((p) => p.id), base, trip.settlements)
  );
  const paidBack = [...trip.settlements].reverse();
  const pendingCount = trip.expenses.filter(isRatePending).length;
  const nameOf = (personId: string) => personName(t, people, personId);

  const selfId = people.find((p) => p.isSelf)?.id;
  // The payment you are asking for, while the request sheet is open.
  const [asking, setAsking] = useState<Transfer | null>(null);
  // The payment to undo, while its pop-up is open.
  const [undoing, setUndoing] = useState<FullTrip['settlements'][number] | null>(null);
  const askingIndex = people.findIndex((p) => p.id === asking?.fromPersonId);

  const markPaid = (transfer: Transfer) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    recordSettlement({ tripId: trip.id, ...transfer, currency: base });
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <ScrollView contentContainerClassName="gap-4 px-5 pb-5 pt-4">
        <View className="flex-row items-center justify-between">
          <Text variant="h1" className="text-[30px] leading-[30px]">
            {t('Settle up')}
          </Text>
          <Pressable onPress={() => router.back()} accessibilityRole="button">
            <Text variant="body" className="text-muted-foreground">
              {t('Done')}
            </Text>
          </Pressable>
        </View>

        {transfers.length === 0 ? (
          <View className="bg-card items-center gap-2 rounded-lg px-6 py-[34px]">
            <Text variant="title">{t('Everyone is even')}</Text>
            <Text variant="bodySm" className="text-muted-foreground text-center">
              {t('Nobody owes anything right now.')}
            </Text>
          </View>
        ) : (
          <>
            <Text variant="bodySm" className="text-muted-foreground">
              {plural(t, transfers.length, '1 payment and everyone is even.', '{n} payments and everyone is even.')}{' '}
              {t('Amounts in {currency}. Tap Mark paid when the money is sent.', { currency: base })}
            </Text>
            <View className="bg-card overflow-hidden rounded-lg">
              {transfers.map((transfer, index) => {
                const from = nameOf(transfer.fromPersonId);
                const to = nameOf(transfer.toPersonId);
                const amount = formatMoney(transfer.amountMinor, base);
                return (
                  <Row
                    key={`${transfer.fromPersonId}-${transfer.toPersonId}`}
                    first={index === 0}
                    people={people}
                    fromPersonId={transfer.fromPersonId}
                    toPersonId={transfer.toPersonId}
                    title={payText(t, people, transfer)}
                    amount={amount}
                  >
                    <View className="flex-row gap-[6px]">
                      {transfer.toPersonId === selfId ? (
                        <Pressable
                          onPress={() => setAsking(transfer)}
                          accessibilityRole="button"
                          accessibilityLabel={t('Ask {name} for {amount}', { name: from, amount })}
                          className="bg-transit-muted flex-row items-center gap-[4px] rounded-full px-3 py-[5px] active:opacity-70"
                        >
                          <MaterialCommunityIcons name="bell-ring-outline" size={12} color={colors.transitStrong} />
                          <Text variant="caption" className="font-body-medium text-transit-strong">
                            {t('Ask')}
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => markPaid(transfer)}
                        accessibilityRole="button"
                        accessibilityLabel={t('Mark {amount} from {from} to {to} as paid', { amount, from, to })}
                        className="bg-well rounded-full px-3 py-[5px] active:opacity-70"
                      >
                        <Text variant="caption" className="font-body-medium text-foreground">
                          {t('Mark paid')}
                        </Text>
                      </Pressable>
                    </View>
                  </Row>
                );
              })}
            </View>
          </>
        )}

        {paidBack.length > 0 ? (
          <View className="gap-2">
            <Text variant="monoSm">{t('PAID BACK')}</Text>
            <View className="bg-card overflow-hidden rounded-lg">
              {paidBack.map((settlement, index) => {
                const from = nameOf(settlement.fromPersonId);
                return (
                  <Row
                    key={settlement.id}
                    first={index === 0}
                    people={people}
                    fromPersonId={settlement.fromPersonId}
                    toPersonId={settlement.toPersonId}
                    title={paidText(t, people, settlement)}
                    subtitle={formatRelativeTime(t, settlement.paidAt)}
                    amount={formatMoney(settlement.amountMinor, settlement.currency)}
                  >
                    <Pressable
                      onPress={() => setUndoing(settlement)}
                      accessibilityRole="button"
                      accessibilityLabel={t("Undo {name}'s payment", { name: from })}
                      hitSlop={8}
                    >
                      <Text variant="caption" className="font-body-medium">
                        {t('Undo')}
                      </Text>
                    </Pressable>
                  </Row>
                );
              })}
            </View>
          </View>
        ) : null}

        {pendingCount > 0 ? (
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

      <RequestSheet
        tripId={trip.id}
        visible={asking !== null}
        person={people[askingIndex]}
        personIndex={askingIndex}
        name={asking ? nameOf(asking.fromPersonId) : ''}
        amount={asking ? formatMoney(asking.amountMinor, base) : ''}
        tripTitle={trip.title}
        onClose={() => setAsking(null)}
      />

      <TripConfirm
        visible={!!undoing}
        title={t('Undo this payment?')}
        message={
          undoing
            ? t('{payment} {amount}. It will count as not paid again.', {
                payment: paidText(t, people, undoing),
                amount: formatMoney(undoing.amountMinor, undoing.currency),
              })
            : undefined
        }
        confirmLabel={t('Undo payment')}
        people={people}
        onConfirm={() => {
          if (undoing) deleteSettlement(undoing.id);
          setUndoing(null);
        }}
        onCancel={() => setUndoing(null)}
      />
    </SafeAreaView>
  );
}

function personName(t: T, people: Person[], personId: string): string {
  const person = people.find((p) => p.id === personId);
  if (!person) return t('Someone');
  return person.isSelf ? t('You') : displayNameOf(person);
}

type Payment = { fromPersonId: string; toPersonId: string };

/** The two names, and which of them is you. */
function sidesOf(t: T, people: Person[], { fromPersonId, toPersonId }: Payment) {
  const selfId = people.find((p) => p.isSelf)?.id;
  return {
    from: personName(t, people, fromPersonId),
    to: personName(t, people, toPersonId),
    fromYou: fromPersonId === selfId,
    toYou: toPersonId === selfId,
  };
}

/** 'You pay Ana', 'Ana pays you' or 'Ana pays Ben'. */
function payText(t: T, people: Person[], payment: Payment): string {
  const { from, to, fromYou, toYou } = sidesOf(t, people, payment);
  if (fromYou) return t('You pay {name}', { name: to });
  if (toYou) return t('{name} pays you', { name: from });
  return t('{from} pays {to}', { from, to });
}

/** The same, once it is paid. */
function paidText(t: T, people: Person[], payment: Payment): string {
  const { from, to, fromYou, toYou } = sidesOf(t, people, payment);
  if (fromYou) return t('You paid {name}', { name: to });
  if (toYou) return t('{name} paid you', { name: from });
  return t('{from} paid {to}', { from, to });
}

/** One "from → to" line. The actions have their own row: some languages need the room. */
function Row({
  first,
  people,
  fromPersonId,
  toPersonId,
  title,
  subtitle,
  amount,
  children,
}: {
  first: boolean;
  people: Person[];
  fromPersonId: string;
  toPersonId: string;
  title: string;
  subtitle?: string;
  amount: string;
  children: React.ReactNode;
}) {
  const colors = useColors();
  const avatar = (personId: string) => {
    const index = people.findIndex((p) => p.id === personId);
    const person = people[index];
    return (
      <PersonAvatar
        index={index}
        initial={person ? initialOfPerson(person) : '?'}
        photo={person?.avatarUri}
        size={30}
      />
    );
  };

  return (
    <View className={cn('gap-[8px] px-4 py-[12px]', !first && 'border-border border-t')}>
      <View className="flex-row items-center gap-3">
        <View className="flex-row items-center gap-[6px]">
          {avatar(fromPersonId)}
          <AntDesign name="arrow-right" size={14} color={colors.subtle} />
          {avatar(toPersonId)}
        </View>
        <Text variant="body" className="flex-1 text-[14.5px]" numberOfLines={2}>
          {title}
        </Text>
        <Text variant="metricSm" className="text-[16px]">
          {amount}
        </Text>
      </View>
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="caption">{subtitle}</Text>
        {children}
      </View>
    </View>
  );
}
