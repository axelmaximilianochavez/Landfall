import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { AvatarStack } from '@/components/atoms/avatar';
import { BackButton } from '@/components/atoms/back-button';
import { NewDot } from '@/components/atoms/new-mark';
import { Text } from '@/components/atoms/text';
import type { FullTrip } from '@/db/queries/trip';
import { formatTripDates } from '@/lib/date';
import { featureOn } from '@/lib/features';
import { useT } from '@/lib/i18n';

/** The top of an event. Its name opens the details page. */
export function TripHeader({ trip, hasNewPhotos }: { trip: FullTrip; hasNewPhotos: boolean }) {
  const t = useT();
  return (
    <View className="border-border flex-row items-center gap-3 border-b px-5 pb-3 pt-2">
      <BackButton fallback="/dashboard" />
      <Pressable
        onPress={() => router.push(`/trip/${trip.id}/details`)}
        accessibilityRole="button"
        className="flex-1 gap-0.5 active:opacity-70"
      >
        <View className="flex-row items-baseline gap-2">
          <Text variant="h3" numberOfLines={1} className="shrink">
            {trip.title}
          </Text>
          <Text variant="caption">{t('Details')}</Text>
          {hasNewPhotos ? <NewDot className="self-center" /> : null}
        </View>
        <Text variant="caption">
          {formatTripDates(t, trip.startDate, trip.endDate)}
          {featureOn(trip, 'expenses') ? ` · ${t('totals in {currency}', { currency: trip.baseCurrency })}` : ''}
        </Text>
      </Pressable>
      <AvatarStack people={trip.people} size="sm" ringClassName="border-background" />
    </View>
  );
}
