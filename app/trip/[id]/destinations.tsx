import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { DestinationSheet } from '@/components/destination-sheet';
import { FormFallback, LockedFallback } from '@/components/item-form-fallback';
import { SortableStops } from '@/components/sortable-stops';
import { SaveChangesDialog } from '@/components/trip-confirm';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { saveStops, useTrip, type FullTrip } from '@/db/queries/trip';
import type { NewDestination } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { changedStops, followOrder, moveTo, type Stop } from '@/lib/stops';
import { useColors } from '@/lib/theme';
import { friendsOn } from '@/lib/trip-friends';

export default function EditDestinations() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);
  if (!trip) return <FormFallback error={error} />;
  if (trip.lockedAt) return <LockedFallback />;
  return <DestinationsForm key={trip.id} trip={trip} />;
}

/** Add, change, remove and reorder. Nothing is saved until Save changes. */
function DestinationsForm({ trip }: { trip: FullTrip }) {
  const t = useT();
  const colors = useColors();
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
    saveStops(trip.id, before, stops);
    router.back();
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} className="bg-background flex-1">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <BackButton fallback={`/trip/${trip.id}/details`} />
        <View className="flex-1 gap-[2px]">
          <Text variant="h3">{t('Destinations')}</Text>
          <Text variant="caption" numberOfLines={1}>
            {trip.title}
          </Text>
        </View>
      </View>

      <ScrollView contentContainerClassName="gap-4 px-5 pb-8 pt-2">
        <Text variant="bodySm" className="text-muted-foreground">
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

        <Pressable
          onPress={() => setEditing('new')}
          accessibilityRole="button"
          className="border-input items-center rounded-2xl border border-dashed px-4 py-[16px] active:opacity-70"
        >
          <Text className="font-body-medium text-muted-foreground text-[14px]">{t('+ Add destination')}</Text>
        </Pressable>

        {fitted ? (
          <View className="bg-stay-muted flex-row items-center gap-3 rounded-2xl p-4">
            <MaterialCommunityIcons name="calendar-refresh-outline" size={22} color={colors.stay} />
            <View className="flex-1 gap-[2px]">
              <Text variant="bodySm" className="font-body-medium">
                {t('The dates do not follow this order')}
              </Text>
              <Text variant="caption" className="text-muted-foreground">
                {t('Each one keeps its nights.')}
              </Text>
            </View>
            <Button size="chip" onPress={() => setStops(fitted)}>
              <Text>{t('Fix the dates')}</Text>
            </Button>
          </View>
        ) : null}

        {trip.items.length ? (
          <Text variant="caption" className="text-center">
            {t('Flights, stays and places keep their own dates.')}
          </Text>
        ) : null}
      </ScrollView>

      <View className="border-border border-t px-5 pb-4 pt-3">
        <Button
          size="block"
          disabled={!canSave}
          onPress={() => (friendsOn(trip.people).length ? setAsking(true) : save())}
        >
          <Text>{t('Save changes')}</Text>
        </Button>
      </View>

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
    </SafeAreaView>
  );
}
