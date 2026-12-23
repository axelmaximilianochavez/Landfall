import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Line } from 'react-native-svg';

import { Text } from '@/components/ui/text';
import type { TripExpense } from '@/db/queries/trip';
import type { EventKind } from '@/db/schema';
import { kindLook } from '@/lib/features';
import { plural, useT } from '@/lib/i18n';
import {
  CATEGORY_COLOR,
  CATEGORY_LABEL,
  categoryTotals,
  formatMoney,
  isRatePending,
  tripTotals,
} from '@/lib/money';
import { useColors } from '@/lib/theme';



/**
 * The dark card at the top of Money, drawn like a boarding pass: the total
 * and what it went on, then a tear-off stub with your share.
 *
 * Every number is derived from the expense rows — nothing here is stored.
 */
export function MoneySummary({
  expenses,
  baseCurrency,
  selfPersonId,
  kind,
}: {
  expenses: TripExpense[];
  baseCurrency: string;
  selfPersonId?: string | null;
  kind: EventKind;
}) {
  const t = useT();
  const colors = useColors();
  const { totalMinor, yourShareMinor } = tripTotals(expenses, baseCurrency, selfPersonId);
  const empty = expenses.length === 0;
  const categories = categoryTotals(expenses, baseCurrency);
  const pendingCount = expenses.filter(isRatePending).length;

  return (
    <View className="bg-ink flex-row overflow-hidden rounded-2xl">
      <View className="flex-1 gap-[6px] py-4 pl-4 pr-2">
        <Text variant="monoSm" className="text-ink-subtle">
          {t('TOTAL SPENT')}
        </Text>
        <Text
          variant="metric"
          className="text-ink-foreground text-[32px] leading-[36px]"
          numberOfLines={1}
          adjustsFontSizeToFit
        >
          {formatMoney(totalMinor, baseCurrency)}
        </Text>

        <CategoryBar
          parts={categories.map((entry) => ({
            key: entry.category,
            color: CATEGORY_COLOR[entry.category],
            weight: entry.totalMinor,
          }))}
          replayKey={`${totalMinor}:${categories.length}`}
        />

        {empty ? (
          <Text variant="bodySm" className="text-ink-muted text-[12.5px]">
            {t('Nothing logged yet.')}
          </Text>
        ) : (
          <View className="flex-row flex-wrap gap-x-3 gap-y-1">
            {categories.map((entry) => (
              <View key={entry.category} className="flex-row items-center gap-[5px]">
                <View
                  className="h-[7px] w-[7px] rounded-full"
                  style={{ backgroundColor: CATEGORY_COLOR[entry.category] }}
                />
                <Text variant="bodySm" className="text-ink-muted text-[12.5px]">
                  {t(CATEGORY_LABEL[entry.category])}
                </Text>
              </View>
            ))}
          </View>
        )}

        {pendingCount > 0 ? (
          <Text variant="bodySm" className="text-ink-muted text-[12px] leading-[17px]">
            {plural(
              t,
              pendingCount,
              '1 expense waits for an exchange rate. It is added when you are online.',
              '{n} expenses wait for an exchange rate. They are added when you are online.'
            )}
          </Text>
        ) : null}
      </View>

      {/* The tear line, with a half-circle cut out at the top and bottom. */}
      <View className="w-[18px] items-center">
        <View className="bg-background absolute top-0 h-[9px] w-[18px] rounded-b-full" />
        <View className="flex-1 py-[14px]">
          <Svg width={2} height="100%">
            <Line
              x1={1}
              y1={0}
              x2={1}
              y2="100%"
              stroke={colors.inkLine}
              strokeWidth={2}
              strokeDasharray="5 4"
            />
          </Svg>
        </View>
        <View className="bg-background absolute bottom-0 h-[9px] w-[18px] rounded-t-full" />
      </View>

      <View className="w-[96px] justify-between py-4 pl-2 pr-4">
        <MaterialCommunityIcons
          name={kind === 'trip' ? 'airplane-takeoff' : kindLook(kind).icon}
          size={20}
          color={colors.place}
        />
        <View className="gap-[3px]">
          <Text variant="monoSm" className="text-ink-subtle">
            {t('YOURS')}
          </Text>
          <Text
            variant="metricSm"
            className="text-ink-foreground"
            numberOfLines={1}
            adjustsFontSizeToFit
          >
            {formatMoney(yourShareMinor, baseCurrency)}
          </Text>
        </View>
      </View>
    </View>
  );
}

/**
 * One bar split by category. It fills from left to right when the card shows
 * or the numbers change, and is drawn at once when the phone asks for less
 * motion.
 */
function CategoryBar({
  parts,
  replayKey,
}: {
  parts: { key: string; color: string; weight: number }[];
  replayKey: string;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(
      withDelay(150, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }))
    );
  }, [replayKey, reduceMotion, progress]);

  // A cover in the card colour shrinks to the right, so the bar shows from the left.
  const cover = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - progress.get() }] }));

  return (
    <View className="my-[4px] h-[6px] flex-row gap-[2px] overflow-hidden rounded-full bg-[#FFFFFF1F]">
      {parts.map((part) => (
        <View key={part.key} style={{ flex: part.weight, backgroundColor: part.color }} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'right' }, cover]}>
        <View className="bg-ink flex-1" />
      </Animated.View>
    </View>
  );
}
