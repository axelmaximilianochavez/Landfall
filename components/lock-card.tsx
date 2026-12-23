import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useState } from 'react';
import { View } from 'react-native';

import { TripConfirm } from '@/components/trip-confirm';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { setTripLock, type TripWithPeople } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';
import { displayNameOf } from '@/lib/person';
import { useColors } from '@/lib/theme';
import { isCreator, isMyTrip } from '@/lib/trip-friends';
import { cn } from '@/lib/utils';

/** Locks the plan, for the person who created the trip. Friends only see it while it is locked. */
export function LockCard({ trip }: { trip: TripWithPeople }) {
  const t = useT();
  const colors = useColors();
  const [asking, setAsking] = useState(false);
  const locked = !!trip.lockedAt;
  const mine = isMyTrip(trip);
  const creator = trip.people.find((person) => isCreator(trip, person));

  if (!mine && !locked) return null;

  const confirm = () => {
    setTripLock(trip.id, !locked);
    setAsking(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
  };

  return (
    <View className="bg-card flex-row items-center gap-[14px] rounded-3xl p-4">
      <View
        className={cn('h-[44px] w-[44px] items-center justify-center rounded-full', locked ? 'bg-stay-muted' : 'bg-well')}
      >
        <MaterialCommunityIcons
          name={locked ? 'lock' : 'lock-open-variant-outline'}
          size={21}
          color={locked ? colors.stay : colors.foreground}
        />
      </View>
      <View className="flex-1 gap-[2px]">
        <Text variant="subtitle">{locked ? t('The plan is locked') : t('The plan is open')}</Text>
        <Text variant="caption">
          {!locked
            ? t('Lock it when everything is booked.')
            : mine
              ? t('Only you can unlock it.')
              : t('Only {name} can unlock it.', { name: creator ? displayNameOf(creator) : t('Someone') })}
        </Text>
      </View>
      {mine ? (
        <Button variant={locked ? 'outline' : 'default'} size="chip" onPress={() => setAsking(true)}>
          <Text>{locked ? t('Unlock') : t('Lock')}</Text>
        </Button>
      ) : null}

      <TripConfirm
        visible={asking}
        people={trip.people}
        action="change"
        icon={locked ? 'unlock' : 'lock'}
        title={locked ? t('Unlock the plan?') : t('Lock the plan?')}
        message={
          locked
            ? t('Everyone in the event can change it again.')
            : t('Nobody can change the flights, stays, places, destinations or album until you unlock it. Expenses, payments and photos still work.')
        }
        confirmLabel={locked ? t('Unlock') : t('Lock')}
        cancelLabel={t('Cancel')}
        onConfirm={confirm}
        onCancel={() => setAsking(false)}
      />
    </View>
  );
}
