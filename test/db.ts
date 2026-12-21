import { migrate } from 'drizzle-orm/expo-sqlite/migrator';
import type { DatabaseSync } from 'node:sqlite';

import { db, sqliteDb } from '../db/client';
import migrations from '../drizzle/migrations';

/**
 * The app's own database (db/client.ts), in memory, with every migration.
 * Each test file runs in its own process, so each file starts empty.
 */
export async function setupDatabase(): Promise<{ db: typeof db; raw: DatabaseSync }> {
  await migrate(db, migrations);
  return { db, raw: (sqliteDb as unknown as { raw: DatabaseSync }).raw };
}
