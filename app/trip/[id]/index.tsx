import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { LandfallLogo } from '@/components/landfall-logo';
import { InviteLinkCard } from '@/components/invite-link-card';
import { BalancesCard } from '@/components/balances-card';
import { ExpenseList } from '@/components/expense-list';
import { MyBalanceCard } from '@/components/my-balance-card';
import { MoneySummary } from '@/components/money-summary';
import { PersonRow } from '@/components/person-row';
import { PersonSheet } from '@/components/person-sheet';
import { TimelineItemCard } from '@/components/timeline-item-card';
import { TripRouteMap } from '@/components/trip-route-map';
import { TripTabBar, type TripTab } from '@/components/trip-tab-bar';
import { AvatarStack, PersonAvatar } from '@/components/ui/avatar-stack';
import { BackButton } from '@/components/ui/back-button';
import { NewDot } from '@/components/ui/new-mark';
import { SegmentedControl } from '@/components/ui/segmented-control';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useFillPendingRates } from '@/db/queries/expense';
import { invitePerson, markInvited, useTrip, type FullTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import type { UnreadKind } from '@/db/schema';
import { useInboxSeen } from '@/db/sync/inbox';
import { formatTripDates } from '@/lib/date';
import { featureOn } from '@/lib/features';
import { clearFriendAlerts } from '@/lib/friend-alerts';
import { useT, type Label } from '@/lib/i18n';
import { currencySymbol } from '@/lib/money';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { useColors } from '@/lib/theme';
import { groupTimeline } from '@/lib/timeline';
import { isCreator } from '@/lib/trip-friends';

const NO_EXPENSES: never[] = [];

type MoneyView = 'expenses' | 'balances';

const MONEY_VIEWS: { value: MoneyView; label: Label }[] = [
  { value: 'expenses', label: 'Expenses' },
  { value: 'balances', label: 'Balances' },
];

/** The pages of an event: only what it uses. */
function tabsOf(trip: FullTrip | undefined): TripTab[] {
  if (!trip) return [];
  const timeline = featureOn(trip, 'timeline');
  return [
    ...(timeline ? (['timeline', 'route'] as const) : []),
    'people',
    ...(featureOn(trip, 'expenses') ? (['money'] as const) : []),
  ];
}

export default function TripDetail() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const { trip, error } = useTrip(id);
  // Null: the first page this event has.
  const [picked, setTab] = useState<TripTab | null>(null);
  // The Money tab: what was spent, or who owes whom.
  const [moneyView, setMoneyView] = useState<MoneyView>('expenses');
  // Id of the person whose invite sheet is open, or null when closed.
  const [invitingId, setInvitingId] = useState<string | null>(null);
  // Expenses saved offline get their exchange rate once we are online.
  useFillPendingRates(trip?.expenses ?? NO_EXPENSES, trip?.baseCurrency ?? '');

  // Friends' changes you have not opened yet: numbers on the tabs, dots below.
  const unread = useUnread(id);
  const newIds = new Set(unread.map((row) => row.id));
  const newOf = (kind: UnreadKind) => unread.filter((row) => row.kind === kind);
  // These have no page of their own, so looking at the list is opening them.
  const tabs = tabsOf(trip);
  const tab = picked && tabs.includes(picked) ? picked : (tabs.find((key) => key !== 'people') ?? 'people');
  const listed = tab === 'people' ? 'person' : tab === 'money' && moneyView === 'balances' ? 'settlement' : null;
  useSeen(listed ? newOf(listed) : []);

  // You are here now, so the message on the phone is old news.
  useEffect(() => {
    clearFriendAlerts(id).catch(() => {});
  }, [id, unread.length]);
  useInboxSeen(id);

  if (error || !trip) {
    return (
      <SafeAreaView edges={['top']} className="bg-background flex-1 px-5 pt-6">
        <BackButton fallback="/dashboard" />
        <View className="flex-1 items-center justify-center">
          <Text variant="bodySm" className="text-muted-foreground text-center">
            {error ? error.message : t('This event no longer exists.')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  const locked = !!trip.lockedAt;
  const openDetails = () => router.push(`/trip/${trip.id}/details`);
  const groups = groupTimeline(t, trip.items, trip.segments);
  const selfId = trip.people.find((p) => p.isSelf)?.id;

  return (
    <View className="bg-background flex-1">
      <SafeAreaView edges={['top']} className="flex-1">
        <View className="border-border flex-row items-center gap-3 border-b px-5 pb-3 pt-2">
          <BackButton fallback="/dashboard" />
          <Pressable
            onPress={openDetails}
            accessibilityRole="button"
            className="flex-1 gap-[2px] active:opacity-70"
          >
            <View className="flex-row items-baseline gap-2">
              <Text variant="h3" numberOfLines={1} className="shrink">
                {trip.title}
              </Text>
              <Text variant="caption">{t('Details')}</Text>
              {newOf('photo').length ? <NewDot className="self-center" /> : null}
            </View>
            <Text variant="caption">
              {formatTripDates(t, trip.startDate, trip.endDate)}
              {tabs.includes('money') ? ` · ${t('totals in {currency}', { currency: trip.baseCurrency })}` : ''}
            </Text>
          </Pressable>
          <AvatarStack
            people={trip.people.map((p) => ({ name: p.displayName, photo: p.avatarUri }))}
            size={28}
            ringClassName="border-background"
          />
        </View>

        {/* The map is the whole area and pans by itself, so it lives outside
            the scroll view the other tabs share. */}
        {tab === 'route' ? <TripRouteMap tripId={trip.id} items={trip.items} /> : null}

        <ScrollView
          className={tab === 'route' ? 'hidden' : undefined}
          contentContainerClassName="px-5 pb-6 pt-[18px] gap-[22px]"
        >
          {tab === 'timeline' && locked ? (
            <Pressable
              onPress={openDetails}
              accessibilityRole="button"
              className="bg-stay-muted flex-row items-center gap-[7px] self-center rounded-full px-[14px] py-[7px] active:opacity-70"
            >
              <MaterialCommunityIcons name="lock" size={13} color={colors.stay} />
              <Text variant="caption" className="text-foreground">
                {t('The plan is locked')}
              </Text>
            </Pressable>
          ) : null}
          {tab === 'timeline' ? (
            groups.length ? (
              groups.map((group) => (
                <View key={group.key} className="gap-[14px]">
                  {group.name ? (
                    <View className="border-foreground flex-row items-baseline justify-between border-b-[1.5px] pb-2">
                      <Text variant="title">{group.name}</Text>
                      <Text variant="mono" className="text-muted-foreground text-[11px]">
                        {group.meta}
                      </Text>
                    </View>
                  ) : null}
                  {group.days.length === 0 ? (
                    <Text variant="bodySm" className="text-subtle pl-[2px]">
                      {t('Nothing planned in {place} yet.', { place: group.name ?? '' })}
                    </Text>
                  ) : null}
                  {group.days.map((day) => (
                    <View key={day.key} className="gap-2">
                      <Text variant="mono" className="text-foreground pl-[2px] text-[11px]">
                        {day.label}
                      </Text>
                      {day.items.map((item) => (
                        <TimelineItemCard
                          key={item.id}
                          item={item}
                          isNew={newIds.has(item.id)}
                          onPress={() => router.push(`/trip/${trip.id}/item/${item.id}`)}
                          onLongPress={locked ? undefined : () => router.push(`/trip/${trip.id}/edit/${item.id}`)}
                        />
                      ))}
                    </View>
                  ))}
                </View>
              ))
            ) : (
              <View className="bg-card items-center gap-3 rounded-lg px-6 py-[34px]">
                <Text variant="title">{t('Nothing booked yet')}</Text>
                {locked ? null : (
                  <>
                    <Text
                      variant="bodySm"
                      className="text-muted-foreground max-w-[230px] text-center leading-[19px]"
                    >
                      {t('Add a flight, a stay or a place and it lands on the timeline in date order.')}
                    </Text>
                    <Button
                      className="mt-1 rounded-[12px] px-[22px] py-3"
                      onPress={() => router.push(`/trip/${trip.id}/add`)}
                    >
                      <Text className="text-[14px]">{t('Add first item')}</Text>
                    </Button>
                  </>
                )}
              </View>
            )
          ) : null}

          {tab === 'people' ? (
            <View className="gap-4">
              <View className="gap-[3px]">
                <Text variant="h2">{t('People')}</Text>
                <Text variant="bodySm" className="text-muted-foreground">
                  {locked
                    ? t('The plan is locked. Everyone here can still log spend.')
                    : t('Everyone here can add and change things.')}
                </Text>
              </View>

              <View className="gap-2">
                {trip.people.map((person, index) => (
                  <PersonRow
                    key={person.id}
                    person={person}
                    isCreator={isCreator(trip, person)}
                    index={index}
                    onSend={() => setInvitingId(person.id)}
                    onResend={() => setInvitingId(person.id)}
                  />
                ))}
              </View>

              <InviteLinkCard tripId={trip.id} tripTitle={trip.title} />
            </View>
          ) : null}

          {tab === 'money' ? (
            <View className="gap-4">
              <SegmentedControl
                options={MONEY_VIEWS.map((view) => ({
                  ...view,
                  isNew: newOf(view.value === 'balances' ? 'settlement' : 'expense').length > 0,
                }))}
                value={moneyView}
                onChange={setMoneyView}
              />

              {moneyView === 'expenses' ? (
                <>
                  <MoneySummary
                    expenses={trip.expenses}
                    baseCurrency={trip.baseCurrency}
                    selfPersonId={selfId}
                    kind={trip.kind}
                  />
                  {trip.expenses.length === 0 ? (
                    <View className="bg-card items-center gap-3 rounded-lg px-6 py-[34px]">
                      <View className="opacity-35">
                        <LandfallLogo size={40} />
                      </View>
                      <Text variant="title">{t('No expenses yet')}</Text>
                      <Text
                        variant="bodySm"
                        className="text-muted-foreground max-w-[250px] text-center leading-[19px]"
                      >
                        {t('Log what anyone spends and Landfall keeps the split and the running total. Nobody has to hold the receipts.')}
                      </Text>
                      <Button
                        className="mt-1 rounded-[12px] px-[22px] py-3"
                        onPress={() => router.push(`/trip/${trip.id}/expense/new`)}
                      >
                        <Text className="text-[14px]">{t('Add first expense')}</Text>
                      </Button>
                    </View>
                  ) : (
                    <ExpenseList
                      expenses={trip.expenses}
                      newIds={newIds}
                      people={trip.people}
                      baseCurrency={trip.baseCurrency}
                      selfPersonId={selfId}
                    />
                  )}
                </>
              ) : trip.expenses.length === 0 ? (
                <View className="bg-paper gap-3 rounded-xl p-4">
                  <Text variant="monoSm" className="text-paper-foreground">
                    {t('SPLITTING WITH')}
                  </Text>
                  <View className="flex-row flex-wrap gap-2">
                    {trip.people.map((person, index) => (
                      <View
                        key={person.id}
                        className="bg-card flex-row items-center gap-2 rounded-full py-[6px] pl-[6px] pr-[14px]"
                      >
                        <PersonAvatar
                          index={index}
                          initial={initialOfPerson(person)}
                          photo={person.avatarUri}
                          size={24}
                          fontSize={11}
                        />
                        <Text className="font-body-medium text-[13.5px]">
                          {person.isSelf ? t('You') : displayNameOf(person)}
                        </Text>
                      </View>
                    ))}
                  </View>
                  <View className="border-border border-t" />
                  <View className="flex-row items-center justify-between">
                    <Text className="font-body-medium text-[13.5px]">{t('Show totals in')}</Text>
                    <Text variant="mono" className="text-[13.5px]">
                      {trip.baseCurrency} · {currencySymbol(trip.baseCurrency)}
                    </Text>
                  </View>
                </View>
              ) : (
                <>
                  <MyBalanceCard
                    tripId={trip.id}
                    people={trip.people}
                    expenses={trip.expenses}
                    settlements={trip.settlements}
                    baseCurrency={trip.baseCurrency}
                  />
                  <BalancesCard
                    people={trip.people}
                    expenses={trip.expenses}
                    settlements={trip.settlements}
                    baseCurrency={trip.baseCurrency}
                  />
                </>
              )}
            </View>
          ) : null}
        </ScrollView>
      </SafeAreaView>

      {tab === 'money' ? (
        <View className="border-border bg-background/95 flex-row gap-3 border-t px-5 pb-3 pt-3">
          <Button
            className="flex-1"
            size="sm"
            onPress={() => router.push(`/trip/${trip.id}/expense/new`)}
          >
            <Text className="text-[15px]">{t('Add expense')}</Text>
          </Button>
          <Button
            className="flex-1"
            variant={trip.expenses.length ? 'settle' : 'outline'}
            size="sm"
            disabled={trip.expenses.length + trip.settlements.length === 0}
            onPress={() => router.push(`/trip/${trip.id}/settle`)}
          >
            <Text className="text-[15px]">{t('Settle up')}</Text>
          </Button>
        </View>
      ) : null}

      {/* Floating add button (design canvas 1b). */}
      {tab === 'timeline' && !locked ? (
        <Pressable
          onPress={() => router.push(`/trip/${trip.id}/add`)}
          accessibilityRole="button"
          accessibilityLabel={t('Add to event')}
          className="bg-primary absolute bottom-[92px] right-5 h-[52px] w-[52px] items-center justify-center rounded-full active:opacity-90"
          style={{ elevation: 4 }}
        >
          <Text className="text-primary-foreground text-[26px] leading-[30px]">+</Text>
        </Pressable>
      ) : null}

      <TripTabBar
        tabs={tabs}
        active={tab}
        counts={{
          timeline: newOf('item').length,
          people: newOf('person').length,
          money: newOf('expense').length + newOf('settlement').length,
        }}
        onChange={setTab}
      />

      <PersonSheet
        visible={!!invitingId}
        person={trip.people.find((p) => p.id === invitingId)}
        tripId={trip.id}
        tripTitle={trip.title}
        onCancel={() => setInvitingId(null)}
        onSent={(email) => {
          if (invitingId && email) invitePerson(invitingId, email);
          else if (invitingId) markInvited(invitingId);
          setInvitingId(null);
        }}
      />
    </View>
  );
}
