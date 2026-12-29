import { useEffect, useState } from 'react';
import { View } from 'react-native';

import { Icon, type IconName } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { useT } from '@/lib/i18n';
import { formatDayLabel } from '@/lib/timeline';
import { describeWeather, getWeather, type WeatherResult } from '@/lib/weather';

/**
 * Weather at a pinned stay or place: on its day when it has one, otherwise
 * right now.
 */
export function WeatherCard({ lat, lng, date }: { lat: number; lng: number; date: string | null }) {
  const t = useT();
  // Kept with the request it answers, so a stale answer for another item can
  // never show, and nothing needs resetting when the props change.
  const requestKey = `${lat},${lng},${date ?? 'now'}`;
  const [answer, setAnswer] = useState<{ key: string; result: WeatherResult }>();

  useEffect(() => {
    let active = true;
    getWeather(lat, lng, date).then((result) => {
      if (active) setAnswer({ key: `${lat},${lng},${date ?? 'now'}`, result });
    });
    return () => {
      active = false;
    };
  }, [lat, lng, date]);

  const result = answer?.key === requestKey ? answer.result : undefined;

  return (
    <View className="bg-card gap-4 rounded-lg p-4">
      {!result ? (
        <Text variant="muted">{t('Checking the weather…')}</Text>
      ) : !result.ok ? (
        <Text variant="muted">
          {result.availableFrom
            ? t('Too far ahead for a forecast — it opens on {date}.', {
                date: formatDayLabel(t, result.availableFrom),
              })
            : result.reason === 'out-of-range'
              ? t('No weather for that date.')
              : t('Weather is unavailable right now.')}
        </Text>
      ) : (
        <WeatherBody result={result} />
      )}
      {/* Required by Open-Meteo's CC-BY 4.0 licence. */}
      <Text variant="caption">{t('Weather data by Open-Meteo.com')}</Text>
    </View>
  );
}

function WeatherBody({ result: { weather } }: { result: Extract<WeatherResult, { ok: true }> }) {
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
