// Test stand-in for expo-sqlite: the same sync calls drizzle makes,
// backed by Node's own SQLite. Every database is in memory.
import { DatabaseSync, type StatementSync } from 'node:sqlite';

type Params = unknown[] | undefined;

class Statement {
  stmt: StatementSync;

  constructor(stmt: StatementSync) {
    this.stmt = stmt;
  }

  executeSync(params: Params = []) {
    if (this.stmt.columns().length === 0) {
      const { changes, lastInsertRowid } = this.stmt.run(...(params as never[]));
      return {
        changes: Number(changes),
        lastInsertRowId: Number(lastInsertRowid),
        getAllSync: () => [],
        getFirstSync: () => null,
      };
    }
    const rows = this.stmt.all(...(params as never[]));
    return { changes: 0, lastInsertRowId: 0, getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
  }

  executeForRawResultSync(params: Params = []) {
    this.stmt.setReturnArrays(true);
    try {
      const rows = this.stmt.all(...(params as never[]));
      return { getAllSync: () => rows, getFirstSync: () => rows[0] ?? null };
    } finally {
      this.stmt.setReturnArrays(false);
    }
  }

  finalizeSync() {}
}

export class SQLiteDatabase {
  databasePath: string;
  /** The Node database, for tests that check rows directly. */
  raw = new DatabaseSync(':memory:');

  constructor(name: string) {
    this.databasePath = name;
  }

  prepareSync(sql: string) {
    return new Statement(this.raw.prepare(sql));
  }

  execSync(sql: string) {
    this.raw.exec(sql);
  }

  closeSync() {
    this.raw.close();
  }
}

export function openDatabaseSync(name: string) {
  return new SQLiteDatabase(name);
}

export function addDatabaseChangeListener() {
  return { remove() {} };
}
