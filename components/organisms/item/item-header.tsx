import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { TopoBackdrop } from '@/components/atoms/topo-backdrop';
import { InkHeader } from '@/components/molecules/ink-header';
import type { FullTrip, TimelineItem } from '@/db/queries/trip';
import type { ItemDetails } from '@/db/schema';
import { formatClock, formatDayMonth, toISODate } from '@/lib/date';
import { featureOn } from '@/lib/features';
import { flightStatus } from '@/lib/flight-lookup';
import { plural, useT } from '@/lib/i18n';
import {
  codeOf,
  durationOf,
  flightAirports,
  flightFacts,
  joinFacts,
  nightsOf,
  type FlightDetails,
} from '@/lib/item-text';
import { openLink } from '@/lib/open-link';
import { formatDayLabel, formatItemTime } from '@/lib/timeline';
import { ITEM_LOOK } from '@/theme/looks';

type TransitDetails = Extract<ItemDetails, { kind: 'flight' | 'transport' }>;

/**
 * The top of an item, dark like a ticket. A place gets a light one that looks
 * like a map, as in the design.
 */
export function ItemHeader({
  trip,
  item,
  onMaps,
  onRefresh,
  refreshing,
}: {
  trip: FullTrip;
  item: TimelineItem;
  /** Missing for a flight or a train: there is no one place to open. */
  onMaps?: () => void;
  onRefresh?: () => void;
  refreshing: boolean;
}) {
  const t = useT();
  const { details, kind } = item;
  const onMap = kind === 'activity';
  const locked = !!trip.lockedAt;
  const look = ITEM_LOOK[kind];
  const nights = nightsOf(item);
  const link = details?.kind === 'activity' ? details.url : undefined;

  return (
    <InkHeader
      fallback={`/trip/${trip.id}`}
      onMap={onMap}
      backdrop={onMap ? <MapBackdrop /> : null}
      className="pb-5"
      label={
        <Text variant="monoMd" className={look.text}>
          {joinFacts(t(look.label), nights ? plural(t, nights, '1 NIGHT', '{n} NIGHTS') : codeOf(details))}
        </Text>
      }
      action={{
        icon: locked ? 'ant:lock' : 'ant:ellipsis',
        label: locked ? t('The plan is locked') : t('Edit'),
        disabled: locked,
        onPress: () => router.push(`/trip/${trip.id}/edit/${item.id}`),
      }}
    >
      {details?.kind === 'flight' || details?.kind === 'transport' ? (
        <TransitTimes item={item} details={details} />
      ) : kind === 'lodging' ? (
        <StayDates item={item} />
      ) : (
        <PlaceTitle item={item} onInk={!onMap} />
      )}
      {details?.kind === 'flight' && details.lookedUpAt ? <FlightLines flight={details} /> : null}

      <View className="mt-4 flex-row gap-2">
        {onMaps ? (
          <Button variant={onMap ? 'default' : 'onInk'} size="round" onPress={onMaps}>
            <Text>{t('Open in Maps')}</Text>
          </Button>
        ) : null}
        {link ? (
          <Button variant="outline" size="round" role="link" onPress={() => openLink(link)}>
            <Text>{t('Website')}</Text>
          </Button>
        ) : null}
        {onRefresh ? (
          <Button variant="onInk" size="round" onPress={onRefresh} disabled={refreshing}>
            <Text>{refreshing ? t('Checking…') : t('Refresh')}</Text>
          </Button>
        ) : null}
        {featureOn(trip, 'expenses') && !trip.expenses.some((expense) => expense.itemId === item.id) ? (
          <Button
            variant={onMap ? 'outline' : 'glass'}
            size="round"
            onPress={() => router.push(`/trip/${trip.id}/expense/new`)}
          >
            <Text>{t('Add expense')}</Text>
          </Button>
        ) : null}
      </View>
    </InkHeader>
  );
}

/** Lines like a paper map, with a pin on it. */
function MapBackdrop() {
  return (
    <>
      <TopoBackdrop />
      <View className="absolute right-8 top-20 h-4.5 w-4.5 items-center justify-center">
        <View className="bg-place/25 absolute h-7.5 w-7.5 rounded-full" />
        <View className="bg-place border-background h-3.75 w-3.75 rounded-full border-2" />
      </View>
    </>
  );
}

/** When it leaves and when it arrives: the point of a flight. */
function TransitTimes({ item, details }: { item: TimelineItem; details: TransitDetails }) {
  const t = useT();
  const duration = durationOf(t, item);
  const stop = (place?: string, terminal?: string) =>
    joinFacts(place, terminal && t('Terminal {terminal}', { terminal })).toUpperCase();

  return (
    <View className="flex-row items-center justify-between gap-3">
      <View className="gap-0.5">
        <Text variant="code" className="text-ink-foreground">
          {formatItemTime(item)}
        </Text>
        <Text variant="eyebrow" className="text-ink-muted">
          {stop(details.from, details.departureTerminal)}
        </Text>
      </View>
      <View className="flex-1 items-center gap-1">
        {duration ? (
          <Text variant="eyebrow" className="text-ink-subtle">
            {duration}
          </Text>
        ) : null}
        <View className="h-px w-full bg-white/20" />
      </View>
      <View className="items-end gap-0.5">
        <Text variant="code" className="text-ink-foreground">
          {item.endAt ? formatClock(item.endAt) : '—'}
        </Text>
        <Text variant="eyebrow" className="text-ink-muted">
          {stop(details.to, details.arrivalTerminal)}
        </Text>
      </View>
    </View>
  );
}

function StayDates({ item }: { item: TimelineItem }) {
  const t = useT();
  const { startAt, endAt, isAllDay } = item;
  return (
    <View className="gap-4">
      <PlaceTitle item={item} onInk />
      <View className="gap-3">
        {startAt ? (
          <StayDate
            label={t('CHECK IN')}
            when={joinFacts(formatDayMonth(t, toISODate(startAt)), !isAllDay && formatClock(startAt))}
          />
        ) : null}
        {endAt ? (
          <StayDate
            label={t('CHECK OUT')}
            when={joinFacts(formatDayMonth(t, toISODate(endAt)), formatClock(endAt))}
          />
        ) : null}
      </View>
    </View>
  );
}

function StayDate({ label, when }: { label: string; when: string }) {
  return (
    <View className="gap-0.5">
      <Text variant="eyebrow" className="text-ink-subtle">
        {label}
      </Text>
      <View className="flex-row items-center gap-3">
        <Text variant="metricMd" className="text-ink-foreground">
          {when}
        </Text>
        <View className="h-px flex-1 bg-white/20" />
      </View>
    </View>
  );
}

/** The name, the address and the day. A stay shows its days on their own, below. */
function PlaceTitle({ item, onInk }: { item: TimelineItem; onInk: boolean }) {
  const t = useT();
  const { details, kind, startAt, isAllDay } = item;
  const muted = onInk ? 'text-ink-muted' : 'text-muted-foreground';
  const address = details && 'address' in details ? details.address : null;
  return (
    <View className="gap-1.5">
      <Text variant="h1" className={onInk ? 'text-ink-foreground' : undefined}>
        {item.title}
      </Text>
      {address ? (
        <Text variant="body" className={muted}>
          {address}
        </Text>
      ) : null}
      {kind === 'lodging' ? null : (
        <Text variant="eyebrow" className={muted}>
          {startAt
            ? joinFacts(formatDayLabel(t, toISODate(startAt)), !isAllDay && formatItemTime(item))
            : t('NO DATE YET')}
        </Text>
      )}
    </View>
  );
}

/** What the lookup found: the airports, the plane, and today's changes. */
function FlightLines({ flight }: { flight: FlightDetails }) {
  const t = useT();
  const { revisedDeparture, revisedArrival, liveStatus } = flight;
  // Only what moved. The planned time next to "Now" would read as a delay
  // that has not happened.
  const moved = joinFacts(
    revisedDeparture && t('departs {time}', { time: revisedDeparture }),
    revisedArrival && t('arrives {time}', { time: revisedArrival })
  );
  const now = joinFacts(moved, liveStatus && flightStatus(t, liveStatus));
  return (
    <View className="mt-3 gap-1.5">
      <Text variant="bodySm" className="text-ink-muted">
        {flightAirports(flight, flight.from, flight.to)}
      </Text>
      <Text variant="eyebrow" className="text-ink-subtle">
        {flightFacts(t, flight).toUpperCase()}
      </Text>
      {now ? (
        <Text variant="bodySm" className={moved ? 'text-place' : 'text-ink-subtle'}>
          {now}
        </Text>
      ) : null}
    </View>
  );
}
