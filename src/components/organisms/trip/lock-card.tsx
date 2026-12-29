import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { IconCircle } from '@/components/atoms/icon-circle';
import { Text } from '@/components/atoms/text';
import { TripConfirm } from '@/components/organisms/trip/trip-confirm';
import { setTripLock, type TripWithPeople } from '@/db/queries/trips';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { displayNameOf } from '@/lib/person';
import { trySave } from '@/lib/save';
import { isCreator, isMyTrip } from '@/lib/trip-friends';

/** Locks the plan, for the person who created the event. Friends only see it while it is locked. */
export function LockCard({ trip }: { trip: TripWithPeople }) {
  const t = useT();
  const [asking, setAsking] = useState(false);
  const locked = !!trip.lockedAt;
  const mine = isMyTrip(trip);
  const creator = trip.people.find((person) => isCreator(trip, person));

  if (!mine && !locked) return null;

  const confirm = () => {
    setAsking(false);
    if (trySave(() => setTripLock(trip.id, !locked))) haptics.done();
  };

  return (
    <View className="bg-card flex-row items-center gap-3.5 rounded-3xl p-4">
      <IconCircle icon={locked ? 'lock' : 'lock-open-variant-outline'} tint={locked ? 'stay' : 'plain'} />
      <View className="flex-1 gap-0.5">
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
        icon={locked ? 'ant:unlock' : 'ant:lock'}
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
