import { z } from 'zod';

// We ask for one day, so each list has one value. null: that day is not ready yet.
const numbers = z.array(z.number().nullable()).min(1);
const texts = z.array(z.string()).min(1);

/** What Open-Meteo answers. `current` only when we ask for the weather right now. */
export const forecastAnswer = z.object({
  current: z.object({ temperature_2m: z.number(), weather_code: z.number(), is_day: z.number() }).optional(),
  daily: z.object({
    time: texts,
    weather_code: numbers,
    temperature_2m_max: numbers,
    temperature_2m_min: numbers,
    sunrise: texts,
    sunset: texts,
  }),
});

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
