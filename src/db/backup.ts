import { Directory, File } from 'expo-file-system';
import { backupDatabaseSync, defaultDatabaseDirectory, openDatabaseSync } from 'expo-sqlite';

import { DATABASE_NAME, sqliteDb } from './client';

/**
 * Copies the whole database into a new file next to it, e.g. before the
 * first sync, so a bad sync can still be undone. Returns the file name.
 */
export function backupDatabase(label: string): string {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
  const name = DATABASE_NAME.replace(/\.db$/, `-${label}-${stamp}.db`);
  const copy = openDatabaseSync(name);
  try {
    backupDatabaseSync({ sourceDatabase: sqliteDb, destDatabase: copy });
  } finally {
    copy.closeSync();
  }
  return name;
}

/** Deletes every copy made by backupDatabase. */
export function deleteBackups(): void {
  const start = DATABASE_NAME.replace(/\.db$/, '-');
  // The folder comes without file://, and Directory needs it.
  for (const item of new Directory(`file://${defaultDatabaseDirectory}`).list()) {
    if (item instanceof File && item.name.startsWith(start)) item.delete();
  }
}
