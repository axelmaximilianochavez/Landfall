import type { ItemDetails, ItemKind } from '@/db/schema';

import type { T } from './i18n';

/**
 * Which reminders should exist, worked out from the itinerary alone.
 *
 * Pure on purpose: scheduling is a reconcile of this list against what the
 * phone already has queued (lib/use-reminders.ts), so the rules live here and
 * can be checked without a device.
 */

const HOUR = 60 * 60 * 1000;

/** Getting to a departure takes longer than getting to dinner. */
export const LEAD_TIME: Record<ItemKind, number> = {
  flight: 3 * HOUR,
  transport: 3 * HOUR,
  lodging: 1 * HOUR,
  activity: 1 * HOUR,
};

/** Prefix on every reminder this app schedules, so a reconcile never touches anything else. */
export const REMINDER_PREFIX = 'reminder:';

export type ReminderSource = {
  id: string;
  tripId: string;
  kind: ItemKind;
  title: string;
  startAt: Date | null;
  isAllDay: boolean;
  details: ItemDetails | null;
};

export type Reminder = {
  identifier: string;
  fireAt: Date;
  title: string;
  body: string;
  tripId: string;
  itemId: string;
};

function clockOf(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

function message(t: T, item: ReminderSource, startAt: Date): { title: string; body: string } {
  const at = clockOf(startAt);
  const d = item.details;

  if (d?.kind === 'flight') {
    const name = d.flightNumber ?? item.title;
    const airport = d.airportFromName ?? d.from;
    const from =
      airport && d.departureTerminal
        ? t('{airport}, Terminal {terminal}', { airport, terminal: d.departureTerminal })
        : airport;
    return {
      title: t('✈️ {name} departs in 3 hours', { name }),
      body: from
        ? t('Leaves {from} at {at}. Make sure you reach the airport on time.', { from, at })
        : t('Departs at {at}. Make sure you reach the airport on time.', { at }),
    };
  }
  if (d?.kind === 'transport') {
    const name = d.operator ?? item.title;
    return {
      title: t('🚆 {name} departs in 3 hours', { name }),
      body: d.from
        ? t('Leaves {from} at {at}. Make sure you reach the station on time.', { from: d.from, at })
        : t('Departs at {at}. Make sure you reach the station on time.', { at }),
    };
  }
  if (item.kind === 'lodging') {
    return {
      title: t('🛏️ Check-in at {place} in 1 hour', { place: item.title }),
      body:
        d?.kind === 'lodging' && d.address
          ? t('At {at} — {address}', { at, address: d.address })
          : t('Check-in is at {at}.', { at }),
    };
  }
  return {
    title: t('📍 {place} in 1 hour', { place: item.title }),
    body: t('You planned to be there at {at}. Time to start heading over.', { at }),
  };
}

/**
 * One reminder per item that has a clock time and is still ahead.
 *
 * No time means no reminder: an all-day item has no "1 hour before", and
 * guessing one would fire at 23:00 the night before. A reminder whose moment
 * has already passed is dropped rather than fired late — a "3 hours to go"
 * alert 40 minutes before boarding is wrong, not helpful.
 */
export function planReminders(t: T, items: ReminderSource[], now: Date = new Date()): Reminder[] {
  return items.flatMap((item) => {
    if (!item.startAt || item.isAllDay) return [];
    const fireAt = new Date(item.startAt.getTime() - LEAD_TIME[item.kind]);
    if (fireAt <= now) return [];
    return [
      {
        identifier: `${REMINDER_PREFIX}${item.id}`,
        fireAt,
        ...message(t, item, item.startAt),
        tripId: item.tripId,
        itemId: item.id,
      },
    ];
  });
}
