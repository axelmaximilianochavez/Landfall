import { MaterialCommunityIcons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AlbumCard } from '@/components/album-card';
import { FeatureRows } from '@/components/feature-rows';
import { FormFallback } from '@/components/item-form-fallback';
import { ItemPhotos } from '@/components/item-photos';
import { LockCard } from '@/components/lock-card';
import { StopNumber, StopText } from '@/components/stop-row';
import { TripPass } from '@/components/trip-pass';
import { PersonAvatar } from '@/components/ui/avatar-stack';
import { BackButton } from '@/components/ui/back-button';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useTrip, type FullTrip } from '@/db/queries/trip';
import type { Segment } from '@/db/schema';
import { useSeen, useUnread } from '@/db/queries/unread';
import { featureOn } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { isCreator } from '@/lib/trip-friends';
import { cn } from '@/lib/utils';

/** About the event itself. Opens from its name at the top of the event. */
export default function TripDetails() {
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);
  // The event's own photos are on this page.
  useSeen(useUnread(id).filter((row) => row.kind === 'photo'));

  if (!trip) return <FormFallback error={error} />;
  const locked = !!trip.lockedAt;
  const timeline = featureOn(trip, 'timeline');
  const photos = featureOn(trip, 'photos');
  // With a timeline, photos go on its stays and places.
  const ownPhotos = photos && (!timeline || trip.photos.some((photo) => !photo.itemId));
  const destinations = trip.segments.length > 0 || (trip.kind === 'trip' && timeline && !locked);
  const editDestinations = () => router.push(`/trip/${trip.id}/destinations`);
  return (
    <SafeAreaView edges={['top']} className="bg-background flex-1">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <BackButton fallback={`/trip/${trip.id}`} />
        <Text variant="h3">{t('Details')}</Text>
      </View>
      <ScrollView contentContainerClassName="gap-7 px-5 pb-10 pt-1">
        <TripPass trip={trip} />
        {timeline || locked ? <LockCard trip={trip} /> : null}
        {photos && (trip.albumUrl || !locked) ? <AlbumCard trip={trip} /> : null}
        {ownPhotos ? (
          <Section title={t('Photos')}>
            <ItemPhotos tripId={trip.id} itemId={null} kind={null} people={trip.people} />
          </Section>
        ) : null}
        {destinations ? (
          <Section
            title={t('Destinations')}
            action={
              trip.segments.length && !locked ? (
                <Button variant="pill" size="chip" onPress={editDestinations}>
                  <Text>{t('Edit')}</Text>
                </Button>
              ) : null
            }
          >
            {trip.segments.length ? (
              <Stops segments={trip.segments} />
            ) : (
              <Pressable
                onPress={editDestinations}
                accessibilityRole="button"
                className="border-input items-center rounded-3xl border border-dashed px-4 py-5 active:opacity-70"
              >
                <Text className="font-body-medium text-muted-foreground text-[14px]">{t('+ Add destination')}</Text>
              </Pressable>
            )}
          </Section>
        ) : null}
        <Section title={t('People')}>
          <Travellers trip={trip} />
        </Section>
        {locked ? null : (
          <Section title={t('What this event uses')}>
            <FeatureRows trip={trip} />
          </Section>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <View className="gap-3">
      <View className="flex-row items-center justify-between">
        <Text variant="h2">{title}</Text>
        {action}
      </View>
      {children}
    </View>
  );
}

/** The destinations in visiting order, joined by a line down to the last one. */
function Stops({ segments }: { segments: Segment[] }) {
  return (
    <View className="bg-card rounded-3xl px-5 py-2">
      {segments.map((segment, index) => {
        const last = index === segments.length - 1;
        return (
          <View key={segment.id} className="flex-row gap-4">
            <View className="items-center">
              <View className={cn('w-[2px] flex-1', index > 0 && 'bg-border')} />
              <StopNumber index={index} last={last} />
              <View className={cn('w-[2px] flex-1', !last && 'bg-border')} />
            </View>
            <View className="flex-1 flex-row items-center justify-between gap-3 py-[14px]">
              <StopText stop={segment} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Everyone on the trip, with a flag on the person who created it. */
function Travellers({ trip }: { trip: FullTrip }) {
  const t = useT();
  return (
    <View className="bg-card flex-row flex-wrap gap-y-4 rounded-3xl px-2 py-5">
      {trip.people.map((person, index) => {
        const creator = isCreator(trip, person);
        return (
          <View key={person.id} className="w-1/4 items-center gap-[7px] px-1">
            <View>
              <PersonAvatar
                index={index}
                initial={initialOfPerson(person)}
                photo={person.avatarUri}
                size={52}
                fontSize={19}
              />
              {creator ? (
                <View className="bg-place border-card absolute -bottom-[3px] -right-[5px] h-[23px] w-[23px] items-center justify-center rounded-full border-2">
                  <MaterialCommunityIcons name="flag-variant" size={11} color="#FFFFFF" />
                </View>
              ) : null}
            </View>
            <View className="w-full items-center gap-[1px]">
              <Text variant="bodySm" className="font-body-medium text-center" numberOfLines={1}>
                {displayNameOf(person)}
              </Text>
              {creator ? <Text variant="monoSm">{t('OWNER')}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
