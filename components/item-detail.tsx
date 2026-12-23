import { AntDesign } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Linking, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FlightRouteMap } from '@/components/flight-route-map';
import { InkStatusBar } from '@/components/ink-status-bar';
import { ItemPhotos } from '@/components/item-photos';
import { TopoBackdrop } from '@/components/topo-backdrop';
import { WeatherCard } from '@/components/weather-card';
import { PersonAvatar } from '@/components/ui/avatar-stack';
import { BackButton } from '@/components/ui/back-button';
import { DetailRow } from '@/components/ui/detail-row';
import { Text } from '@/components/ui/text';
import type { FullTrip, TimelineItem } from '@/db/queries/trip';
import { updateItemDetails } from '@/db/queries/trip';
import { formatDayMonth, formatDuration, formatMinutes, toISODate } from '@/lib/date';
import { countryFlag, flightStatus, lookupFlight } from '@/lib/flight-lookup';
import { plural, useT, type Label } from '@/lib/i18n';
import { formatInBase } from '@/lib/money';
import { mapsUrlFor, staticMapUrl } from '@/lib/places';
import { displayNameOf, initialOfPerson } from '@/lib/person';
import { useColors, useIsDark } from '@/lib/theme';
import { formatDayLabel, formatItemTime } from '@/lib/timeline';
import { featureOn } from '@/lib/features';
import { cn } from '@/lib/utils';

const KIND_LABEL: Record<TimelineItem['kind'], Label> = {
  flight: 'FLIGHT',
  transport: 'TRAIN',
  lodging: 'STAY',
  activity: 'PLACE',
};

const KIND_TINT = {
  flight: 'text-transit',
  transport: 'text-transit',
  lodging: 'text-stay',
  activity: 'text-place',
} as const;

/** '2 NIGHTS' for a stay, from check-in to check-out. */
function nightsBetween(from: Date, to: Date): number {
  return Math.max(1, Math.round((to.getTime() - from.getTime()) / 86_400_000));
}

function clock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Static map of a pinned place. Tapping it opens the place in Maps. */
function PlaceMap({ lat, lng, onPress }: { lat: number; lng: number; onPress: () => void }) {
  const t = useT();
  const uri = staticMapUrl(lat, lng, { width: 600, height: 300, isDark: useIsDark() });
  if (!uri) return null;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={t('Open in Maps')}
      className="bg-well overflow-hidden rounded-lg active:opacity-90"
    >
      {/* Each load of this image is billed, so it is cached on disk and
          only fetched again if the pin moves (the URL changes). */}
      <Image source={{ uri }} cachePolicy="disk" style={{ width: '100%', aspectRatio: 2 }} contentFit="cover" />
    </Pressable>
  );
}

export function ItemDetail({ trip, item }: { trip: FullTrip; item: TimelineItem }) {
  const t = useT();
  const colors = useColors();
  const [refreshing, setRefreshing] = useState(false);
  const [refreshError, setRefreshError] = useState<string | null>(null);
  const details = item.details;
  const transit = details?.kind === 'flight' || details?.kind === 'transport' ? details : null;
  const stay = details?.kind === 'lodging' || details?.kind === 'activity' ? details : null;

  const code =
    details?.kind === 'flight'
      ? details.flightNumber
      : details?.kind === 'transport'
        ? details.operator
        : null;

  // Cost comes from whatever expense was linked to this item on the Money tab.
  const expense = trip.expenses.find((candidate) => candidate.itemId === item.id);
  const hasExpenses = featureOn(trip, 'expenses');
  const payer = expense && trip.people.find((p) => p.id === expense.paidByPersonId);
  const onThis = item.people
    .map((link) => trip.people.find((p) => p.id === link.personId))
    .filter((p): p is NonNullable<typeof p> => !!p);

  /**
   * The API's block time wins over subtracting the two clock times.
   *
   * Departure and arrival are stored as local wall-clock at each airport, so
   * for anything crossing a timezone the subtraction is wrong — Tokyo 08:20 to
   * Singapore 14:35 looks like 6h 15m but is really 7h 15m.
   */
  const duration =
    formatMinutes(t, details?.kind === 'flight' ? (details.durationMinutes ?? null) : null) ??
    (item.startAt && item.endAt ? formatDuration(t, item.startAt, item.endAt) : null);
  const nights =
    item.kind === 'lodging' && item.startAt && item.endAt
      ? nightsBetween(item.startAt, item.endAt)
      : null;

  const headerSuffix =
    nights !== null ? plural(t, nights, '1 NIGHT', '{n} NIGHTS') : (code ?? null);

  /** Opens the platform's maps app on a place name. */
  const seatValue = transit?.seat ?? null;
  // A place has no times in its header, so it says when it happens here.
  const timelineValue =
    item.kind === 'activity' && item.startAt
      ? `${formatDayLabel(t, toISODate(item.startAt))}${item.isAllDay ? '' : ` · ${clock(item.startAt)}`}`
      : null;

  // A place gets a light, map-like header instead of the dark instrument one,
  // matching the design. No real map yet — the crosshatch stands in for it.
  const onMap = item.kind === 'activity';
  const headerText = onMap ? 'text-foreground' : 'text-ink-foreground';
  const headerMuted = onMap ? 'text-muted-foreground' : 'text-ink-muted';
  const circleBg = onMap ? 'bg-card' : 'bg-[#FFFFFF1F]';
  const chevron = onMap ? colors.foreground : colors.inkForeground;

  const flight = details?.kind === 'flight' ? details : null;

  /**
   * Re-checks the flight. Worth a manual tap rather than a fetch on render:
   * the free plan is rate limited, and the only volatile fields are the gate,
   * the terminal and today's delay.
   */
  const refreshFlight = async () => {
    if (!flight?.flightNumber || !item.startAt) return;
    setRefreshing(true);
    setRefreshError(null);
    const result = await lookupFlight(flight.flightNumber, toISODate(item.startAt));
    setRefreshing(false);

    if (!result.ok) {
      setRefreshError(result.message);
      return;
    }
    // Match the leg we already have so a return flight cannot overwrite it.
    const match =
      result.flights.find(
        (leg) => leg.fromIata === flight.from && leg.toIata === flight.to
      ) ?? result.flights[0];

    updateItemDetails(item.id, {
      ...flight,
      departureTerminal: match.fromTerminal ?? flight.departureTerminal,
      arrivalTerminal: match.toTerminal ?? flight.arrivalTerminal,
      gate: match.fromGate ?? flight.gate,
      liveStatus: match.status ?? undefined,
      revisedDeparture: match.departRevisedTime ?? undefined,
      revisedArrival: match.arriveRevisedTime ?? undefined,
      durationMinutes: match.durationMinutes ?? flight.durationMinutes,
      lookedUpAt: match.checkedAt,
    });
  };

  /**
   * Opens the platform's maps app. Offered for a stay or a place, where it
   * navigates you somewhere — not for a journey, where the route map above
   * already shows what there is to see.
   */
  // The pinned place from the address autocomplete, when there is one.
  const pin =
    !transit && item.fromPlace?.lat != null && item.fromPlace.lng != null
      ? { ...item.fromPlace, lat: item.fromPlace.lat, lng: item.fromPlace.lng }
      : null;

  const openInMaps = () => {
    // A pinned place opens exactly, by coordinates and place id, instead of
    // hoping a text search lands on the right "Starbucks".
    if (pin) {
      Linking.openURL(mapsUrlFor(pin)).catch(() => {});
      return;
    }
    const query = transit ? (transit.to ?? transit.from ?? item.title) : (stay?.address ?? item.title);
    const url = Platform.select({
      ios: `maps://?q=${encodeURIComponent(query)}`,
      android: `geo:0,0?q=${encodeURIComponent(query)}`,
      default: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`,
    });
    Linking.openURL(url).catch(() => {});
  };

  const link = details?.kind === 'activity' ? details.url : undefined;

  /**
   * Web pages open in the in-app browser, so Back returns to the trip. Any
   * other scheme (a maps or tel: link someone pasted) goes to the app that
   * owns it.
   */
  const openLink = () => {
    if (!link) return;
    if (/^https?:/i.test(link)) WebBrowser.openBrowserAsync(link).catch(() => {});
    else Linking.openURL(link).catch(() => {});
  };

  return (
    <View className="bg-background flex-1">
      <ScrollView contentContainerClassName="pb-8">
        {/* Dark header: the two times are the point of a flight. */}
        <View className={cn('px-5 pb-5', onMap ? 'bg-well' : 'bg-ink')}>
          {onMap ? null : <InkStatusBar />}
          {onMap ? <TopoBackdrop /> : null}
          {onMap ? (
            <View className="absolute right-8 top-[86px] h-[18px] w-[18px] items-center justify-center">
              <View className="bg-place/25 absolute h-[30px] w-[30px] rounded-full" />
              <View className="bg-place h-[15px] w-[15px] rounded-full border-2 border-background" />
            </View>
          ) : null}
          <SafeAreaView edges={['top']}>
            <View className="flex-row items-center justify-between pb-4 pt-2">
              <BackButton fallback={`/trip/${trip.id}`} color={chevron} className={circleBg} />

              <Text variant="mono" className={cn('text-[13px]', KIND_TINT[item.kind])}>
                {t(KIND_LABEL[item.kind])}
                {headerSuffix ? ` · ${headerSuffix}` : ''}
              </Text>

              <Pressable
                onPress={() => router.push(`/trip/${trip.id}/edit/${item.id}`)}
                disabled={!!trip.lockedAt}
                accessibilityRole="button"
                accessibilityLabel={trip.lockedAt ? t('The plan is locked') : t('Edit')}
                className={cn(
                  'h-[34px] w-[34px] items-center justify-center rounded-full active:opacity-70',
                  circleBg
                )}
              >
                <AntDesign name={trip.lockedAt ? 'lock' : 'ellipsis'} size={18} color={chevron} />
              </Pressable>
            </View>

            {transit ? (
              <View className="flex-row items-center justify-between gap-3">
                <View className="gap-[2px]">
                  <Text variant="metric" className="text-ink-foreground text-[42px]">
                    {formatItemTime(item)}
                  </Text>
                  <Text variant="monoSm" className="text-ink-muted">
                    {[transit.from, transit.departureTerminal && t('Terminal {terminal}', { terminal: transit.departureTerminal })]
                      .filter(Boolean)
                      .join(' · ')
                      .toUpperCase()}
                  </Text>
                </View>

                <View className="flex-1 items-center gap-1">
                  {duration ? (
                    <Text variant="monoSm" className="text-ink-subtle">
                      {duration}
                    </Text>
                  ) : null}
                  <View className="h-px w-full bg-[#FFFFFF33]" />
                </View>

                <View className="items-end gap-[2px]">
                  <Text variant="metric" className="text-ink-foreground text-[42px]">
                    {item.endAt
                      ? `${String(item.endAt.getHours()).padStart(2, '0')}:${String(item.endAt.getMinutes()).padStart(2, '0')}`
                      : '—'}
                  </Text>
                  <Text variant="monoSm" className="text-ink-muted">
                    {[transit.to, transit.arrivalTerminal && t('Terminal {terminal}', { terminal: transit.arrivalTerminal })]
                      .filter(Boolean)
                      .join(' · ')
                      .toUpperCase()}
                  </Text>
                </View>
              </View>
            ) : item.kind === 'lodging' ? (
              <View className="gap-4">
                <View className="gap-[6px]">
                  <Text variant="h1" className="text-ink-foreground">
                    {item.title}
                  </Text>
                  {stay?.address ? (
                    <Text variant="body" className="text-ink-muted">
                      {stay.address}
                    </Text>
                  ) : null}
                </View>

                <View className="gap-3">
                  {item.startAt ? (
                    <View className="gap-[2px]">
                      <Text variant="monoSm" className="text-ink-subtle">
                        {t('CHECK IN')}
                      </Text>
                      <View className="flex-row items-center gap-3">
                        <Text variant="metricSm" className="text-ink-foreground text-[26px]">
                          {formatDayMonth(t, toISODate(item.startAt))}
                          {item.isAllDay ? '' : ` · ${clock(item.startAt)}`}
                        </Text>
                        <View className="h-px flex-1 bg-[#FFFFFF33]" />
                      </View>
                    </View>
                  ) : null}
                  {item.endAt ? (
                    <View className="gap-[2px]">
                      <Text variant="monoSm" className="text-ink-subtle">
                        {t('CHECK OUT')}
                      </Text>
                      <View className="flex-row items-center gap-3">
                        <Text variant="metricSm" className="text-ink-foreground text-[26px]">
                          {formatDayMonth(t, toISODate(item.endAt))} · {clock(item.endAt)}
                        </Text>
                        <View className="h-px flex-1 bg-[#FFFFFF33]" />
                      </View>
                    </View>
                  ) : null}
                </View>
              </View>
            ) : (
              <View className="gap-[6px]">
                <Text variant="h1" className={headerText}>
                  {item.title}
                </Text>
                {stay?.address ? (
                  <Text variant="body" className={headerMuted}>
                    {stay.address}
                  </Text>
                ) : null}
                <Text variant="monoSm" className={headerMuted}>
                  {item.startAt ? formatDayLabel(t, toISODate(item.startAt)) : t('NO DATE YET')}
                  {item.startAt && !item.isAllDay ? ` · ${formatItemTime(item)}` : ''}
                </Text>
              </View>
            )}

            {flight?.lookedUpAt ? (
              <View className="mt-3 gap-[6px]">
                <Text variant="bodySm" className="text-ink-muted">
                  {countryFlag(flight.countryFrom)} {flight.airportFromName ?? flight.from} →{' '}
                  {countryFlag(flight.countryTo)} {flight.airportToName ?? flight.to}
                </Text>
                <Text variant="monoSm" className="text-ink-subtle">
                  {[
                    flight.airline,
                    flight.aircraft,
                    formatMinutes(t, flight.durationMinutes ?? null),
                    flight.distanceKm ? `${Math.round(flight.distanceKm)} KM` : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')
                    .toUpperCase()}
                </Text>
                {/* Only name what moved. Repeating the scheduled time next to
                    "Now" reads as a delay that has not happened. */}
                {flight.revisedDeparture || flight.revisedArrival ? (
                  <Text variant="bodySm" className="text-place">
                    {[
                      flight.revisedDeparture ? t('departs {time}', { time: flight.revisedDeparture }) : null,
                      flight.revisedArrival ? t('arrives {time}', { time: flight.revisedArrival }) : null,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                    {flight.liveStatus ? ` · ${flightStatus(t, flight.liveStatus)}` : ''}
                  </Text>
                ) : flight.liveStatus ? (
                  <Text variant="bodySm" className="text-ink-subtle">
                    {flightStatus(t, flight.liveStatus)}
                </Text>
                ) : null}
              </View>
            ) : null}

            <View className="mt-4 flex-row gap-2">
              {!transit ? (
                <Pressable
                  onPress={openInMaps}
                  accessibilityRole="button"
                  className={cn(
                    'rounded-full px-4 py-[11px] active:opacity-90',
                    onMap ? 'bg-primary' : 'bg-ink-foreground'
                  )}
                >
                  <Text
                    className={cn(
                      'font-body-semibold text-[13px]',
                      onMap ? 'text-primary-foreground' : 'text-ink'
                    )}
                  >
                    {t('Open in Maps')}
                  </Text>
                </Pressable>
              ) : null}

              {link ? (
                <Pressable
                  onPress={openLink}
                  accessibilityRole="link"
                  className={cn(
                    'rounded-full px-4 py-[11px] active:opacity-70',
                    onMap ? 'border-input bg-card border' : 'bg-[#FFFFFF1F]'
                  )}
                >
                  <Text
                    className={cn(
                      'font-body-semibold text-[13px]',
                      onMap ? 'text-foreground' : 'text-ink-foreground'
                    )}
                  >
                    {t('Website')}
                  </Text>
                </Pressable>
              ) : null}

              {flight?.flightNumber && item.startAt ? (
                <Pressable
                  onPress={refreshFlight}
                  disabled={refreshing}
                  accessibilityRole="button"
                  className="bg-ink-foreground rounded-full px-4 py-[11px] active:opacity-90"
                >
                  <Text className="font-body-semibold text-ink text-[13px]">
                    {refreshing ? t('Checking…') : t('Refresh')}
                  </Text>
                </Pressable>
              ) : null}

              {!expense && hasExpenses ? (
                <Pressable
                  onPress={() => router.push(`/trip/${trip.id}/expense/new`)}
                  accessibilityRole="button"
                  className={cn(
                    'rounded-full px-4 py-[11px] active:opacity-70',
                    onMap ? 'border-input bg-card border' : 'bg-[#FFFFFF1F]'
                  )}
                >
                  <Text
                    className={cn(
                      'font-body-semibold text-[13px]',
                      onMap ? 'text-foreground' : 'text-ink-foreground'
                    )}
                  >
                    {t('Add expense')}
                  </Text>
                </Pressable>
              ) : null}
            </View>
          </SafeAreaView>
        </View>

        <View className="gap-4 px-5 pt-4">
          {pin ? <PlaceMap lat={pin.lat} lng={pin.lng} onPress={openInMaps} /> : null}
          {pin ? (
            <WeatherCard
              lat={pin.lat}
              lng={pin.lng}
              // A stay's day is its check-in; no date means "right now".
              date={item.startAt ? toISODate(item.startAt) : null}
            />
          ) : null}

          {flight?.fromLat != null &&
          flight.fromLon != null &&
          flight.toLat != null &&
          flight.toLon != null ? (
            <FlightRouteMap
              from={{ latitude: flight.fromLat, longitude: flight.fromLon }}
              to={{ latitude: flight.toLat, longitude: flight.toLon }}
              fromLabel={flight.from}
              toLabel={flight.to}
            />
          ) : null}

          {refreshError ? (
            <Text variant="caption" className="text-owed-strong">
              {refreshError}
            </Text>
          ) : null}
          <View className="bg-card overflow-hidden rounded-lg">
            <DetailRow label={t('Line')} value={details?.kind === 'transport' ? details.operator : null} />
            <DetailRow label={t('Gate')} value={details?.kind === 'flight' ? details.gate : null} />
            <DetailRow label={t('Car')} value={details?.kind === 'transport' ? details.car : null} />
            <DetailRow label={t('Seat')} value={seatValue} />
            <DetailRow label={t('Room')} value={details?.kind === 'lodging' ? details.room : null} />
            <DetailRow label={t('Phone')} value={details?.kind === 'lodging' ? details.phone : null} />
            <DetailRow label={t('Opens')} value={details?.kind === 'activity' ? details.openingHours : null} />
            <DetailRow label={t('Link')} value={link?.replace(/^https?:\/\/(www\.)?/i, '')} />
            <DetailRow label={t('Airline')} value={flight?.airline} />
            <DetailRow label={t('Aircraft')} value={flight?.aircraft} />
            <DetailRow
              label={t('Distance')}
              value={flight?.distanceKm ? `${Math.round(flight.distanceKm)} km` : null}
            />
            <DetailRow label={t('Status')} value={flight?.liveStatus ? flightStatus(t, flight.liveStatus) : null} />
            <DetailRow label={t('On the timeline')} value={timelineValue} />
            <DetailRow
              label={t('Confirmation')}
              value={details && 'confirmationCode' in details ? details.confirmationCode : null}
            />
            <DetailRow
              label={item.kind === 'activity' ? t('Logged here') : t('Cost')}
              last
              value={
                expense
                  ? `${formatInBase(t, expense, trip.baseCurrency)}${
                      payer
                        ? ` · ${payer.isSelf ? t('you paid') : t('{name} paid', { name: displayNameOf(payer) })}`
                        : ''
                    }`
                  : item.kind === 'activity' && hasExpenses
                    ? t('Nothing yet')
                    : null
              }
            />
          </View>

          {onThis.length ? (
            <View className="gap-2">
              <Text variant="monoSm">
                {item.kind === 'flight'
                  ? t('ON THIS FLIGHT')
                  : item.kind === 'transport'
                    ? t('ON THIS TRAIN')
                    : item.kind === 'lodging'
                      ? t('STAYING HERE')
                      : t("WHO'S GOING")}
              </Text>
              <View className="flex-row flex-wrap gap-2">
                {onThis.map((person) => {
                  const index = trip.people.findIndex((p) => p.id === person.id);
                  return (
                    <View
                      key={person.id}
                      className="bg-card flex-row items-center gap-2 rounded-full py-[6px] pl-[6px] pr-[14px]"
                    >
                      <PersonAvatar
                        index={index}
                        initial={initialOfPerson(person)}
                        photo={person.avatarUri}
                        size={24}
                        fontSize={11}
                      />
                      <Text className="font-body-medium text-[13.5px]">
                        {person.isSelf ? t('You') : displayNameOf(person)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </View>
          ) : null}

          {item.notes ? <Text variant="hand">{item.notes}</Text> : null}

          {/* Stays and places are somewhere you stand and take pictures; a
              flight or a train leg is not. */}
          {!transit && featureOn(trip, 'photos') ? <ItemPhotos tripId={trip.id} itemId={item.id} kind={item.kind} people={trip.people} /> : null}
        </View>
      </ScrollView>
    </View>
  );
}
