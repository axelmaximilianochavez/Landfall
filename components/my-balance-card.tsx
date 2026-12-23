import { AntDesign } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import type { TripExpense } from '@/db/queries/trip';
import type { Person, Settlement } from '@/db/schema';
import { useT } from '@/lib/i18n';
import { formatMoney, personBalances } from '@/lib/money';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';



type Mood = 'owed' | 'owe' | 'square';

/**
 * Your side of the money in one row: a balance gauge, then what you are owed
 * or owe. Tapping it opens Settle up, to mark payments as paid.
 */
export function MyBalanceCard({
  tripId,
  people,
  expenses,
  settlements,
  baseCurrency,
}: {
  tripId: string;
  people: Person[];
  expenses: TripExpense[];
  settlements: Settlement[];
  baseCurrency: string;
}) {
  const t = useT();
  const colors = useColors();
  const self = people.find((p) => p.isSelf);
  if (!self) return null;

  const balances = personBalances(
    expenses,
    people.map((p) => p.id),
    baseCurrency,
    settlements
  );
  const net = balances.find((b) => b.personId === self.id)?.netMinor ?? 0;
  const mood: Mood = net > 0 ? 'owed' : net < 0 ? 'owe' : 'square';
  const amount = formatMoney(Math.abs(net), baseCurrency);
  const title =
    mood === 'owed'
      ? t("You're owed {amount}", { amount })
      : mood === 'owe'
        ? t('You owe {amount}', { amount })
        : t("You're all square");
  // The amount is drawn bigger, wherever the language puts it.
  const [before, after] = title.split(amount);

  return (
    <Pressable
      onPress={() => router.push(`/trip/${tripId}/settle`)}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={t('Opens Settle up')}
      className="bg-card flex-row items-center gap-4 rounded-xl p-3 pr-4 active:opacity-80"
    >
      <View
        className={cn(
          'overflow-hidden rounded-[18px]',
          mood === 'owed' ? 'bg-settled-muted' : mood === 'owe' ? 'bg-owed-muted' : 'bg-well'
        )}
      >
        <BalanceDial mood={mood} />
      </View>

      <View className="flex-1 gap-[3px]">
        <Text className="font-body-medium text-[15px]">
          {mood === 'square' ? title : before}
          {mood !== 'square' ? (
            <Text
              className={cn(
                'font-display-medium text-[19px]',
                mood === 'owed' ? 'text-settled-strong' : 'text-owed-strong'
              )}
            >
              {amount}
            </Text>
          ) : null}
          {mood !== 'square' ? after : null}
        </Text>
        <Text variant="caption">
          {mood === 'square' ? t('Nothing to pay or get back') : t('Tap to settle up')}
        </Text>
      </View>

      <AntDesign name="right" size={14} color={colors.subtle} />
    </Pressable>
  );
}

// The gauge, drawn like the Landfall mark: a horizon line, an arc, the orange pin.
const SIZE = 64;
const PIVOT = { x: 32, y: 43 };
const R = 22;
const NEEDLE = 17;

/** Where the needle rests: right is "owed to you", left is "you owe". */
const TILT: Record<Mood, number> = { owed: 52, owe: -52, square: 0 };

/** A point on the dial. 180° is the left end, 90° the top, 0° the right end. */
function point(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return `${(PIVOT.x + R * Math.cos(rad)).toFixed(2)} ${(PIVOT.y - R * Math.sin(rad)).toFixed(2)}`;
}

function arc(from: number, to: number) {
  return `M ${point(from)} A ${R} ${R} 0 0 1 ${point(to)}`;
}

/**
 * A little gauge whose needle swings to your side of the balance, then
 * trembles like a real instrument. Holds still when the phone asks for
 * less motion.
 */
function BalanceDial({ mood }: { mood: Mood }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const tilt = useSharedValue(0);

  useEffect(() => {
    const target = TILT[mood];
    if (reduceMotion) {
      tilt.set(target);
      return;
    }
    tilt.set(
      withSequence(
        withSpring(target, { damping: 16, stiffness: 140 }),
        withRepeat(
          withSequence(
            withTiming(target + 3, { duration: 900 }),
            withTiming(target - 3, { duration: 900 })
          ),
          -1,
          true
        )
      )
    );
  }, [mood, reduceMotion, tilt]);

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.get()}deg` }],
  }));

  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} fill="none">
        <Path d={arc(180, 114)} stroke={colors.owedStrong} strokeWidth={5} strokeLinecap="round" />
        <Path d={arc(102, 78)} stroke={colors.input} strokeWidth={5} strokeLinecap="round" />
        <Path d={arc(66, 0)} stroke={colors.settledStrong} strokeWidth={5} strokeLinecap="round" />
        <Line
          x1={7}
          y1={PIVOT.y}
          x2={SIZE - 7}
          y2={PIVOT.y}
          stroke={colors.foreground}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Svg>

      {/* The needle turns around the pin, so the pin is its rotation origin. */}
      <Animated.View
        style={[
          { position: 'absolute', width: SIZE, height: SIZE },
          { transformOrigin: [PIVOT.x, PIVOT.y, 0] },
          needleStyle,
        ]}
      >
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} fill="none">
          <Line
            x1={PIVOT.x}
            y1={PIVOT.y}
            x2={PIVOT.x}
            y2={PIVOT.y - NEEDLE}
            stroke={colors.foreground}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      <Svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        fill="none"
        style={{ position: 'absolute' }}
      >
        <Circle cx={PIVOT.x} cy={PIVOT.y} r={4.2} fill={colors.place} />
      </Svg>
    </View>
  );
}
