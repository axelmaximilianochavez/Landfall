import { View } from 'react-native';

import { LandfallLogo } from '@/components/atoms/landfall-logo';
import { TearLine } from '@/components/atoms/tear-line';
import { Text } from '@/components/atoms/text';
import { FlightArc } from '@/components/organisms/trip/flight-arc';
import type { FullTrip } from '@/db/queries/trip';
import { countdownLabel, formatDayMonth, tripProgress } from '@/lib/date';
import { featureOn } from '@/lib/features';
import { useT, type T } from '@/lib/i18n';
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
        <View className="h-6.5 flex-row items-center justify-between">
          <Text variant="eyebrow" className="text-place">
            {statusOf(t, trip, progress)}
          </Text>
          <LandfallLogo size={26} tone="bone" />
        </View>
        <Text variant="display" className="text-ink-foreground mt-2 leading-9">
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
            <Text variant="eyebrow" className="text-ink-subtle">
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
      <Text variant="eyebrow" className="text-ink-subtle">
        {iso ? `${weekdayOf(t, iso)} · ${iso.slice(0, 4)}` : ' '}
      </Text>
      <Text variant="title" className="text-ink-foreground">
        {iso ? formatDayMonth(t, iso) : '—'}
      </Text>
    </View>
  );
}
