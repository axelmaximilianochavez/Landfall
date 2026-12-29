import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AvatarStack } from '@/components/atoms/avatar';
import { Icon } from '@/components/atoms/icon';
import { NewCount } from '@/components/atoms/new-mark';
import { Bone, Skeleton, TextBone } from '@/components/atoms/skeleton';
import { Text } from '@/components/atoms/text';
import type { TripWithPeople } from '@/db/queries/trips';
import { countdownLabel, formatTripDates } from '@/lib/date';
import { kindLook } from '@/lib/features';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { isMyTrip } from '@/lib/trip-friends';

/** One event on the home screen. Hold your own one to delete it. */
export function TripCard({
  trip,
  newCount,
  onLongPress,
}: {
  trip: TripWithPeople;
  newCount: number;
  onLongPress: () => void;
}) {
  const t = useT();
  const look = kindLook(trip.kind);
  const countdown = countdownLabel(t, trip.startDate);
  const count = trip.people.length;
  const canDelete = isMyTrip(trip);

  return (
    <Pressable
      onPress={() => router.push(`/trip/${trip.id}`)}
      onLongPress={() => {
        // On a friend's event, holding does nothing.
        if (!canDelete) return;
        // The dialog takes a beat to show, so the buzz says the press was felt.
        haptics.press();
        onLongPress();
      }}
      delayLongPress={1000}
      accessibilityRole="button"
      accessibilityHint={canDelete ? t('Long press to delete this event') : undefined}
      className="bg-card gap-4 rounded-3xl p-4.5 active:opacity-90"
    >
      <View className="flex-row items-start justify-between gap-3">
        <View className="flex-1 gap-1.25">
          <View className="flex-row items-center gap-1.5">
            <Icon name={look.icon} size="sm" color={countdown ? 'place' : 'subtle'} />
            <Text variant="eyebrow" className={countdown ? 'text-place' : undefined}>
              {countdown ?? t(look.label).toUpperCase()}
            </Text>
          </View>
          <Text variant="h2">{trip.title}</Text>
          <Text variant="muted">
            {formatTripDates(t, trip.startDate, trip.endDate)}
            {count > 1 ? ` · ${t('{n} people', { n: count })}` : ''}
          </Text>
        </View>
        <AvatarStack people={trip.people} />
      </View>
      <NewCount count={newCount} className="absolute -right-1.5 -top-1.75" />
    </Pressable>
  );
}

/** The shape of a TripCard. */
export function TripCardSkeleton() {
  return (
    <View className="bg-card rounded-3xl p-4.5">
      <Skeleton>
        <View className="flex-row items-start justify-between gap-3">
          <View className="flex-1 gap-1.25">
            <TextBone variant="eyebrow" chars={16} />
            <TextBone variant="h2" chars={11} />
            <TextBone variant="muted" chars={24} />
          </View>
          <Bone className="h-8 w-14 rounded-full" />
        </View>
      </Skeleton>
    </View>
  );
}
