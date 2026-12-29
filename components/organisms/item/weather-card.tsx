import { View } from 'react-native';

import { useWeather, type Weather } from '@/api/weather';
import { Icon, type IconName } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { useT } from '@/lib/i18n';
import { formatDayLabel } from '@/lib/timeline';
import { describeWeather } from '@/lib/weather-codes';

/**
 * Weather at a pinned stay or place: on its day when it has one, otherwise
 * right now.
 */
export function WeatherCard({ lat, lng, date }: { lat: number; lng: number; date: string | null }) {
  const t = useT();
  const { data, isPending, isError } = useWeather(lat, lng, date);

  return (
    <View className="bg-card gap-4 rounded-lg p-4">
      {isPending ? (
        <Text variant="muted">{t('Checking the weather…')}</Text>
      ) : isError ? (
        <Text variant="muted">{t('Weather is unavailable right now.')}</Text>
      ) : data.weather ? (
        <WeatherBody weather={data.weather} />
      ) : (
        <Text variant="muted">
          {data.availableFrom
            ? t('Too far ahead for a forecast — it opens on {date}.', {
                date: formatDayLabel(t, data.availableFrom),
              })
            : t('No weather for that date.')}
        </Text>
      )}
      {/* Required by Open-Meteo's CC-BY 4.0 licence. */}
      <Text variant="caption">{t('Weather data by Open-Meteo.com')}</Text>
    </View>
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
