import { ScrollView, View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { DetailList } from '@/components/molecules/detail-list';
import { PartBoundary } from '@/components/molecules/part-boundary';
import { PersonChip } from '@/components/molecules/person-avatar';
import { PlaceMap } from '@/components/molecules/place-map';
import { FlightRouteMap } from '@/components/organisms/item/flight-route-map';
import { ItemHeader } from '@/components/organisms/item/item-header';
import { ItemPhotos } from '@/components/organisms/item/item-photos';
import { WeatherCard } from '@/components/organisms/item/weather-card';
import type { FullTrip, TimelineItem } from '@/db/queries/trip';
import type { ItemKind } from '@/db/schema';
import { useFlightRefresh } from '@/hooks/use-flight-refresh';
import { formatClock, toISODate } from '@/lib/date';
import { featureOn } from '@/lib/features';
import { useT, type Label, type T } from '@/lib/i18n';
import { distanceOf, flightStatus, joinFacts } from '@/lib/item-text';
import { formatInBase } from '@/lib/money';
import { openPlace, searchMaps } from '@/lib/open-link';
import { displayNameOf } from '@/lib/person';
import { pinOf } from '@/lib/pin';
import { formatDayLabel } from '@/lib/timeline';

const PEOPLE_TITLE: Record<ItemKind, Label> = {
  flight: 'ON THIS FLIGHT',
  transport: 'ON THIS TRAIN',
  lodging: 'STAYING HERE',
  activity: "WHO'S GOING",
};

/** One thing on the timeline in full: a flight, a train, a stay or a place. */
export function ItemDetail({ trip, item }: { trip: FullTrip; item: TimelineItem }) {
  const { details } = item;
  const flight = details?.kind === 'flight' ? details : null;
  // Somewhere you stand and take pictures. A flight or a train is not.
  const isPlace = !flight && details?.kind !== 'transport';
  const pin = isPlace ? pinOf(item.fromPlace) : null;
  const { canRefresh, refreshing, problem, refresh } = useFlightRefresh(item);

  const openMaps = () => {
    // A pin opens the exact place. Words could land on the wrong "Starbucks".
    if (pin) openPlace(pin);
    else searchMaps((details && 'address' in details && details.address) || item.title);
  };

  return (
    <View className="bg-background flex-1">
      <ScrollView contentContainerClassName="pb-8">
        <ItemHeader
          trip={trip}
          item={item}
          onMaps={isPlace ? openMaps : undefined}
          onRefresh={canRefresh ? refresh : undefined}
          refreshing={refreshing}
        />

        <View className="gap-4 px-5 pt-4">
          {pin ? (
            <>
              <PlaceMap lat={pin.lat} lng={pin.lng} onPress={openMaps} />
              {/* A stay's day is its check-in. No date means "right now". */}
              <WeatherCard lat={pin.lat} lng={pin.lng} date={item.startAt ? toISODate(item.startAt) : null} />
            </>
          ) : null}
          {flight?.fromLat != null && flight.fromLon != null && flight.toLat != null && flight.toLon != null ? (
            <PartBoundary name="flight map">
              <FlightRouteMap
                from={{ latitude: flight.fromLat, longitude: flight.fromLon }}
                to={{ latitude: flight.toLat, longitude: flight.toLon }}
                fromLabel={flight.from}
                toLabel={flight.to}
              />
            </PartBoundary>
          ) : null}
          {problem ? <Text variant="error">{problem}</Text> : null}

          <Facts trip={trip} item={item} />
          <PeopleOnIt trip={trip} item={item} />
          {item.notes ? <Text variant="hand">{item.notes}</Text> : null}

          {isPlace && featureOn(trip, 'photos') ? (
            <PartBoundary name="photos">
              <ItemPhotos tripId={trip.id} itemId={item.id} kind={item.kind} people={trip.people} />
            </PartBoundary>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

type Props = { trip: FullTrip; item: TimelineItem };

/** Everything known about it that the header does not say. Empty lines are left out. */
function Facts({ trip, item }: Props) {
  const t = useT();
  const { details, startAt, isAllDay } = item;
  const flight = details?.kind === 'flight' ? details : null;
  const train = details?.kind === 'transport' ? details : null;
  const stay = details?.kind === 'lodging' ? details : null;
  const place = details?.kind === 'activity' ? details : null;

  return (
    <DetailList
      details={[
        { label: t('Line'), value: train?.operator },
        { label: t('Gate'), value: flight?.gate },
        { label: t('Car'), value: train?.car },
        { label: t('Seat'), value: (flight ?? train)?.seat },
        { label: t('Room'), value: stay?.room },
        { label: t('Phone'), value: stay?.phone },
        { label: t('Opens'), value: place?.openingHours },
        { label: t('Link'), value: place?.url?.replace(/^https?:\/\/(www\.)?/i, '') },
        { label: t('Airline'), value: flight?.airline },
        { label: t('Aircraft'), value: flight?.aircraft },
        { label: t('Distance'), value: flight && distanceOf(flight) },
        { label: t('Status'), value: flight?.liveStatus && flightStatus(t, flight.liveStatus) },
        {
          label: t('On the timeline'),
          value:
            item.kind === 'activity' && startAt
              ? joinFacts(formatDayLabel(t, toISODate(startAt)), !isAllDay && formatClock(startAt))
              : null,
        },
        { label: t('Confirmation'), value: (flight ?? train ?? stay)?.confirmationCode },
        { label: item.kind === 'activity' ? t('Logged here') : t('Cost'), value: costOf(t, trip, item) },
      ]}
    />
  );
}

/** What it cost and who paid, from the expense linked to it on the Money tab. */
function costOf(t: T, trip: FullTrip, item: TimelineItem): string | null {
  const expense = trip.expenses.find((other) => other.itemId === item.id);
  if (!expense) return item.kind === 'activity' && featureOn(trip, 'expenses') ? t('Nothing yet') : null;
  const payer = trip.people.find((person) => person.id === expense.paidByPersonId);
  return joinFacts(
    formatInBase(t, expense, trip.baseCurrency),
    payer && (payer.isSelf ? t('you paid') : t('{name} paid', { name: displayNameOf(payer) }))
  );
}

function PeopleOnIt({ trip, item }: Props) {
  const t = useT();
  const onIt = trip.people
    .map((person, index) => ({ person, index }))
    .filter(({ person }) => item.people.some((link) => link.personId === person.id));
  if (!onIt.length) return null;
  return (
    <View className="gap-2">
      <Text variant="eyebrow">{t(PEOPLE_TITLE[item.kind])}</Text>
      <View className="flex-row flex-wrap gap-2">
        {onIt.map(({ person, index }) => (
          <PersonChip key={person.id} person={person} index={index} />
        ))}
      </View>
    </View>
  );
}
