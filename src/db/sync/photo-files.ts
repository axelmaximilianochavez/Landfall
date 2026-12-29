import { sql } from 'drizzle-orm';

import { pairId } from '@/lib/id';

import type { db } from '../client';

/**
 * Sends photo files to the cloud, after the rows are synced (db/sync/index.ts).
 *
 * A photo waits while it has a file on this phone and no storage_path. Once
 * uploaded, storage_path is saved on its row, and sync tells the friends'
 * phones, which load it from there (lib/photo-source.ts).
 */

type Db = typeof db;

/** The files on this phone and in the cloud: lib/photo-storage.ts, or a fake in tests. */
export interface PhotoFiles {
  /** False for a photo taken on another phone. */
  isOnPhone(uri: string): boolean;
  /** Uploads a small copy. False if the picture cannot be read. */
  upload(uri: string, path: string): Promise<boolean>;
  remove(paths: string[]): Promise<void>;
}

const PHOTOS = sql`
  photos LEFT JOIN items ON items.id = photos.item_id JOIN trips ON trips.id = photos.trip_id
  WHERE photos.deleted_at IS NULL AND items.deleted_at IS NULL AND trips.deleted_at IS NULL`;
const EXPENSES = sql`
  expenses JOIN trips ON trips.id = expenses.trip_id
  WHERE expenses.deleted_at IS NULL AND trips.deleted_at IS NULL`;

type Waiting = { kind: 'photos' | 'expenses'; id: string; trip_id: string; uri: string };

/** Uploads every photo that waits. `onLeft` gets how many are left. */
export async function uploadPhotos(db: Db, files: PhotoFiles, onLeft: (left: number) => void): Promise<void> {
  const waiting = db
    .all<Waiting>(
      sql`
      SELECT 'photos' AS kind, photos.id, photos.trip_id, photos.uri FROM ${PHOTOS} AND photos.storage_path IS NULL
      UNION ALL
      SELECT 'expenses', expenses.id, expenses.trip_id, expenses.receipt_uri FROM ${EXPENSES}
        AND coalesce(expenses.storage_path, '') = '' AND expenses.receipt_uri IS NOT NULL`
    )
    .filter((row) => files.isOnPhone(row.uri));

  for (const [index, { kind, id, trip_id, uri }] of waiting.entries()) {
    onLeft(waiting.length - index);
    // The same picture always gets the same name, so a retry never makes a second file.
    const path = `${trip_id}/${pairId(id, uri)}.jpg`;
    if (!(await files.upload(uri, path))) continue;

    const column = sql.identifier(kind === 'photos' ? 'uri' : 'receipt_uri');
    // Always newer than the row, also when a friend's clock is ahead.
    const { changes } = db.run(sql`
      UPDATE ${sql.identifier(kind)} SET storage_path = ${path}, updated_at = max(${Date.now()}, updated_at + 1)
      WHERE id = ${id} AND ${column} = ${uri} AND deleted_at IS NULL`);
    // Removed or changed during the upload: nobody needs the file.
    if (!changes) db.run(sql`INSERT OR IGNORE INTO photo_trash (path) VALUES (${path})`);
  }
  onLeft(0);
}

/**
 * Deletes files nobody needs any more. Only when every change is sent, so a
 * friend never gets a row whose file is gone, and never a file still in use
 * (e.g. a friend's newer edit brought the photo back).
 */
export async function emptyPhotoTrash(db: Db, files: PhotoFiles): Promise<void> {
  if (db.get(sql`SELECT 1 FROM sync_outbox LIMIT 1`)) return;
  const paths = db
    .all<{ path: string }>(
      sql`
      SELECT path FROM photo_trash
      WHERE path NOT IN (SELECT photos.storage_path FROM ${PHOTOS} AND photos.storage_path IS NOT NULL)
        AND path NOT IN (SELECT expenses.storage_path FROM ${EXPENSES} AND expenses.storage_path IS NOT NULL)
      LIMIT 500`
    )
    .map((row) => row.path);
  if (!paths.length) return;
  await files.remove(paths);
  for (const path of paths) db.run(sql`DELETE FROM photo_trash WHERE path = ${path}`);
}
