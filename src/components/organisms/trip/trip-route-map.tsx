import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { Button } from '@/components/atoms/button';
import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import type { TimelineItem } from '@/db/queries/trip';
import { plural, useT } from '@/lib/i18n';
import { DARK_MAP } from '@/lib/map-style';
import { buildRoute, type RouteStop } from '@/lib/route';
import { cn } from '@/lib/utils';
import { useColors, useIsDark } from '@/theme';
import { STOP_COLOR } from '@/theme/looks';
import { SHADOW } from '@/theme/tokens';

/**
 * The Route tab: every located stop of the event, numbered in timeline order,
 * joined by arrowed legs from the first to the last.
 */
export function TripRouteMap({ tripId, items }: { tripId: string; items: TimelineItem[] }) {
  const t = useT();
  const isDark = useIsDark();
  const colors = useColors();
  const route = useMemo(() => buildRoute(t, items), [t, items]);
  const all = [...route.stops, ...route.offRoute];
  const [selected, setSelected] = useState<RouteStop | null>(null);
  // Height of the floating card, so the map keeps its Google logo and its
  // controls above it — the logo must stay visible under Google's terms.
  const [cardHeight, setCardHeight] = useState(0);
  // Android's map only exists once onMapReady fires; setting mapPadding before
  // that calls into a null map and crashes the app. Padding waits for it.
  const [ready, setReady] = useState(false);
  const map = useRef<MapView>(null);

  const frame = () =>
    map.current?.fitToCoordinates(all, {
      edgePadding: { top: 80, right: 60, bottom: 60, left: 60 },
      animated: false,
    });

  if (!all.length) {
    return (
      <View className="flex-1 items-center justify-center gap-2 px-8">
        <Icon name="earth" size="hero" color={STOP_COLOR.offRoute} />
        <Text variant="title">{t('No stops on the map yet')}</Text>
        <Text variant="muted" className="text-center">
          {t('Look up a flight, or pin a stay or a place with the address search, and it shows up here in the order you will get there.')}
        </Text>
      </View>
    );
  }

  const flights = route.legs.filter((leg) => leg.mode === 'flight').length;

  return (
    <View className="flex-1">
      <MapView
        ref={map}
        style={{ flex: 1 }}
        onMapReady={() => {
          setReady(true);
          frame();
        }}
        onPress={() => setSelected(null)}
        toolbarEnabled={false}
        mapPadding={ready ? { top: 0, right: 0, bottom: cardHeight + 16, left: 0 } : undefined}
        showsPointsOfInterests={false}
        userInterfaceStyle="light"
        // An empty list puts Google's own colours back.
        customMapStyle={isDark ? DARK_MAP : []}
      >
        {route.legs.map((leg) => (
          <Polyline
            key={leg.key}
            coordinates={[leg.from, leg.to]}
            // A flight is curved and dashed: it is the one leg not on the ground.
            geodesic={leg.mode === 'flight'}
            lineDashPattern={leg.mode === 'flight' ? [14, 10] : undefined}
            strokeColor={leg.mode === 'flight' ? STOP_COLOR.airport : colors.foreground}
            strokeWidth={3}
          />
        ))}

        {route.legs.map((leg) => (
          <Marker
            key={`arrow:${leg.key}`}
            coordinate={leg.mid}
            anchor={{ x: 0.5, y: 0.5 }}
            flat
            rotation={leg.bearing}
            tappable={false}
          >
            <Icon name="navigation" color={leg.mode === 'flight' ? STOP_COLOR.airport : 'foreground'} />
          </Marker>
        ))}

        {all.map((stop) => (
          <Marker
            key={stop.key}
            coordinate={stop}
            anchor={{ x: 0.5, y: 0.5 }}
            onPress={(event) => {
              event.stopPropagation();
              setSelected(stop);
            }}
          >
            <StopPin stop={stop} className="border-2 border-white" />
          </Marker>
        ))}
      </MapView>

      {/* Floats over the map: the selected stop, or a summary of the route. */}
      <View
        className="absolute bottom-4 left-4 right-4"
        onLayout={(event) => setCardHeight(event.nativeEvent.layout.height)}
      >
        {selected ? (
          <View className="bg-background gap-3 rounded-2xl p-4" style={SHADOW.float}>
            <View className="flex-row items-center gap-3">
              <StopPin stop={selected} />
              <View className="flex-1 gap-0.5">
                <Text variant="title" numberOfLines={1}>
                  {selected.label}
                </Text>
                <Text variant="caption" numberOfLines={1}>
                  {selected.number ? selected.detail : t('No date yet — not on the route')}
                </Text>
              </View>
            </View>
            <Button
              size="sm"
              onPress={() =>
                router.push({ pathname: '/trip/[id]/item/[itemId]', params: { id: tripId, itemId: selected.itemId } })
              }
            >
              <Text>{t('Open')}</Text>
            </Button>
          </View>
        ) : (
          <Pressable
            onPress={frame}
            accessibilityRole="button"
            accessibilityHint={t('Fits the whole route on screen')}
            className="bg-background flex-row items-center justify-between rounded-2xl px-4 py-3 active:opacity-90"
            style={SHADOW.float}
          >
            <Text variant="bodySm" className="font-body-medium">
              {plural(t, route.stops.length, '1 stop', '{n} stops')}
              {flights ? ` · ${plural(t, flights, '1 flight', '{n} flights')}` : ''}
            </Text>
            <Text variant="caption">{t('Tap a stop · tap here to see it all')}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** A stop as a dot in its colour, with its number. One with no date has no number. */
function StopPin({ stop, className }: { stop: RouteStop; className?: string }) {
  return (
    <View
      className={cn('h-7.5 min-w-7.5 items-center justify-center rounded-full px-1.5', className)}
      style={{ backgroundColor: stop.number ? STOP_COLOR[stop.kind] : STOP_COLOR.offRoute }}
    >
      <Text className="font-body-semibold text-chip-sm text-white">{stop.number ?? '•'}</Text>
    </View>
  );
}
