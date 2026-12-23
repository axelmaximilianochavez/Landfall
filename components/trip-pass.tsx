import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { LandfallLogo } from '@/components/landfall-logo';
import { Text } from '@/components/ui/text';
import type { FullTrip } from '@/db/queries/trip';
import type { EventKind } from '@/db/schema';
import { featureOn, kindLook } from '@/lib/features';
import { countdownLabel, formatDayMonth, tripProgress } from '@/lib/date';
import { useT, type T } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { weekdayOf } from '@/lib/timeline';

/** The trip as a boarding pass: where it stands today, its dates, and a stub with the numbers. */
export function TripPass({ trip }: { trip: FullTrip }) {
  const t = useT();
  const progress = tripProgress(trip.startDate, trip.endDate);
  const stats = [
    progress && progress.days > 1 ? { label: t('DAYS'), value: progress.days } : null,
    trip.segments.length ? { label: t('STOPS'), value: trip.segments.length } : null,
    { label: t('PEOPLE'), value: trip.people.length },
    featureOn(trip, 'expenses') ? { label: t('CURRENCY'), value: trip.baseCurrency } : null,
  ].filter((stat) => stat !== null);

  return (
    <View className="bg-ink overflow-hidden rounded-3xl">
      <View className="px-5 pt-5">
        <View className="h-[26px] flex-row items-center justify-between">
          <Text variant="monoSm" className="text-place text-[11px]">
            {statusOf(t, trip, progress)}
          </Text>
          <LandfallLogo size={26} tone="bone" />
        </View>
        <Text variant="display" className="text-ink-foreground mt-2 leading-[36px]">
          {trip.title}
        </Text>
        <FlightArc kind={trip.kind} flown={progress ? Math.min(1, Math.max(0, (progress.day - 0.5) / progress.days)) : 0} />
        <View className="mt-1 flex-row justify-between">
          <PassDate iso={trip.startDate} />
          {trip.endDate !== trip.startDate ? <PassDate iso={trip.endDate} className="items-end" /> : null}
        </View>
      </View>

      <TearLine />

      <View className="flex-row justify-between px-5 pb-5">
        {stats.map(({ label, value }) => (
          <View key={label} className="gap-1">
            <Text variant="monoSm" className="text-ink-subtle">
              {label}
            </Text>
            <Text variant="metricSm" className="text-ink-foreground">
              {value}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function statusOf(t: T, trip: FullTrip, progress: ReturnType<typeof tripProgress>): string {
  const countdown = countdownLabel(t, trip.startDate);
  if (countdown) return countdown;
  if (!progress) return trip.startDate || trip.endDate ? '' : t('NO DATE YET');
  if (progress.day > progress.days) return trip.kind === 'trip' ? t('LANDED') : t('FINISHED');
  if (progress.days === 1) return t('TODAY');
  return t('DAY {n} OF {days}', { n: progress.day, days: progress.days });
}

function PassDate({ iso, className }: { iso: string | null; className?: string }) {
  const t = useT();
  return (
    <View className={className}>
      <Text variant="monoSm" className="text-ink-subtle">
        {iso ? `${weekdayOf(t, iso)} · ${iso.slice(0, 4)}` : ' '}
      </Text>
      <Text variant="title" className="text-ink-foreground">
        {iso ? formatDayMonth(t, iso) : '—'}
      </Text>
    </View>
  );
}

const WIDTH = 310;
const HEIGHT = 84;
/** The curve from the first day to the last: start, two pulls, end. */
const X = [10, 96, 214, 300];
const Y = [72, -8, -8, 72];

/** A point on the curve. `p` goes from 0 (start) to 1 (end). */
function pointAt(line: number[], p: number): number {
  'worklet';
  const q = 1 - p;
  return q * q * q * line[0] + 3 * q * q * p * line[1] + 3 * q * p * p * line[2] + p * p * p * line[3];
}

const PLANE = 24;
// Kept off both ends, so the plane never covers the dots.
const FIRST = 0.09;
const LAST = 0.9;

/** The flight path of the logo. A plane, or a fork and knife, is where the event is today. */
function FlightArc({ kind, flown }: { kind: EventKind; flown: number }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const flies = kind === 'trip';
  const target = FIRST + (LAST - FIRST) * flown;
  const position = useSharedValue(reduceMotion ? target : FIRST);

  useEffect(() => {
    if (reduceMotion) position.set(target);
    else position.set(withDelay(300, withTiming(target, { duration: 1400, easing: Easing.inOut(Easing.cubic) })));
  }, [target, reduceMotion, position]);

  const plane = useAnimatedStyle(() => {
    const p = position.get();
    const slope = Math.atan2(pointAt(Y, p + 0.01) - pointAt(Y, p - 0.01), pointAt(X, p + 0.01) - pointAt(X, p - 0.01));
    return {
      left: `${(pointAt(X, p) / WIDTH) * 100}%`,
      top: `${(pointAt(Y, p) / HEIGHT) * 100}%`,
      // The plane follows the curve: its icon points up and to the right.
      transform: [{ rotate: flies ? `${slope + Math.PI / 4}rad` : '0rad' }],
    };
  });

  const done = Array.from({ length: 25 }, (_, i) => (i / 24) * target);
  return (
    <View style={{ width: '100%', aspectRatio: WIDTH / HEIGHT }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none">
        <Line x1={0} y1={72} x2={WIDTH} y2={72} stroke={colors.inkLine} strokeWidth={1.5} />
        <Path
          d={`M${X[0]} ${Y[0]}C${X[1]} ${Y[1]} ${X[2]} ${Y[2]} ${X[3]} ${Y[3]}`}
          stroke={colors.transit}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray="1 7"
        />
        {flown > 0 ? (
          <Path
            d={`M${done.map((p) => `${pointAt(X, p)} ${pointAt(Y, p)}`).join('L')}`}
            stroke={colors.transit}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ) : null}
        <Circle cx={X[0]} cy={72} r={5} fill={colors.transit} stroke={colors.inkForeground} strokeWidth={2} />
        <Circle cx={X[3] - 3} cy={72} r={12} fill={colors.place} opacity={0.25} />
        <Circle cx={X[3] - 3} cy={72} r={6} fill={colors.place} stroke={colors.inkForeground} strokeWidth={2} />
      </Svg>
      <Animated.View
        style={[{ position: 'absolute', width: PLANE, height: PLANE, marginLeft: -PLANE / 2, marginTop: -PLANE / 2 }, plane]}
      >
        <MaterialCommunityIcons name={kindLook(kind).icon} size={PLANE} color={colors.inkForeground} />
      </Animated.View>
    </View>
  );
}

/** Where the stub tears off, with a half-circle cut out on each side. */
function TearLine() {
  const colors = useColors();
  return (
    <View className="my-3 h-[20px] flex-row items-center">
      <View className="bg-background h-[20px] w-[10px] rounded-r-full" />
      <View className="flex-1 px-2">
        <Svg width="100%" height={2}>
          <Line x1={0} y1={1} x2="100%" y2={1} stroke={colors.inkLine} strokeWidth={2} strokeDasharray="5 4" />
        </Svg>
      </View>
      <View className="bg-background h-[20px] w-[10px] rounded-l-full" />
    </View>
  );
}
