import { and, eq, getTableName, isNotNull, isNull } from 'drizzle-orm';

import type { ReminderSource } from '@/lib/reminders';

import { db } from '../client';
import { useLiveTables } from '../live';
import { items, trips } from '../schema';

const REMINDER_TABLES = [items, trips].map(getTableName);

/**
 * Every timed item on every live trip — the input to the reminder reconcile.
 * Watches trips too, so deleting a trip takes its reminders with it.
 */
export function useReminderSources(): ReminderSource[] | undefined {
  const { data } = useLiveTables(
    () =>
      db
        .select({
          id: items.id,
          tripId: items.tripId,
          kind: items.kind,
          title: items.title,
          startAt: items.startAt,
          isAllDay: items.isAllDay,
          details: items.details,
        })
        .from(items)
        .innerJoin(trips, eq(trips.id, items.tripId))
        .where(and(isNull(items.deletedAt), isNull(trips.deletedAt), isNotNull(items.startAt))),
    REMINDER_TABLES
  );
  return data as ReminderSource[] | undefined;
}
