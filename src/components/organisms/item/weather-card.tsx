import { View } from 'react-native';

import { useWeather } from '@/api/weather/weather';
import type { Weather } from '@/api/weather/weather-types';
import { Icon, type IconName } from '@/components/atoms/icon';
import { Bone, Skeleton, TextBone } from '@/components/atoms/skeleton';
import { Text } from '@/components/atoms/text';
import { LoadBoundary } from '@/components/molecules/load-boundary';
import { TryAgain } from '@/components/molecules/try-again';
import { useT } from '@/lib/i18n';
import { formatDayLabel } from '@/lib/timeline';
import { describeWeather } from '@/lib/weather-codes';

/**
 * Weather at a pinned stay or place: on its day when it has one, otherwise
 * right now.
 */
export function WeatherCard({ lat, lng, date }: { lat: number; lng: number; date: string | null }) {
  const t = useT();
  return (
    <View className="bg-card gap-4 rounded-lg p-4">
      <LoadBoundary
        name="weather"
        skeleton={<WeatherSkeleton />}
        failed={(_, retry) => <TryAgain problem={t('Weather is unavailable right now.')} onPress={retry} />}
      >
        <WeatherAnswer lat={lat} lng={lng} date={date} />
      </LoadBoundary>
      {/* Required by Open-Meteo's CC-BY 4.0 licence. */}
      <Text variant="caption">{t('Weather data by Open-Meteo.com')}</Text>
    </View>
  );
}

function WeatherAnswer({ lat, lng, date }: { lat: number; lng: number; date: string | null }) {
  const t = useT();
  const { weather, availableFrom } = useWeather(lat, lng, date).data;
  if (weather) return <WeatherBody weather={weather} />;
  return (
    <Text variant="muted">
      {availableFrom
        ? t('Too far ahead for a forecast — it opens on {date}.', { date: formatDayLabel(t, availableFrom) })
        : t('No weather for that date.')}
    </Text>
  );
}

/** The shape of WeatherBody. */
function WeatherSkeleton() {
  const t = useT();
  return (
    <Skeleton label={t('Checking the weather…')}>
      <View className="gap-4">
        <View className="flex-row items-center gap-4">
          <Bone className="size-11 rounded-full" />
          <View className="flex-1 gap-0.75">
            <TextBone variant="eyebrow" chars={16} />
            <Bone className="h-7 w-14" />
            <TextBone variant="muted" chars={9} />
          </View>
          <View className="items-end gap-1.5">
            <TextBone variant="monoMd" chars={5} />
            <TextBone variant="monoMd" chars={5} />
          </View>
        </View>
        <View className="border-border flex-row justify-between border-t pt-3">
          <Bone className="h-5 w-28" />
          <Bone className="h-5 w-28" />
        </View>
      </View>
    </Skeleton>
  );
}

function WeatherBody({ weather }: { weather: Weather }) {
  const t = useT();
  const condition = describeWeather(weather.code);
  const icon = weather.isNow && !weather.isDay ? (condition.nightIcon ?? condition.icon) : condition.icon;
  const headline = weather.currentC ?? weather.maxC;

  return (
    <>
      <View className="flex-row items-center gap-4">
        <Icon name={icon} size="hero" />
        <View className="flex-1 gap-0.75">
          <Text variant="eyebrow">
            {weather.isNow ? t('NOW') : t('FORECAST')} · {formatDayLabel(t, weather.date)}
          </Text>
          <Text variant="metricMd" className="leading-7">
            {Math.round(headline)}°C
          </Text>
          <Text variant="muted">{t(condition.label)}</Text>
        </View>
        <View className="items-end gap-1.5">
          <Text variant="monoMd">↑ {Math.round(weather.maxC)}°</Text>
          <Text variant="monoMd" className="text-subtle">
            ↓ {Math.round(weather.minC)}°
          </Text>
        </View>
      </View>

      <View className="border-border flex-row justify-between border-t pt-3">
        <SunTime icon="weather-sunset-up" time={weather.sunrise} label={t('Sunrise')} />
        <SunTime icon="weather-sunset-down" time={weather.sunset} label={t('Sunset')} />
      </View>
    </>
  );
}

function SunTime({ icon, time, label }: { icon: IconName; time: string; label: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <Icon name={icon} color="subtle" />
      <Text variant="monoMd">{time}</Text>
      <Text variant="caption">{label}</Text>
    </View>
  );
}
