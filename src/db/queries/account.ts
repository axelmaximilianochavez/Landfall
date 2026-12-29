import { and, eq, getTableName, inArray, isNull, ne, sql, type SQL } from 'drizzle-orm';

import { personBalances } from '@/lib/money';

import { db } from '../client';
import { useLiveTables } from '../live';
import { expenseShares, expenses, people, settlements, trips } from '../schema';

/** Your money in one currency, summed over every trip that totals in it. */
export type CurrencyTotals = {
  currency: string;
  /** What you put in. */
  paidMinor: number;
  /** Your share of what was spent. */
  shareMinor: number;
  /** paid − share + paid back. Positive: you are owed. Negative: you owe. */
  netMinor: number;
};

export type AccountSummary = {
  tripCount: number;
  /** Trips whose end date has not passed, or that have no dates yet. */
  upcomingCount: number;
  /** One entry per base currency, so yen and dollars are never added together. */
  money: CurrencyTotals[];
};

const ACCOUNT_TABLES = [trips, people, expenses, expenseShares, settlements].map(getTableName);

/**
 * Totals across every trip on this device, for the Account tab.
 *
 * Grouped by each trip's base currency rather than converted: a trip's
 * expenses are already frozen into its own base at the rate on the day, and
 * there is no shared rate between trips to bring them together honestly.
 */
export function useAccountSummary(today: string): { summary: AccountSummary | undefined; error?: Error } {
  const { data, error } = useLiveTables(
    () =>
      db.query.trips.findMany({
        where: isNull(trips.deletedAt),
        with: {
          people: true,
          expenses: {
            where: isNull(expenses.deletedAt),
            with: { shares: { where: isNull(expenseShares.deletedAt) } },
          },
          settlements: { where: isNull(settlements.deletedAt) },
        },
      }),
    ACCOUNT_TABLES,
    [today],
    'account'
  );

  if (!data) return { summary: undefined, error };

  const byCurrency = new Map<string, CurrencyTotals>();
  for (const trip of data) {
    const self = trip.people.find((p) => p.isSelf);
    if (!self || !trip.expenses.length) continue;

    const [mine] = personBalances(trip.expenses, [self.id], trip.baseCurrency, trip.settlements);
    const entry = byCurrency.get(trip.baseCurrency) ?? {
      currency: trip.baseCurrency,
      paidMinor: 0,
      shareMinor: 0,
      netMinor: 0,
    };
    entry.paidMinor += mine.paidMinor;
    entry.shareMinor += mine.shareMinor;
    entry.netMinor += mine.netMinor;
    byCurrency.set(trip.baseCurrency, entry);
  }

  return {
    summary: {
      tripCount: data.length,
      upcomingCount: data.filter((trip) => !trip.endDate || trip.endDate >= today).length,
      money: [...byCurrency.values()],
    },
    error,
  };
}

/**
 * You on every trip that is not deleted, where `changed` holds. Only these
 * rows are updated, so sync sends nothing for a name or photo that is the same.
 */
function selfRows(changed: SQL) {
  const liveTrips = db.select({ id: trips.id }).from(trips).where(isNull(trips.deletedAt));
  return and(eq(people.isSelf, true), inArray(people.tripId, liveTrips), changed);
}

/**
 * Renames you on every trip at once.
 *
 * Each trip carries its own `isSelf` row, so without this the avatars and the
 * People tab would keep saying "Me" after you set a name.
 */
export function renameSelf(name: string): void {
  db.update(people).set({ displayName: name }).where(selfRows(ne(people.displayName, name))).run();
}

/** Same as renameSelf, for your photo (from Google sign-in). */
export function setSelfPhoto(photo: string | null): void {
  db.update(people)
    .set({ avatarUri: photo })
    .where(selfRows(sql`${people.avatarUri} IS NOT ${photo}`))
    .run();
}
