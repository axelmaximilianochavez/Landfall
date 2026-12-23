import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatDayMonth, nightsBetween } from '@/lib/date';
import { plural, useT } from '@/lib/i18n';
import type { Stop } from '@/lib/stops';
import { cn } from '@/lib/utils';

/** The number of a stop. The last one is orange, like the pin where a trip lands. */
export function StopNumber({ index, last }: { index: number; last: boolean }) {
  return (
    <View
      className={cn(
        'h-[30px] w-[30px] items-center justify-center rounded-full',
        last ? 'bg-place' : 'bg-place-muted'
      )}
    >
      <Text className={cn('font-body-semibold text-[13px]', last ? 'text-white' : 'text-place-strong')}>
        {index + 1}
      </Text>
    </View>
  );
}

/** Name, dates and nights of a stop. */
export function StopText({ stop, numberOfLines }: { stop: Stop; numberOfLines?: number }) {
  const t = useT();
  const dates = [...new Set([stop.startDate, stop.endDate])].filter((iso) => iso !== null);
  const nights = stop.startDate && stop.endDate ? nightsBetween(stop.startDate, stop.endDate) : 0;
  return (
    <>
      <View className="flex-1 gap-[3px]">
        <Text variant="title" numberOfLines={numberOfLines}>
          {stop.name}
        </Text>
        {dates.length ? (
          <Text variant="caption" numberOfLines={1}>
            {dates.map((iso) => formatDayMonth(t, iso)).join(' – ')}
          </Text>
        ) : null}
      </View>
      {nights > 0 ? (
        <Text variant="bodySm" className="text-muted-foreground">
          {plural(t, nights, '1 night', '{n} nights')}
        </Text>
      ) : null}
    </>
  );
}
