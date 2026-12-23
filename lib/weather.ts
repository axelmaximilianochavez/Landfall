/**
 * Weather from Open-Meteo (open-meteo.com).
 *
 * Free for non-commercial use with no key (10,000 calls a day), under CC-BY
 * 4.0 — the attribution line in components/weather-card.tsx is the licence
 * condition, not decoration. A paid plan is needed before this app ever has
 * subscriptions or ads.
 *
 * The forecast only reaches ~16 days ahead and a few months back; a date
 * outside that is answered locally rather than spending a call on an error.
 */

import type { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps } from 'react';

import { fromISODate, toISODate } from './date';
import type { Label } from './i18n';

const BASE = 'https://api.open-meteo.com/v1/forecast';
/** The API's own window, checked against a live request: today −92 … today +15. */
const PAST_DAYS = 92;
const FUTURE_DAYS = 15;

export type Weather = {
  /** 'YYYY-MM-DD' in the place's own timezone. */
  date: string;
  /** True when this is today, with a live temperature. */
  isNow: boolean;
  /** WMO weather code, for the icon and the label. */
  code: number;
  /** Day or night right now. Only meaningful when isNow. */
  isDay: boolean;
  currentC: number | null;
  maxC: number;
  minC: number;
  /** Local wall-clock, 'HH:MM'. */
  sunrise: string;
  sunset: string;
};

export type WeatherResult =
  | { ok: true; weather: Weather }
  /** `availableFrom` is set when the date is simply too far ahead yet. */
  | { ok: false; reason: 'out-of-range' | 'failed'; availableFrom?: string };

type ApiResponse = {
  current?: { temperature_2m?: number; weather_code?: number; is_day?: number };
  daily?: {
    time?: string[];
    weather_code?: number[];
    temperature_2m_max?: number[];
    temperature_2m_min?: number[];
    sunrise?: string[];
    sunset?: string[];
  };
};

function addDays(iso: string, days: number): string {
  const date = fromISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

// One answer per place and day for the life of the app run. The forecast does
// change, but not between opening a stay twice in five minutes.
const cache = new Map<string, Promise<WeatherResult>>();

/**
 * The weather for a place on `date`, or right now when `date` is null.
 *
 * Coordinates are rounded to ~1 km for the cache key: a forecast grid cell is
 * bigger than that, so two pins on the same street share one call.
 */
export function getWeather(lat: number, lng: number, date: string | null): Promise<WeatherResult> {
  const key = `${lat.toFixed(2)},${lng.toFixed(2)},${date ?? 'now'}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const request = fetchWeather(lat, lng, date);
  cache.set(key, request);
  // A failure should be retried next time, not remembered.
  request.then((result) => {
    if (!result.ok && result.reason === 'failed') cache.delete(key);
  });
  return request;
}

async function fetchWeather(lat: number, lng: number, date: string | null): Promise<WeatherResult> {
  if (date) {
    // The device's today is close enough to the place's for a ±1 day window.
    const today = toISODate(new Date());
    const lastForecastDay = addDays(today, FUTURE_DAYS);
    if (date > lastForecastDay) {
      return { ok: false, reason: 'out-of-range', availableFrom: addDays(date, -FUTURE_DAYS) };
    }
    if (date < addDays(today, -PAST_DAYS)) return { ok: false, reason: 'out-of-range' };
  }

  const params = new URLSearchParams({
    latitude: lat.toFixed(4),
    longitude: lng.toFixed(4),
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset',
    // Sunrise and sunset in the PLACE's time, not the phone's.
    timezone: 'auto',
  });
  if (date) {
    params.set('start_date', date);
    params.set('end_date', date);
  } else {
    params.set('current', 'temperature_2m,weather_code,is_day');
    params.set('forecast_days', '1');
  }

  try {
    const response = await fetch(`${BASE}?${params.toString()}`);
    if (!response.ok) return { ok: false, reason: 'failed' };
    const data = (await response.json()) as ApiResponse;
    const daily = data.daily;
    const day = daily?.time?.[0];
    if (!daily || !day) return { ok: false, reason: 'failed' };

    const current = date ? undefined : data.current;
    return {
      ok: true,
      weather: {
        date: day,
        isNow: !date,
        code: current?.weather_code ?? daily.weather_code?.[0] ?? 0,
        isDay: current ? current.is_day !== 0 : true,
        currentC: current?.temperature_2m ?? null,
        maxC: daily.temperature_2m_max?.[0] ?? 0,
        minC: daily.temperature_2m_min?.[0] ?? 0,
        // '2026-10-14T06:38' -> '06:38'
        sunrise: daily.sunrise?.[0]?.slice(11, 16) ?? '',
        sunset: daily.sunset?.[0]?.slice(11, 16) ?? '',
      },
    };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];
type Condition = { label: Label; icon: IconName; nightIcon?: IconName };

/**
 * WMO weather codes, as Open-Meteo documents them, folded into the icons
 * MaterialCommunityIcons has. Unknown codes fall back to cloudy.
 */
export function describeWeather(code: number): Condition {
  if (code === 0) return { label: 'Clear', icon: 'weather-sunny', nightIcon: 'weather-night' };
  if (code === 1) return { label: 'Mainly clear', icon: 'weather-sunny', nightIcon: 'weather-night' };
  if (code === 2)
    return { label: 'Partly cloudy', icon: 'weather-partly-cloudy', nightIcon: 'weather-night-partly-cloudy' };
  if (code === 3) return { label: 'Overcast', icon: 'weather-cloudy' };
  if (code === 45 || code === 48) return { label: 'Fog', icon: 'weather-fog' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: 'weather-rainy' };
  if (code === 61 || code === 80) return { label: 'Light rain', icon: 'weather-rainy' };
  if (code === 63 || code === 81) return { label: 'Rain', icon: 'weather-pouring' };
  if (code === 65 || code === 82) return { label: 'Heavy rain', icon: 'weather-pouring' };
  if (code === 66 || code === 67) return { label: 'Freezing rain', icon: 'weather-snowy-rainy' };
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', icon: 'weather-snowy' };
  if (code === 95) return { label: 'Thunderstorm', icon: 'weather-lightning' };
  if (code === 96 || code === 99) return { label: 'Thunderstorm, hail', icon: 'weather-lightning-rainy' };
  return { label: 'Cloudy', icon: 'weather-cloudy' };
}
