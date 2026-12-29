import { sql } from 'drizzle-orm';

import type { db } from './client';
import { SYNC_TABLES } from './sync/tables';

type Db = typeof db;

/** Empties every table on this phone, also ones we add later. */
export function eraseDatabase(db: Db): void {
  const all = db
    .all<{ name: string }>(
      sql`SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT GLOB 'sqlite_*' AND name <> '__drizzle_migrations'`
    )
    .map((table) => table.name);
  // Children first. The sync's own tables last: triggers write to them.
  const synced = SYNC_TABLES.map((table) => table.name as string).reverse();
  const names = [...synced, ...all.filter((name) => !synced.includes(name))];

  db.transaction((tx) => {
    // "WHERE true": without it SQLite does not tell the open screens.
    for (const name of names) tx.run(sql`DELETE FROM ${sql.identifier(name)} WHERE true`);
  });
}

/** The two things only the server can do: lib/delete-account.ts, or a fake in tests. */
export type AccountServer = {
  /** Deletes the account, or answers with photo files to remove first. */
  deleteAccount(): Promise<string[]>;
  removeFiles(paths: string[]): Promise<void>;
};

// Each round is up to 500 files, so this is far more than anyone has.
const MAX_ROUNDS = 100;

/** Deletes the account on the server (*_delete_account.sql). */
export async function eraseAccount(server: AccountServer): Promise<void> {
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const files = await server.deleteAccount();
    if (!files.length) return;
    await server.removeFiles(files);
  }
  throw new Error('The photo files could not be removed.');
}
