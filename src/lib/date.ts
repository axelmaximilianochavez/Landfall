import { plural, type Language, type T } from './i18n';

const MONTHS: Record<Language, string[]> = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  ja: ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'],
  es: ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'],
};

/**
 * Formats a 'YYYY-MM-DD' calendar string.
 *
 * Deliberately does not go through `new Date(iso)`: that parses a bare date as
 * UTC midnight, so in any negative-offset timezone it renders the day before.
 * Trip dates are calendar facts, not instants — see db/schema/trips.ts.
 */
function formatDay(t: T, iso: string, withYear: boolean): string {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  const month = MONTHS[t.language][m - 1];
  if (t.language === 'ja') return `${withYear ? `${y}年` : ''}${month}${d}日`;
  if (t.language === 'es') return `${d} ${month}${withYear ? ` ${y}` : ''}`;
  return `${month} ${d}${withYear ? `, ${y}` : ''}`;
}

/** '12 Oct', short enough to sit beside a time. */
export function formatDayMonth(t: T, iso: string): string {
  const [, m, d] = iso.split('-').map(Number);
  const month = MONTHS[t.language][(m ?? 1) - 1];
  return t.language === 'ja' ? `${month}${d}日` : `${d} ${month}`;
}

export function formatTripDates(t: T, startDate: string | null, endDate: string | null): string {
  if (!startDate && !endDate) return t('No dates set');
  if (startDate && !endDate) return t('From {date}', { date: formatDay(t, startDate, true) });
  if (!startDate && endDate) return t('Until {date}', { date: formatDay(t, endDate, true) });
  if (startDate === endDate) return formatDay(t, startDate!, true);

  const sameYear = startDate!.slice(0, 4) === endDate!.slice(0, 4);
  // One year is enough: Japanese says it first, the others last.
  const yearFirst = t.language === 'ja';
  return `${formatDay(t, startDate!, !sameYear || yearFirst)} – ${formatDay(t, endDate!, !sameYear || !yearFirst)}`;
}

/** Local calendar date as 'YYYY-MM-DD'. Not toISOString() — that shifts to UTC. */
export function toISODate(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${m}-${d}`;
}

/** Parses 'YYYY-MM-DD' as a local date, avoiding the same UTC shift. */
export function fromISODate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** '08:05' from a date. */
export function formatClock(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** 'YYYY-MM-DD' at 'HH:MM', or at midnight without a time. */
export function atClock(iso: string, time: string | null): Date {
  const date = fromISODate(iso);
  const [hours, minutes] = (time ?? '').split(':').map(Number);
  date.setHours(hours || 0, minutes || 0, 0, 0);
  return date;
}

/** Whole days from today until `iso`, or null when it is not in the future. */
function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diff = daysBetween(today, fromISODate(iso));
  return diff > 0 ? diff : null;
}

/** The day `days` after `iso`. */
export function addDays(iso: string, days: number): string {
  const date = fromISODate(iso);
  date.setDate(date.getDate() + days);
  return toISODate(date);
}

/** Nights from one day to another: 4 for 3 to 7 March. */
export const nightsBetween = (from: string, to: string): number => daysBetween(fromISODate(from), fromISODate(to));

/** Rounded, because a day with a clock change is not 24 hours long. */
const daysBetween = (from: Date, to: Date): number => Math.round((to.getTime() - from.getTime()) / 86_400_000);

/** 'STARTS IN 3 DAYS', or null once the trip has started. */
export function countdownLabel(t: T, startDate: string | null): string | null {
  const days = daysUntil(startDate);
  return days === null ? null : plural(t, days, 'STARTS TOMORROW', 'STARTS IN {n} DAYS');
}

/**
 * How many days the trip is long, first and last included, and which one is
 * today: 0 or less before it starts, more than `days` once it is over.
 */
export function tripProgress(
  startDate: string | null,
  endDate: string | null,
  today: Date = new Date()
): { days: number; day: number } | null {
  if (!startDate || !endDate) return null;
  return { days: nightsBetween(startDate, endDate) + 1, day: nightsBetween(startDate, toISODate(today)) + 1 };
}

/**
 * The date a bounded picker should open on.
 *
 * Handing a native picker a value outside its own [min, max] is undefined
 * behaviour on Android, so the result is always clamped into range. With no
 * value yet it opens on `min` — that is what makes the picker land on the
 * month you are travelling instead of the current month.
 */
export function initialPickerDate(
  value: string | null,
  min: string | null,
  max: string | null,
  today: Date = new Date()
): Date {
  let date = value ? fromISODate(value) : min ? fromISODate(min) : today;
  if (min && date < fromISODate(min)) date = fromISODate(min);
  if (max && date > fromISODate(max)) date = fromISODate(max);
  return date;
}

const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "just now", "3 hours ago", "2 days ago" — for invite timestamps. */
export function formatRelativeTime(t: T, date: Date, now: Date = new Date()): string {
  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE) return t('just now');
  if (diff < HOUR) return plural(t, Math.floor(diff / MINUTE), '1 minute ago', '{n} minutes ago');
  if (diff < DAY) return plural(t, Math.floor(diff / HOUR), '1 hour ago', '{n} hours ago');
  const days = Math.floor(diff / DAY);
  if (days < 7) return plural(t, days, '1 day ago', '{n} days ago');
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return plural(t, weeks, '1 week ago', '{n} weeks ago');
  return plural(t, Math.floor(days / 30), '1 month ago', '{n} months ago');
}

/** 435 -> '7h 15m' */
export function formatMinutes(t: T, minutes: number | null): string | null {
  if (minutes === null || minutes <= 0) return null;
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (!h) return t('{m}m', { m });
  if (!m) return t('{h}h', { h });
  return t('{h}h {m}m', { h, m });
}

/** '2H 30M', the gap between two instants, as the flight header shows it. */
export function formatDuration(t: T, fromDate: Date, toDate: Date): string | null {
  const minutes = Math.round((toDate.getTime() - fromDate.getTime()) / 60_000);
  return formatMinutes(t, minutes)?.toUpperCase() ?? null;
}

/** A photo's own date, '2026:12:20 14:33:02' in EXIF, in local time. null if missing or broken. */
export function exifDate(value: unknown): Date | null {
  const parts = typeof value === 'string' && /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(value);
  if (!parts) return null;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  // Cameras without a clock write zeros.
  return year && month && day ? new Date(year, month - 1, day, hour, minute, second) : null;
}
