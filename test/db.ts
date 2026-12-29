import { drizzle } from 'drizzle-orm/expo-sqlite';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import { openDatabaseSync } from 'expo-sqlite';
import type { DatabaseSync } from 'node:sqlite';

import { db, sqliteDb } from '../src/db/client';
import * as schema from '../src/db/schema';
import migrations from '../drizzle/migrations';

/**
 * The app's own database (db/client.ts), in memory, with every migration.
 * Each test file runs in its own process, so each file starts empty.
 */
export async function setupDatabase(): Promise<{ db: typeof db; raw: DatabaseSync }> {
  await migrate(db, migrations);
  return { db, raw: (sqliteDb as unknown as { raw: DatabaseSync }).raw };
}

/** Another phone: its own empty database, set up like db/client.ts. */
export async function setupPhone(name: string): Promise<{ db: typeof db; raw: DatabaseSync }> {
  const sqlite = openDatabaseSync(name);
  sqlite.execSync('PRAGMA foreign_keys = ON;');
  const phone = drizzle(sqlite, { schema });
  await migrate(phone, migrations);
  return { db: phone, raw: (sqlite as unknown as { raw: DatabaseSync }).raw };
}
