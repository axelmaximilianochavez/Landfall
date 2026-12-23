import { integer, sqliteTable, text, uniqueIndex } from 'drizzle-orm/sqlite-core';

/**
 * Tables for sync. They live only on the phone and are never uploaded.
 *
 * sync_outbox: rows changed on this phone that the server does not have yet.
 * SQLite triggers fill it (see drizzle/0006_sync_outbox.sql), so every write
 * is caught, also ones that forget to say so. One entry per row: a newer
 * change replaces the old entry and gets a new, higher seq. A row saved from
 * the server also lands here, and sync removes it right away (db/sync/engine.ts).
 */
export const syncOutbox = sqliteTable(
  'sync_outbox',
  {
    seq: integer('seq').primaryKey({ autoIncrement: true }),
    tableName: text('table_name').notNull(),
    rowId: text('row_id').notNull(),
  },
  (t) => [uniqueIndex('sync_outbox_row').on(t.tableName, t.rowId)]
);

/** Small key/value settings for sync, e.g. the download cursor per table. */
export const syncState = sqliteTable('sync_state', {
  key: text('key').primaryKey(),
  value: text('value'),
});

/** Uploaded photo files to delete from the cloud, see db/sync/photo-files.ts. */
export const photoTrash = sqliteTable('photo_trash', {
  path: text('path').primaryKey(),
});

/**
 * Friends' changes you have not opened yet (db/sync/news.ts). One row per
 * thing to open, so 3 photos on one place are one.
 */
export const unread = sqliteTable('unread', {
  /** Id of the item, expense, person or settlement. For the event's own photos, the event's id. */
  id: text('id').primaryKey(),
  tripId: text('trip_id').notNull(),
  kind: text('kind').$type<UnreadKind>().notNull(),
});

export type UnreadKind = 'item' | 'expense' | 'person' | 'settlement' | 'photo';
export type Unread = typeof unread.$inferSelect;
export type SyncOutboxEntry = typeof syncOutbox.$inferSelect;
