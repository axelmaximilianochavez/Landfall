/**
 * Weather from Open-Meteo (open-meteo.com).
 *
 * Free for non-commercial use with no key (10,000 calls a day), under CC-BY
 * 4.0 — the attribution line in components/organisms/item/weather-card.tsx is the licence
 * condition, not decoration. A paid plan is needed before this app ever has
 * subscriptions or ads.
 *
 * The forecast only reaches ~16 days ahead and a few months back; a date
 * outside that is answered locally rather than spending a call on an error.
 */

import { queryOptions, useSuspenseQuery } from '@tanstack/react-query';

import { addDays, toISODate } from '@/lib/date';
import { fetchInTime } from '@/lib/online';

import { MINUTE, retryOnce } from './query-client';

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

/**
 * No `weather` when the date is outside what the API knows. `availableFrom` is
 * set when the date is simply too far ahead yet.
 */
export type WeatherAnswer = { weather?: Weather; availableFrom?: string };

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

/** Throws when the API does not answer. No `date`: the weather right now. */
async function getWeather(lat: number, lng: number, date: string | null): Promise<WeatherAnswer> {
  if (date) {
    // The device's today is close enough to the place's for a ±1 day window.
    const today = toISODate(new Date());
    const lastForecastDay = addDays(today, FUTURE_DAYS);
    if (date > lastForecastDay) {
      return { availableFrom: addDays(date, -FUTURE_DAYS) };
    }
    if (date < addDays(today, -PAST_DAYS)) return {};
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

  const response = await fetchInTime(`${BASE}?${params.toString()}`);
  if (!response.ok) throw new Error(`Weather failed (${response.status})`);
  const data = (await response.json()) as ApiResponse;
  const daily = data.daily;
  const day = daily?.time?.[0];
  if (!daily || !day) throw new Error('Weather has no days');

  const current = date ? undefined : data.current;
  return {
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
}

/**
 * After half an hour it is asked again, also when you come back to the app.
 *
 * Coordinates are rounded to ~1 km for the cache key: a forecast grid cell is
 * bigger than that, so two pins on the same street share one call.
 */
export const weatherQuery = (lat: number, lng: number, date: string | null) =>
  queryOptions({
    queryKey: ['weather', lat.toFixed(2), lng.toFixed(2), date ?? 'now'],
    queryFn: () => getWeather(lat, lng, date),
    staleTime: 30 * MINUTE,
    refetchOnWindowFocus: true,
    retry: retryOnce,
  });

/** The weather for a place on `date`, or right now when `date` is null. Needs a LoadBoundary around it. */
export const useWeather = (lat: number, lng: number, date: string | null) =>
  useSuspenseQuery(weatherQuery(lat, lng, date));
