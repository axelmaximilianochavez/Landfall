import { relations } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { base } from './_base';
import { expenseShares } from './expense-shares';
import { items } from './items';
import { people } from './people';
import { trips } from './trips';

export type SplitMode = 'equal' | 'exact' | 'shares';

export const expenses = sqliteTable(
  'expenses',
  {
    ...base(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),

    description: text('description').notNull(),
    category: text('category'), // 'food' | 'transport' | 'lodging' | ...

    // MINOR UNITS, INTEGER. 1234 = ¥1234 = $12.34.
    // Never a float. 0.1 + 0.2 !== 0.3 and you cannot settle up
    // a trip with rounding drift in the balances.
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),

    // Rate used to convert to trips.baseCurrency, captured at entry
    // time and frozen. Stored * 1e6, per WHOLE unit: 1 EUR = ¥174.42
    // is 174_420_000. Small rates have decimals, and SQLite keeps them:
    // 1 VND = €0.0000358 is 35.839559. 0 means saved offline, rate
    // still to fetch (lib/money.ts RATE_PENDING).
    // If you look the rate up fresh on every render, last week's
    // dinner changes price every time you open the app.
    rateToBaseMicros: integer('rate_to_base_micros').notNull().default(1_000_000),

    // RESTRICT deliberately: you cannot remove someone who has paid for
    // something. Note this makes a one-statement trip delete impossible —
    // delete a trip's expenses first, in a transaction. See db/schema/index.ts.
    paidByPersonId: text('paid_by_person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),

    splitMode: text('split_mode').$type<SplitMode>().notNull().default('equal'),

    spentAt: integer('spent_at', { mode: 'timestamp_ms' }).notNull(),

    // Optional link to the itinerary entry this belongs to, so a hotel
    // booking and its cost are the same thing in the UI.
    itemId: text('item_id').references(() => items.id, { onDelete: 'set null' }),

    // A photo for this expense: the receipt, the meal. Taken with the camera
    // (it lives in the phone's Landfall album) or picked from the gallery (a
    // copy in the app's own files). The column kept its first name.
    // Only on the phone that added it.
    photoUri: text('receipt_uri'),
    // The copy in the cloud, once uploaded (db/sync/photo-files.ts). '' means
    // the last photo was removed or changed, so other phones forget it too.
    storagePath: text('storage_path'),

    /** A free memo, e.g. "paid with the hotel card, tip included". */
    notes: text('notes'),
  },
  (t) => [
    index('expenses_trip_spent_idx').on(t.tripId, t.spentAt),
    index('expenses_payer_idx').on(t.paidByPersonId),
  ],
);

export const expensesRelations = relations(expenses, ({ one, many }) => ({
  trip: one(trips, { fields: [expenses.tripId], references: [trips.id] }),
  paidBy: one(people, {
    fields: [expenses.paidByPersonId],
    references: [people.id],
  }),
  item: one(items, { fields: [expenses.itemId], references: [items.id] }),
  shares: many(expenseShares),
}));

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;
