import { useState } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { PartBoundary } from '@/components/molecules/part-boundary';
import { AccountView } from '@/components/organisms/account/account-view';
import { SettingsView } from '@/components/organisms/account/settings-view';
import { HomeTabBar, type HomeTab } from '@/components/organisms/home/home-tab-bar';
import { TripsBackdrop } from '@/components/organisms/home/trips-backdrop';
import { TripsList } from '@/components/organisms/home/trips-list';
import { useTrips } from '@/db/queries/trips';

/** The home screen: your events, your account and the settings. */
export default function Dashboard() {
  const [tab, setTab] = useState<HomeTab>('trips');
  // Read here, so the list is ready when you come back to its tab.
  const { data: trips, loading, error } = useTrips();
  return (
    <View className="bg-background flex-1">
      <View className="flex-1">
        {tab === 'trips' ? <TripsBackdrop /> : null}
        <SafeAreaView edges={['top']} className="flex-1">
          {/* The key gives each tab its own, so one that broke does not hide the others. */}
          <PartBoundary key={tab} name={tab} fills>
            {tab === 'trips' ? <TripsList trips={trips} loading={loading} error={error} /> : null}
            {tab === 'account' ? <AccountView /> : null}
            {tab === 'settings' ? <SettingsView /> : null}
          </PartBoundary>
        </SafeAreaView>
      </View>
      <HomeTabBar active={tab} onChange={setTab} />
    </View>
  );
}
