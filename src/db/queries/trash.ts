import type { Tx } from '../client';
import { photoTrash } from '../schema';

/** These uploaded files are not needed any more. Sync deletes them (db/sync/photo-files.ts). */
export function trashPhotos(tx: Tx, rows: { storagePath: string | null }[]): void {
  const files = rows.flatMap((row) => (row.storagePath ? [{ path: row.storagePath }] : []));
  if (files.length) tx.insert(photoTrash).values(files).onConflictDoNothing().run();
}
