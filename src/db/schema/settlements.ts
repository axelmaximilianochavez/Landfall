import { relations } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { base } from './_base';
import { people } from './people';
import { trips } from './trips';

/**
 * A repayment that really happened: "Paola paid Mia ¥20,000 on the 5th".
 *
 * Unlike a balance, this is an event, so it is stored (see the note in
 * ./index.ts). Balances add these on top of the expenses. Undo is a soft
 * delete.
 */
export const settlements = sqliteTable(
  'settlements',
  {
    ...base(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),

    // RESTRICT like expenses.paid_by: you cannot remove someone with money
    // history on the trip.
    fromPersonId: text('from_person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),
    toPersonId: text('to_person_id')
      .notNull()
      .references(() => people.id, { onDelete: 'restrict' }),

    // MINOR UNITS, in the trip's base currency at the time. Kept so the
    // row still reads right on its own.
    amountMinor: integer('amount_minor').notNull(),
    currency: text('currency').notNull(),

    paidAt: integer('paid_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('settlements_trip_idx').on(t.tripId)],
);

export const settlementsRelations = relations(settlements, ({ one }) => ({
  trip: one(trips, { fields: [settlements.tripId], references: [trips.id] }),
}));

export type Settlement = typeof settlements.$inferSelect;
export type NewSettlement = typeof settlements.$inferInsert;
