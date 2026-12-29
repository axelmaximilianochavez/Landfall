import { relations } from 'drizzle-orm';
import { index, integer, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { base } from './_base';
import { expenses } from './expenses';
import { items } from './items';
import { people } from './people';
import { photos } from './photos';
import { places } from './places';
import { segments } from './segments';
import { settlements } from './settlements';

export type EventKind = 'trip' | 'day' | 'hangout' | 'costs';

/** An event: a trip, a day plan, a hangout. The app calls it "event", the code "trip". */
export const trips = sqliteTable(
  'trips',
  {
    ...base(),
    title: text('title').notNull(),

    // What it is, and what it uses: see lib/features.ts.
    kind: text('kind').$type<EventKind>().notNull().default('trip'),
    hasTimeline: integer('has_timeline', { mode: 'boolean' }).notNull().default(true),
    hasExpenses: integer('has_expenses', { mode: 'boolean' }).notNull().default(true),
    hasPhotos: integer('has_photos', { mode: 'boolean' }).notNull().default(true),

    // Local dates, no time component -> ISO 'YYYY-MM-DD' strings.
    // Do NOT store these as instants; "the trip starts on the 3rd"
    // is a calendar fact, not a moment in time.
    startDate: text('start_date'),
    endDate: text('end_date'),

    // Currency everything gets normalised to for trip totals. ISO 4217.
    baseCurrency: text('base_currency').notNull().default('JPY'),

    coverImageUri: text('cover_image_uri'),
    notes: text('notes'),

    // The group's shared Google Photos album. Only the link: see lib/album.ts.
    albumUrl: text('album_url'),

    // Set while the plan is locked. Only the creator can (*_trip_lock.sql).
    lockedAt: integer('locked_at', { mode: 'timestamp_ms' }),

    // Phase 2: server id of the owning account. Null while local-only.
    ownerUserId: text('owner_user_id'),
  },
  (t) => [index('trips_start_date_idx').on(t.startDate)],
);

export const tripsRelations = relations(trips, ({ many }) => ({
  segments: many(segments),
  people: many(people),
  places: many(places),
  items: many(items),
  expenses: many(expenses),
  photos: many(photos),
  settlements: many(settlements),
}));

export type Trip = typeof trips.$inferSelect;
export type NewTrip = typeof trips.$inferInsert;
