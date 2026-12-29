import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { DashedButton } from '@/components/atoms/dashed-button';
import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { PageHeader } from '@/components/molecules/page-header';
import { DestinationSheet } from '@/components/organisms/trip/destination-sheet';
import { SortableStops } from '@/components/organisms/trip/sortable-stops';
import { SaveChangesDialog } from '@/components/organisms/trip/trip-confirm';
import { FormScreen } from '@/components/templates/form-screen';
import { TripScreen } from '@/components/templates/trip-screen';
import { saveStops, type FullTrip } from '@/db/queries/trip';
import type { NewDestination } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { trySave } from '@/lib/save';
import { changedStops, followOrder, moveTo, type Stop } from '@/lib/stops';
import { friendsOn } from '@/lib/trip-friends';

export default function EditDestinations() {
  return <TripScreen editsPlan>{(trip) => <DestinationsForm key={trip.id} trip={trip} />}</TripScreen>;
}

/** Add, change, remove and reorder. Nothing is saved until Save changes. */
function DestinationsForm({ trip }: { trip: FullTrip }) {
  const t = useT();
  // As they were on opening, to save only what you changed.
  const [before] = useState(trip.segments);
  const [stops, setStops] = useState<Stop[]>(before);
  // The one in the sheet, or 'new'.
  const [editing, setEditing] = useState<Stop | 'new' | null>(null);
  const [asking, setAsking] = useState(false);

  const current = editing === 'new' ? null : editing;
  const fitted = followOrder(stops);
  const { changed, removed } = changedStops(before, stops);
  const canSave = changed.length + removed.length > 0;

  const submit = ({ name, startDate = null, endDate = null }: NewDestination) => {
    const values = { name, startDate, endDate };
    setStops((list) =>
      current
        ? list.map((stop) => (stop.id === current.id ? { ...stop, ...values } : stop))
        : [...list, { id: newId(), ...values }]
    );
    setEditing(null);
  };

  const save = () => {
    if (trySave(() => saveStops(trip.id, before, stops))) router.back();
  };

  return (
    <>
      <FormScreen
        header={
          <PageHeader title={t('Destinations')} subtitle={trip.title} fallback={`/trip/${trip.id}/details`} />
        }
        contentClassName="gap-4 pb-8 pt-2"
        footer={
          <Button
            size="block"
            disabled={!canSave}
            onPress={() => (friendsOn(trip.people).length ? setAsking(true) : save())}
          >
            <Text>{t('Save changes')}</Text>
          </Button>
        }
      >
        <Text variant="muted">
          {stops.length
            ? t('Tap one to edit it. Drag the lines on the right to move it.')
            : t('A country, a city, or a single neighbourhood.')}
        </Text>

        {stops.length ? (
          <SortableStops
            stops={stops}
            onMove={(id, index) => setStops((list) => moveTo(list, id, index))}
            onPress={setEditing}
          />
        ) : null}

        <DashedButton label={t('+ Add destination')} onPress={() => setEditing('new')} />

        {fitted ? <FixDates onPress={() => setStops(fitted)} /> : null}

        {trip.items.length ? (
          <Text variant="caption" className="text-center">
            {t('Flights, stays and places keep their own dates.')}
          </Text>
        ) : null}
      </FormScreen>

      <DestinationSheet
        visible={editing !== null}
        initial={current}
        tripStart={trip.startDate}
        tripEnd={trip.endDate}
        suggestedStart={stops.at(-1)?.endDate}
        onSubmit={submit}
        onRemove={() => {
          setStops((list) => list.filter((stop) => stop.id !== current?.id));
          setEditing(null);
        }}
        onCancel={() => setEditing(null)}
      />
      <SaveChangesDialog
        visible={asking}
        name={trip.title}
        people={trip.people}
        onConfirm={save}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}

/** Offers new dates after a move, so they follow the order again. */
function FixDates({ onPress }: { onPress: () => void }) {
  const t = useT();
  return (
    <View className="bg-stay-muted flex-row items-center gap-3 rounded-2xl p-4">
      <Icon name="calendar-refresh-outline" size="2xl" color="stay" />
      <View className="flex-1 gap-0.5">
        <Text variant="bodySm" className="font-body-medium">
          {t('The dates do not follow this order')}
        </Text>
        <Text variant="caption" className="text-muted-foreground">
          {t('Each one keeps its nights.')}
        </Text>
      </View>
      <Button size="chip" onPress={onPress}>
        <Text>{t('Fix the dates')}</Text>
      </Button>
    </View>
  );
}
