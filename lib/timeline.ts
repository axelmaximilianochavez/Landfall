import type { TimelineItem } from '@/db/queries/trip';
import type { Segment } from '@/db/schema';

import { formatDayMonth, fromISODate, toISODate } from './date';
import { plural, type Language, type T } from './i18n';

const DAYS: Record<Language, string[]> = {
  en: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
  ja: ['日', '月', '火', '水', '木', '金', '土'],
  es: ['DOM', 'LUN', 'MAR', 'MIÉ', 'JUE', 'VIE', 'SÁB'],
};

export type DayGroup = { key: string; label: string; items: TimelineItem[] };
export type TimelineGroup = { key: string; name: string | null; meta: string; days: DayGroup[] };

/** 'SAT' or '土'. */
export const weekdayOf = (t: T, iso: string): string => DAYS[t.language][fromISODate(iso).getDay()];

/** 'SAT 12 OCT' or '10月12日(土)', the day heading in the design's timeline. */
export function formatDayLabel(t: T, iso: string): string {
  const weekday = weekdayOf(t, iso);
  const day = formatDayMonth(t, iso).toUpperCase();
  return t.language === 'ja' ? `${day}(${weekday})` : `${weekday} ${day}`;
}

/** '10:45', or '—' for an item with no clock time. */
export function formatItemTime(item: TimelineItem): string {
  if (!item.startAt || item.isAllDay) return '—';
  const h = String(item.startAt.getHours()).padStart(2, '0');
  const min = String(item.startAt.getMinutes()).padStart(2, '0');
  return `${h}:${min}`;
}

/** Whether a 'YYYY-MM-DD' day falls inside a destination's range. */
export function isWithinSegment(day: string, segment: Segment): boolean {
  if (!segment.startDate && !segment.endDate) return false;
  if (segment.startDate && day < segment.startDate) return false;
  if (segment.endDate && day > segment.endDate) return false;
  return true;
}

/** The destination a date would fall into, for pre-selecting on the add screen. */
export function segmentForDate(day: string | null, segments: Segment[]): Segment | null {
  if (!day) return null;
  return segments.find((segment) => isWithinSegment(day, segment)) ?? null;
}

function toDays(t: T, items: TimelineItem[]): DayGroup[] {
  const byDay = new Map<string, TimelineItem[]>();
  for (const item of items) {
    const key = item.startAt ? toISODate(item.startAt) : 'unscheduled';
    const bucket = byDay.get(key);
    if (bucket) bucket.push(item);
    else byDay.set(key, [item]);
  }
  return [...byDay.entries()]
    .sort(([a], [b]) => (a === 'unscheduled' ? 1 : b === 'unscheduled' ? -1 : a.localeCompare(b)))
    .map(([key, dayItems]) => ({
      key,
      label: key === 'unscheduled' ? t('NO DATE YET') : formatDayLabel(t, key),
      items: dayItems,
    }));
}

/**
 * Groups timeline items under their destination, then by day.
 *
 * Membership is decided by comparing an item's date to each segment's range,
 * rather than by a stored FK — the date already answers the question, and a FK
 * would let the two disagree after an edit.
 */
export function groupTimeline(t: T, items: TimelineItem[], segments: Segment[]): TimelineGroup[] {
  const remaining = new Set(items);
  const known = new Set(segments.map((segment) => segment.id));
  const groups: TimelineGroup[] = [];

  for (const segment of segments) {
    const mine: TimelineItem[] = [];
    for (const item of remaining) {
      // The date decides again when its destination was removed.
      if (item.segmentId && known.has(item.segmentId)) {
        if (item.segmentId === segment.id) mine.push(item);
        continue;
      }
      if (!item.startAt) continue;
      if (isWithinSegment(toISODate(item.startAt), segment)) mine.push(item);
    }
    mine.forEach((item) => remaining.delete(item));

    const range =
      segment.startDate && segment.endDate
        ? `${formatDayMonth(t, segment.startDate)}–${formatDayMonth(t, segment.endDate)}`.toUpperCase()
        : '';
    const count = plural(t, mine.length, '1 item', '{n} items');



    groups.push({
      key: segment.id,
      name: segment.name,
      meta: [range, count].filter(Boolean).join(' · '),
      days: toDays(t, mine),
    });
  }

  const leftovers = [...remaining];
  if (leftovers.length) {
    groups.push({
      key: '__ungrouped',
      // No header when there are no segments at all — the days stand alone.
      name: segments.length ? t('Not in a destination') : null,
      meta: '',
      days: toDays(t, leftovers),
    });
  }

  // Declared legs are kept even when empty: "the timeline builds around them",
  // so a destination you have not planned yet still has to show up and say so.
  return groups;
}
