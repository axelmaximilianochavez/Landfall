import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { ErrorBoundary } from '@/components/molecules/error-boundary';
import { PartBoundary } from '@/components/molecules/part-boundary';
import { MoneyFooter, MoneyTab, type MoneyView } from '@/components/organisms/trip/money-tab';
import { PeopleTab } from '@/components/organisms/trip/people-tab';
import { TimelineTab } from '@/components/organisms/trip/timeline-tab';
import { TripHeader } from '@/components/organisms/trip/trip-header';
import { TripRouteMap } from '@/components/organisms/trip/trip-route-map';
import { TripTabBar, type TripTab } from '@/components/organisms/trip/trip-tab-bar';
import { ScreenMessage } from '@/components/templates/screen-message';
import { useFillPendingRates } from '@/db/queries/expense';
import { useTrip, type FullTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import type { UnreadKind } from '@/db/schema';
import { useInboxSeen } from '@/db/sync/inbox';
import { featureOn } from '@/lib/features';
import { clearFriendAlerts } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { SHADOW } from '@/theme/tokens';

type Unread = ReturnType<typeof useUnread>;

/** The pages of an event: only what it uses. */
function tabsOf(trip: FullTrip): TripTab[] {
  const tabs: TripTab[] = featureOn(trip, 'timeline') ? ['timeline', 'route', 'people'] : ['people'];
  return featureOn(trip, 'expenses') ? [...tabs, 'money'] : tabs;
}

export default function TripDetail() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);
  // Friends' changes you have not opened yet: numbers on the tabs, dots below.
  const unread = useUnread(id);

  // You are here now, so the message on the phone is old news.
  useEffect(() => {
    clearFriendAlerts(id).catch(() => {});
  }, [id, unread.length]);
  useInboxSeen(id);

  if (error || !trip) {
    return <ScreenMessage fallback="/dashboard" message={error?.message ?? t('This event no longer exists.')} />;
  }
  return <TripPages trip={trip} unread={unread} />;
}

function TripPages({ trip, unread }: { trip: FullTrip; unread: Unread }) {
  const t = useT();
  // Null until you pick one.
  const [picked, setTab] = useState<TripTab | null>(null);
  const [moneyView, setMoneyView] = useState<MoneyView>('expenses');
  // Expenses saved offline get their exchange rate once we are online.
  useFillPendingRates(trip.expenses, trip.baseCurrency);

  const tabs = tabsOf(trip);
  // It opens on the plan, or on the money when there is no plan.
  const first = tabs.find((key) => key !== 'people') ?? 'people';
  const tab = picked && tabs.includes(picked) ? picked : first;

  const newIds = new Set(unread.map((row) => row.id));
  const newOf = (kind: UnreadKind) => unread.filter((row) => row.kind === kind);
  // These have no page of their own, so looking at the list is opening them.
  const listed = tab === 'people' ? 'person' : tab === 'money' && moneyView === 'balances' ? 'settlement' : null;
  useSeen(listed ? newOf(listed) : []);

  return (
    <View className="bg-background flex-1">
      <SafeAreaView edges={['top']} className="flex-1">
        <TripHeader trip={trip} hasNewPhotos={newOf('photo').length > 0} />

        {/* The map is the whole area and pans by itself, so it lives outside
            the scroll view the other tabs share. */}
        {tab === 'route' ? (
          <PartBoundary name="route map" fills>
            <TripRouteMap tripId={trip.id} items={trip.items} />
          </PartBoundary>
        ) : null}

        <ScrollView
          className={tab === 'route' ? 'hidden' : undefined}
          contentContainerClassName="gap-5.5 px-5 pb-6 pt-4.5"
        >
          {/* The key gives each tab its own, so one that broke does not hide the others. */}
          <PartBoundary key={tab} name={tab}>
            {tab === 'timeline' ? <TimelineTab trip={trip} newIds={newIds} /> : null}
            {tab === 'people' ? <PeopleTab trip={trip} /> : null}
            {tab === 'money' ? (
              <MoneyTab
                trip={trip}
                view={moneyView}
                newIds={newIds}
                newIn={{ expenses: newOf('expense').length > 0, balances: newOf('settlement').length > 0 }}
                onView={setMoneyView}
              />
            ) : null}
          </PartBoundary>
        </ScrollView>
      </SafeAreaView>

      {tab === 'money' ? (
        // The tab above it says that the money is not working.
        <ErrorBoundary name="money footer" fallback={() => null}>
          <MoneyFooter trip={trip} />
        </ErrorBoundary>
      ) : null}
      {tab === 'timeline' && !trip.lockedAt ? (
        // Floating add button (design canvas 1b).
        <Button
          size="fab"
          onPress={() => router.push(`/trip/${trip.id}/add`)}
          accessibilityLabel={t('Add to event')}
          className="absolute bottom-24 right-5"
          style={SHADOW.picture}
        >
          <Text>+</Text>
        </Button>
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
    </View>
  );
}
