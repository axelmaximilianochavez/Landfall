import { relations } from 'drizzle-orm';
import { index, integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

import { base } from './_base';
import { items } from './items';
import { trips } from './trips';

/**
 * A photo taken at a stay or a place, or of an event without a timeline.
 *
 * The image itself is NOT in the database: it is saved to the phone's own
 * library, in a "Landfall" album, like any camera photo. This row only points
 * at it, and adds what the library does not know — the title, and which item
 * it belongs to. A small copy goes to the cloud for the friends on the trip
 * (db/sync/photo-files.ts).
 *
 * Location is where the phone was when the photo was taken, which is not
 * necessarily the item's pin: the view from the hotel roof, the stall three
 * streets from the market entrance.
 */
export const photos = sqliteTable(
  'photos',
  {
    ...base(),
    tripId: text('trip_id')
      .notNull()
      .references(() => trips.id, { onDelete: 'cascade' }),
    // The stay or place. Null: it belongs to the event itself.
    itemId: text('item_id')
      .references(() => items.id, { onDelete: 'cascade' }),

    // The media library's id for the asset, and a uri the app can render.
    // Only on the phone that took it: '' on the others.
    assetId: text('asset_id'),
    uri: text('uri').notNull(),
    // The copy in the cloud, once uploaded.
    storagePath: text('storage_path'),

    title: text('title'),

    // REAL, unlike places.lat/lng: a coordinate is a fraction by nature.
    lat: real('lat'),
    lng: real('lng'),
    /** Reverse-geocoded at capture, e.g. 'Jongno-gu, Seoul'. */
    locationLabel: text('location_label'),

    takenAt: integer('taken_at', { mode: 'timestamp_ms' }).notNull(),
  },
  (t) => [index('photos_item_idx').on(t.itemId, t.takenAt)]
);

export const photosRelations = relations(photos, ({ one }) => ({
  trip: one(trips, { fields: [photos.tripId], references: [trips.id] }),
  item: one(items, { fields: [photos.itemId], references: [items.id] }),
}));

export type Photo = typeof photos.$inferSelect;
export type NewPhoto = typeof photos.$inferInsert;
