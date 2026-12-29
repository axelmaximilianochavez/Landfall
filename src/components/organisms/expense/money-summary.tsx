import { View } from 'react-native';

import { Icon } from '@/components/atoms/icon';
import { TearLine } from '@/components/atoms/tear-line';
import { Text } from '@/components/atoms/text';
import { CategoryBar } from '@/components/molecules/category-bar';
import type { FullTrip } from '@/db/queries/trip';
import { kindLook } from '@/lib/features';
import { plural, useT } from '@/lib/i18n';
import { categoryTotals, formatMoney, isRatePending, tripTotals } from '@/lib/money';
import { CATEGORY_LOOK } from '@/theme/looks';

/**
 * The dark card at the top of Money, drawn like a boarding pass: the total
 * and what it went on, then a tear-off stub with your share.
 *
 * Every number is derived from the expense rows — nothing here is stored.
 */
export function MoneySummary({ trip }: { trip: FullTrip }) {
  const t = useT();
  const { expenses, baseCurrency, kind } = trip;
  const selfId = trip.people.find((person) => person.isSelf)?.id;
  const { totalMinor, yourShareMinor } = tripTotals(expenses, baseCurrency, selfId);
  const categories = categoryTotals(expenses, baseCurrency);
  const pendingCount = expenses.filter(isRatePending).length;

  return (
    <View className="bg-ink flex-row overflow-hidden rounded-2xl">
      <View className="flex-1 gap-1.5 py-4 pl-4 pr-2">
        <Text variant="eyebrow" className="text-ink-subtle">
          {t('TOTAL SPENT')}
        </Text>
        <Text variant="metricLg" className="text-ink-foreground" numberOfLines={1} adjustsFontSizeToFit>
          {formatMoney(totalMinor, baseCurrency)}
        </Text>

        <CategoryBar
          parts={categories.map(({ category, totalMinor: weight }) => ({
            key: category,
            color: CATEGORY_LOOK[category].color,
            weight,
          }))}
          replayKey={`${totalMinor}:${categories.length}`}
        />

        {expenses.length ? (
          <View className="flex-row flex-wrap gap-x-3 gap-y-1">
            {categories.map(({ category }) => (
              <View key={category} className="flex-row items-center gap-1.25">
                <View
                  className="h-1.75 w-1.75 rounded-full"
                  style={{ backgroundColor: CATEGORY_LOOK[category].color }}
                />
                <Text variant="small" className="text-ink-muted">
                  {t(CATEGORY_LOOK[category].label)}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text variant="small" className="text-ink-muted">
            {t('Nothing logged yet.')}
          </Text>
        )}

        {pendingCount ? (
          <Text variant="small" className="text-ink-muted">
            {plural(
              t,
              pendingCount,
              '1 expense waits for an exchange rate. It is added when you are online.',
              '{n} expenses wait for an exchange rate. They are added when you are online.'
            )}
          </Text>
        ) : null}
      </View>

      <TearLine vertical />

      <View className="w-24 justify-between py-4 pl-2 pr-4">
        <Icon name={kind === 'trip' ? 'airplane-takeoff' : kindLook(kind).icon} color="place" />
        <View className="gap-0.75">
          <Text variant="eyebrow" className="text-ink-subtle">
            {t('YOURS')}
          </Text>
          <Text variant="metricSm" className="text-ink-foreground" numberOfLines={1} adjustsFontSizeToFit>
            {formatMoney(yourShareMinor, baseCurrency)}
          </Text>
        </View>
      </View>
    </View>
  );
}
