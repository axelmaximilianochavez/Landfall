import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AccountView } from '@/components/account-view';
import { HomeTabBar, type HomeTab } from '@/components/home-tab-bar';
import { InboxButton } from '@/components/inbox-button';
import { AvatarStack } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { TripConfirm } from '@/components/trip-confirm';
import { TripsBackdrop } from '@/components/trips-backdrop';
import { LandfallLogo } from '@/components/landfall-logo';
import { SettingsView } from '@/components/settings-view';
import { NewCount } from '@/components/ui/new-mark';
import { Text } from '@/components/ui/text';
import { deleteTrip, useTrips, type TripWithPeople } from '@/db/queries/trips';
import { useUnread } from '@/db/queries/unread';
import { countdownLabel, formatTripDates } from '@/lib/date';
import { kindLook } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { isMyTrip } from '@/lib/trip-friends';

function TripCard({
  trip,
  newCount,
  onLongPress,
}: {
  trip: TripWithPeople;
  newCount: number;
  onLongPress: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const look = kindLook(trip.kind);
  const countdown = countdownLabel(t, trip.startDate);
  const names = trip.people.map((p) => p.displayName);
  const canDelete = isMyTrip(trip);

  return (
    <Pressable
      onPress={() => router.push(`/trip/${trip.id}`)}
      onLongPress={() => {
        // On a friend's trip, holding does nothing.
        if (!canDelete) return;
        // The buzz is the only signal the press registered — the dialog takes
        // a beat to fade in behind it.
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        onLongPress();
      }}
      delayLongPress={1000}
      accessibilityRole="button"
      accessibilityHint={canDelete ? t('Long press to delete this event') : undefined}
      className="bg-card gap-4 rounded-3xl p-[18px] active:opacity-90"
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-[5px]">
          <View className="flex-row items-center gap-[6px]">
            <MaterialCommunityIcons name={look.icon} size={13} color={countdown ? colors.place : colors.subtle} />
            <Text variant="monoSm" className={countdown ? 'text-place' : undefined}>
              {countdown ?? t(look.label).toUpperCase()}
            </Text>
          </View>
          <Text variant="h2">{trip.title}</Text>
          <Text variant="bodySm" className="text-muted-foreground">
            {formatTripDates(t, trip.startDate, trip.endDate)}
            {names.length > 1 ? ` · ${t('{n} people', { n: names.length })}` : ''}
          </Text>
        </View>
        <AvatarStack
          people={trip.people.map((p) => ({ name: p.displayName, photo: p.avatarUri }))}
          size={32}
        />
      </View>
      <NewCount count={newCount} className="absolute -right-[6px] -top-[7px]" />
    </Pressable>
  );
}

function TripsList({
  trips,
  error,
  onLongPress,
}: {
  trips: TripWithPeople[];
  error?: Error;
  onLongPress: (trip: TripWithPeople) => void;
}) {
  const t = useT();
  const unread = useUnread();
  return (
    <FlatList
      data={trips}
      extraData={unread}
      keyExtractor={(trip) => trip.id}
      contentContainerClassName="gap-[18px] px-5 pb-7 pt-6"
      ListHeaderComponent={
        <View className="mb-[18px] flex-row items-center justify-between gap-4">
          <Text variant="display" className="shrink">
            {t('Your events')}
          </Text>
          <View className="flex-row items-center gap-3">
            <InboxButton />
            <Button size="sm" className="rounded-[12px]" onPress={() => router.push('/trip/new')}>
              <Text className="text-[14px]">{t('New event')}</Text>
            </Button>
          </View>
        </View>
      }
      ListEmptyComponent={
        error ? (
          <View className="bg-card items-center gap-3 rounded-lg p-8">
            <Text variant="title">{t('Something went wrong')}</Text>
            <Text variant="bodySm" className="text-muted-foreground text-center">
              {error.message}
            </Text>
          </View>
        ) : (
          // Empty state from the design canvas (artboard 1b).
          <View className="bg-card items-center gap-3 rounded-lg px-6 py-[34px]">
            <View className="opacity-35">
              <LandfallLogo size={40} />
            </View>
            <Text variant="title">{t('No events yet')}</Text>
            <Text
              variant="bodySm"
              className="text-muted-foreground max-w-[220px] text-center leading-[19px]"
            >
              {t('A trip, a day with friends, a dinner: plan it, split the costs and keep the photos together.')}
            </Text>
            <Button
              className="mt-1 rounded-[12px] px-[22px] py-3"
              onPress={() => router.push('/trip/new')}
            >
              <Text className="text-[14px]">{t('Create your first event')}</Text>
            </Button>
            <Button
              variant="outline"
              className="rounded-[12px] px-[22px] py-3"
              onPress={() => router.push('/join')}
            >
              <Text className="text-[14px]">{t("Join a friend's event")}</Text>
            </Button>
          </View>
        )
      }
      renderItem={({ item }) => (
        <TripCard
          trip={item}
          newCount={unread.filter((row) => row.tripId === item.id).length}
          onLongPress={() => onLongPress(item)}
        />
      )}
    />
  );
}

export default function Dashboard() {
  const t = useT();
  const { data: trips, error } = useTrips();
  // Trip awaiting delete confirmation, or null when no dialog is open.
  const [pendingDelete, setPendingDelete] = useState<TripWithPeople | null>(null);
  const [tab, setTab] = useState<HomeTab>('trips');

  return (
    <View className="bg-background flex-1">
      <View className="flex-1">
        {tab === 'trips' ? <TripsBackdrop /> : null}
        <SafeAreaView edges={['top']} className="flex-1">
          {tab === 'trips' ? (
            <TripsList trips={trips} error={error} onLongPress={setPendingDelete} />
          ) : tab === 'account' ? (
            <AccountView />
          ) : (
            <SettingsView />
          )}
        </SafeAreaView>
      </View>

      <HomeTabBar active={tab} onChange={setTab} />

      <TripConfirm
        visible={!!pendingDelete}
        people={pendingDelete?.people ?? []}
        title={t('Delete {name}?', { name: pendingDelete?.title ?? t('this event') })}
        message={t('Every flight, stay, place, expense and photo in it goes too. This cannot be undone.')}
        confirmLabel={t('Delete event')}
        cancelLabel={t('Keep it')}
        onCancel={() => setPendingDelete(null)}
        onConfirm={() => {
          if (pendingDelete) deleteTrip(pendingDelete.id);
          setPendingDelete(null);
        }}
      />
    </View>
  );
}
