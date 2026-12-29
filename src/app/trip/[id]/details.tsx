import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { DashedButton } from '@/components/atoms/dashed-button';
import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { PartBoundary } from '@/components/molecules/part-boundary';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import { Section } from '@/components/molecules/section';
import { ItemPhotos } from '@/components/organisms/item/item-photos';
import { AlbumCard } from '@/components/organisms/trip/album-card';
import { FeatureRows } from '@/components/organisms/trip/feature-rows';
import { LockCard } from '@/components/organisms/trip/lock-card';
import { StopNumber, StopText } from '@/components/organisms/trip/stop-row';
import { TripPass } from '@/components/organisms/trip/trip-pass';
import { Page } from '@/components/templates/page';
import { TripScreen } from '@/components/templates/trip-screen';
import type { FullTrip } from '@/db/queries/trip';
import type { Segment } from '@/db/schema';
import { featureOn } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { displayNameOf } from '@/lib/person';
import { isCreator } from '@/lib/trip-friends';
import { cn } from '@/lib/utils';

/** About the event itself. Opens from its name at the top of the event. */
export default function TripDetails() {
  // The event's own photos are on this page.
  return <TripScreen shows="photo">{(trip) => <Details trip={trip} />}</TripScreen>;
}

function Details({ trip }: { trip: FullTrip }) {
  const t = useT();
  const locked = !!trip.lockedAt;
  const timeline = featureOn(trip, 'timeline');
  const photos = featureOn(trip, 'photos');
  // With a timeline, photos go on its stays and places.
  const ownPhotos = photos && (!timeline || trip.photos.some((photo) => !photo.itemId));
  const hasStops = trip.segments.length > 0;
  const destinations = hasStops || (trip.kind === 'trip' && timeline && !locked);
  const editDestinations = () => router.push(`/trip/${trip.id}/destinations`);

  return (
    <Page title={t('Details')} fallback={`/trip/${trip.id}`} contentClassName="gap-7">
      <TripPass trip={trip} />
      {timeline || locked ? <LockCard trip={trip} /> : null}
      {photos && (trip.albumUrl || !locked) ? <AlbumCard trip={trip} /> : null}
      {ownPhotos ? (
        <Section big title={t('Photos')}>
          <PartBoundary name="photos">
            <ItemPhotos tripId={trip.id} itemId={null} kind={null} people={trip.people} />
          </PartBoundary>
        </Section>
      ) : null}
      {destinations ? (
        <Section
          big
          title={t('Destinations')}
          right={
            hasStops && !locked ? (
              <Button variant="pill" size="chip" onPress={editDestinations}>
                <Text>{t('Edit')}</Text>
              </Button>
            ) : null
          }
        >
          {hasStops ? (
            <Stops segments={trip.segments} />
          ) : (
            <DashedButton label={t('+ Add destination')} onPress={editDestinations} />
          )}
        </Section>
      ) : null}
      <Section big title={t('People')}>
        <Travellers trip={trip} />
      </Section>
      {locked ? null : (
        <Section big title={t('What this event uses')}>
          <FeatureRows trip={trip} />
        </Section>
      )}
    </Page>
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
              <View className={cn('w-0.5 flex-1', index > 0 && 'bg-border')} />
              <StopNumber index={index} last={last} />
              <View className={cn('w-0.5 flex-1', !last && 'bg-border')} />
            </View>
            <View className="flex-1 flex-row items-center justify-between gap-3 py-3.5">
              <StopText stop={segment} />
            </View>
          </View>
        );
      })}
    </View>
  );
}

/** Everyone on the event, with a flag on the person who created it. */
function Travellers({ trip }: { trip: FullTrip }) {
  const t = useT();
  return (
    <View className="bg-card flex-row flex-wrap gap-y-4 rounded-3xl px-2 py-5">
      {trip.people.map((person, index) => {
        const creator = isCreator(trip, person);
        return (
          <View key={person.id} className="w-1/4 items-center gap-1.75 px-1">
            <View>
              <PersonAvatar person={person} index={index} size="xl" />
              {creator ? (
                <View className="bg-place border-card absolute -bottom-0.75 -right-1.25 h-6 w-6 items-center justify-center rounded-full border-2">
                  <Icon name="flag-variant" size="xs" color="white" />
                </View>
              ) : null}
            </View>
            <View className="w-full items-center gap-px">
              <Text variant="bodySm" className="font-body-medium text-center" numberOfLines={1}>
                {displayNameOf(person)}
              </Text>
              {creator ? <Text variant="eyebrow">{t('OWNER')}</Text> : null}
            </View>
          </View>
        );
      })}
    </View>
  );
}
