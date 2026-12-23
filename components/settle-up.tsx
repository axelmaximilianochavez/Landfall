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
import { formatMoney, isRatePending, personBalances } from '@/lib/money';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { settleUp, type Transfer } from '@/lib/settle';
import { cn } from '@/lib/utils';

/**
 * Who pays whom so everyone ends even, in as few payments as possible.
 * Worked out from the expenses and the payments marked as paid; only the
 * payments are stored.
 */
export function SettleUp({ trip }: { trip: FullTrip }) {
  const base = trip.baseCurrency;
  const people = trip.people;
  const transfers = settleUp(
    personBalances(trip.expenses, people.map((p) => p.id), base, trip.settlements)
  );
  const paidBack = [...trip.settlements].reverse();
  const pendingCount = trip.expenses.filter(isRatePending).length;
  const nameOf = (personId: string) => personName(people, personId);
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
            Settle up
          </Text>
          <Pressable onPress={() => router.back()} accessibilityRole="button">
            <Text variant="body" className="text-muted-foreground">
              Done
            </Text>
          </Pressable>
        </View>

        {transfers.length === 0 ? (
          <View className="bg-card items-center gap-2 rounded-lg px-6 py-[34px]">
            <Text variant="title">Everyone is even</Text>
            <Text variant="bodySm" className="text-muted-foreground text-center">
              Nobody owes anything right now.
            </Text>
          </View>
        ) : (
          <>
            <Text variant="bodySm" className="text-muted-foreground">
              {transfers.length === 1 ? '1 payment' : `${transfers.length} payments`} and everyone
              is even. Amounts in {base}. Tap Mark paid when the money is sent.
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
                    title={`${from} ${from === 'You' ? 'pay' : 'pays'} ${to}`}
                    amount={amount}
                  >
                    <View className="flex-row gap-[6px]">
                      {transfer.toPersonId === selfId ? (
                        <Pressable
                          onPress={() => setAsking(transfer)}
                          accessibilityRole="button"
                          accessibilityLabel={`Ask ${from} to pay you ${amount}`}
                          className="bg-transit-muted flex-row items-center gap-[4px] rounded-full px-3 py-[5px] active:opacity-70"
                        >
                          <MaterialCommunityIcons name="bell-ring-outline" size={12} color="#2F6FBD" />
                          <Text variant="caption" className="font-body-medium text-transit-strong">
                            Ask
                          </Text>
                        </Pressable>
                      ) : null}
                      <Pressable
                        onPress={() => markPaid(transfer)}
                        accessibilityRole="button"
                        accessibilityLabel={`Mark ${amount} from ${from} to ${to} as paid`}
                        className="bg-well rounded-full px-3 py-[5px] active:opacity-70"
                      >
                        <Text variant="caption" className="font-body-medium text-foreground">
                          Mark paid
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
            <Text variant="monoSm">PAID BACK</Text>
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
                    title={`${from} paid ${nameOf(settlement.toPersonId)}`}
                    subtitle={formatRelativeTime(settlement.paidAt)}
                    amount={formatMoney(settlement.amountMinor, settlement.currency)}
                  >
                    <Pressable
                      onPress={() => setUndoing(settlement)}
                      accessibilityRole="button"
                      accessibilityLabel={`Undo ${from}'s payment`}
                      hitSlop={8}
                    >
                      <Text variant="caption" className="font-body-medium">
                        Undo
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
            {pendingCount === 1 ? '1 expense is' : `${pendingCount} expenses are`} still waiting for
            an exchange rate and not counted here yet.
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
        title="Undo this payment?"
        message={
          undoing
            ? `${nameOf(undoing.fromPersonId)} paid ${nameOf(undoing.toPersonId)} ${formatMoney(undoing.amountMinor, undoing.currency)}. It will count as not paid again.`
            : undefined
        }
        confirmLabel="Undo payment"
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

function personName(people: Person[], personId: string): string {
  const person = people.find((p) => p.id === personId);
  if (!person) return 'Someone';
  return person.isSelf ? 'You' : displayNameOf(person);
}

/** One "from → to" line: two avatars, a title, the amount and an action under it. */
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
    <View
      className={cn('flex-row items-center gap-3 px-4 py-[12px]', !first && 'border-border border-t')}
    >
      <View className="flex-row items-center gap-[6px]">
        {avatar(fromPersonId)}
        <AntDesign name="arrow-right" size={14} color="#8A8D95" />
        {avatar(toPersonId)}
      </View>
      <View className="flex-1 gap-[2px]">
        <Text variant="body" className="text-[14.5px]" numberOfLines={2}>
          {title}
        </Text>
        {subtitle ? <Text variant="caption">{subtitle}</Text> : null}
      </View>
      <View className="items-end gap-[6px]">
        <Text variant="metricSm" className="text-[16px]">
          {amount}
        </Text>
        {children}
      </View>
    </View>
  );
}
