import { eq, getTableName, inArray, sql } from 'drizzle-orm';
import { useEffect } from 'react';

import { logError } from '@/lib/error';

import { db } from '../client';
import { useLiveTables } from '../live';
import { expenses, items, people, settlements, unread, type Unread } from '../schema';

const UNREAD_TABLES = [unread, items, expenses, people, settlements].map(getTableName);

/** What is new, without things that were deleted since. */
export function findUnread() {
  return db
    .select({ id: unread.id, tripId: unread.tripId, kind: unread.kind })
    .from(unread)
    .leftJoin(items, eq(items.id, unread.id))
    .leftJoin(expenses, eq(expenses.id, unread.id))
    .leftJoin(people, eq(people.id, unread.id))
    .leftJoin(settlements, eq(settlements.id, unread.id))
    .where(
      sql`coalesce(${items.deletedAt}, ${expenses.deletedAt}, ${people.deletedAt}, ${settlements.deletedAt}) IS NULL`
    );
}

/** Friends' changes you have not opened yet, on one trip or on all. Live. */
export function useUnread(tripId?: string): Unread[] {
  const { data } = useLiveTables(findUnread, UNREAD_TABLES);
  return (data ?? []).filter((row) => !tripId || row.tripId === tripId);
}

export function markSeen(ids: string[]): void {
  db.delete(unread).where(inArray(unread.id, ids)).run();
}

/** Marks these as seen while the screen that shows them is open. */
export function useSeen(rows: Unread[]): void {
  const ids = rows.map((row) => row.id).join();
  useEffect(() => {
    if (!ids) return;
    try {
      markSeen(ids.split(','));
    } catch (error) {
      // They stay new. Not worth breaking the screen.
      logError(error, 'unread');
    }
  }, [ids]);
}
