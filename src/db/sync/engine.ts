import { sql, type SQL } from 'drizzle-orm';
import type { ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';
import { prettifyError } from 'zod';

import { logError } from '@/lib/error';
import { getT } from '@/lib/i18n';
import { pairId } from '@/lib/id';

import type * as schema from '../schema';
import { noteNews } from './news';
import type { ChangedRow } from './sync-types';
import { SYNC_TABLES, toPhone, toServer, type Row, type TableSpec } from './tables';

/**
 * Sync between this phone's SQLite and the server.
 *
 * - Upload: rows in sync_outbox (filled by triggers, see db/schema/sync.ts).
 * - Download: rows the server changed after the last download, by the
 *   server's own clock (server_updated_at), never the phone's.
 * - Last write wins per row, by updated_at. The server does the same.
 *
 * The server is behind the Remote interface: db/sync/remote.ts talks to
 * Supabase, the tests use a fake.
 */

type Db = ExpoSQLiteDatabase<typeof schema>;
type Tx = Parameters<Parameters<Db['transaction']>[0]>[0];
type Runner = Db | Tx;

/** Where a download stopped: the last row's server time and id. */
export type Cursor = { at: string; id: string };

export interface Remote {
  /** Inserts or updates rows. Throws RejectedError if the server says no. */
  upsert(table: string, rows: Row[]): Promise<void>;
  /** Rows changed after `after`, oldest first, at most `limit`. */
  changes(table: string, after: Cursor, limit: number): Promise<ChangedRow[]>;
  /** Trips the signed-in user is a member of. */
  myTripIds(): Promise<string[]>;
}

/**
 * The server refused these rows, e.g. a rule (RLS) or a missing parent.
 * Other errors, like no network, stop the whole sync instead.
 */
export class RejectedError extends Error {
  code: string;

  constructor(message: string, code: string) {
    super(message);
    this.code = code;
  }
}

/** This phone's trips were synced with another account. */
export class OtherAccountError extends Error {
  constructor() {
    super(getT()('The events on this phone belong to another Landfall account. Sign in with that account to sync.'));
  }
}

export type SyncResult = {
  /** Rows sent to the server. */
  pushed: number;
  /** Rows the server refused. They stay in the outbox and are tried again. */
  failed: number;
  /** Why the first of them was refused, e.g. 'places: invalid input…'. */
  reason?: string;
  /** Rows saved from the server. */
  pulled: number;
};

const PAGE = 500;
// A row can show up late: its server time is from when its change started,
// not when it was saved. So each download looks back a little.
const OVERLAP_MS = 2 * 60_000;
const ZERO_ID = '00000000-0000-0000-0000-000000000000';
/** Every synced column, to notice when an app update adds one. */
const COLUMNS = SYNC_TABLES.map((spec) => `${spec.name}:${spec.columns.map((c) => c.name)}`).join(';');
const START: Cursor = { at: '1970-01-01T00:00:00+00:00', id: ZERO_ID };

/**
 * One full sync: get the rows ready, upload, then download (if `pull`).
 * The first sync for an account also runs `backup` and gives old join rows
 * their pairId.
 */
export async function sync(
  db: Db,
  remote: Remote,
  userId: string,
  options: { pull: boolean; backup?: () => void }
): Promise<SyncResult> {
  const account = getState(db, 'account_id');
  if (account && account !== userId) throw new OtherAccountError();
  if (!account) {
    options.backup?.();
    db.transaction((tx) => {
      for (const spec of SYNC_TABLES) if (spec.pair) givePairIds(tx, spec.name, spec.pair.parent);
      setState(tx, 'account_id', userId);
    });
  }

  prepare(db, userId);
  const sent = await push(db, remote);
  const pulled = options.pull ? await pull(db, remote, userId) : 0;
  return { ...sent, pulled };
}

const LIVE_TRIPS = sql`SELECT id FROM trips WHERE deleted_at IS NULL`;

/**
 * Fills in what the server needs, on trips that are not deleted. Safe to run
 * before every sync.
 * - A trip with no owner is yours: the server only takes new trips you own.
 * - Your own person on each trip gets your account id.
 * - Made-up 'local:' account ids (from before sign-in existed) are removed.
 */
export function prepare(db: Db, userId: string) {
  const now = Date.now();
  db.transaction((tx) => {
    tx.run(sql`
      UPDATE trips SET owner_user_id = ${userId}, updated_at = ${now}
      WHERE owner_user_id IS NULL AND deleted_at IS NULL`);
    tx.run(sql`
      UPDATE people SET user_id = ${userId}, updated_at = ${now}
      WHERE is_self = 1 AND (user_id IS NULL OR user_id LIKE 'local:%') AND trip_id IN (${LIVE_TRIPS})`);
    tx.run(sql`
      UPDATE people SET user_id = NULL, updated_at = ${now}
      WHERE user_id LIKE 'local:%' AND trip_id IN (${LIVE_TRIPS})`);
  });
}

/**
 * SQL filter: the rows of this table worth sending. Rows in a deleted trip
 * are not: the trip's own row carries the delete. A deleted trip with no
 * owner was never sent (sending needs an owner), so the server never needs it.
 */
function worthSending(spec: TableSpec): SQL {
  if (spec.name === 'trips') return sql`(deleted_at IS NULL OR owner_user_id IS NOT NULL)`;
  if (spec.pair) {
    const parents = sql`SELECT id FROM ${sql.identifier(spec.pair.table)} WHERE trip_id IN (${LIVE_TRIPS})`;
    return sql`${sql.identifier(spec.pair.parent)} IN (${parents})`;
  }
  return sql`trip_id IN (${LIVE_TRIPS})`;
}

/** Rows made before pairId existed get their pairId now, before any upload. */
function givePairIds(tx: Tx, name: string, parent: string) {
  const table = sql.identifier(name);
  const rows = tx.all<{ id: string; parent: string; person_id: string }>(
    sql`SELECT id, ${sql.identifier(parent)} AS parent, person_id FROM ${table}`
  );
  for (const row of rows) {
    const id = pairId(row.parent, row.person_id);
    if (id !== row.id) tx.run(sql`UPDATE ${table} SET id = ${id} WHERE id = ${row.id}`);
  }
}

/** Uploads the outbox, parents first. */
export async function push(db: Db, remote: Remote): Promise<Omit<SyncResult, 'pulled'>> {
  const maxSeq = db.get<{ seq: number | null }>(sql`SELECT max(seq) AS seq FROM sync_outbox`)?.seq;
  if (!maxSeq) return { pushed: 0, failed: 0 };
  const entries = db.all<{ table_name: string; row_id: string }>(
    sql`SELECT table_name, row_id FROM sync_outbox WHERE seq <= ${maxSeq}`
  );

  let pushed = 0;
  const refused: { table: string; id: string; reason: string }[] = [];
  for (const spec of SYNC_TABLES) {
    const ids = entries.filter((entry) => entry.table_name === spec.name).map((entry) => entry.row_id);
    for (const chunk of chunks(ids, 200)) {
      // A row that is gone (e.g. it got its pairId) or not worth sending is
      // skipped, and leaves the outbox below.
      const rows = db
        .all<Row>(
          sql`SELECT * FROM ${sql.identifier(spec.name)} WHERE id IN (${list(chunk)}) AND ${worthSending(spec)}`
        )
        .map((row) => toServer(spec, row));
      if (!rows.length) continue;
      const failed = await upload(remote, spec.name, rows);
      pushed += rows.length - failed.length;
      refused.push(...failed);
    }
  }

  // Everything up to maxSeq is done, except refused rows. A row changed
  // during the upload has a newer entry, which stays.
  db.transaction((tx) => {
    tx.run(sql`DELETE FROM sync_outbox WHERE seq <= ${maxSeq}`);
    for (const { table, id } of refused) {
      tx.run(sql`INSERT OR IGNORE INTO sync_outbox (table_name, row_id) VALUES (${table}, ${id})`);
    }
  });
  return { pushed, failed: refused.length, reason: refused[0] && `${refused[0].table}: ${refused[0].reason}` };
}

/**
 * Sends rows in one request. If the server refuses the batch, sends them one
 * by one, so one bad row does not hold back the others. Returns the refused rows.
 */
async function upload(
  remote: Remote,
  table: string,
  rows: Row[]
): Promise<{ table: string; id: string; reason: string }[]> {
  try {
    await remote.upsert(table, rows);
    return [];
  } catch (error) {
    if (!(error instanceof RejectedError)) throw error;
    if (rows.length === 1) return [{ table, id: rows[0].id as string, reason: error.message }];
  }
  const refused = [];
  for (const row of rows) refused.push(...(await upload(remote, table, [row])));
  return refused;
}

/** Downloads what changed on the server since the last download, parents first. */
export async function pull(db: Db, remote: Remote, userId: string): Promise<number> {
  // A trip this phone has never seen (joined here or on another phone) has
  // rows older than the saved cursors, so download everything once more.
  // Kept until that is done, or a lost connection would leave half a trip.
  const known = new Set(db.all<{ id: string }>(sql`SELECT id FROM trips`).map((row) => row.id));
  const unfinished = JSON.parse(getState(db, 'joining') ?? '[]') as string[];
  const joining = new Set([...unfinished, ...(await remote.myTripIds()).filter((id) => !known.has(id))]);
  if (joining.size) setState(db, 'joining', JSON.stringify([...joining]));
  // Also after an app update that syncs new columns: the old app left them out.
  const updated = getState(db, 'columns') !== COLUMNS;
  const fresh = updated || joining.size > 0;

  let pulled = 0;
  for (const spec of SYNC_TABLES) {
    const saved = fresh ? null : readCursor(db, spec.name);
    let after = saved ? lookBack(saved) : START;
    let newest: Cursor | null = null;
    let complete = true;
    for (;;) {
      const rows = await remote.changes(spec.name, after, PAGE);
      const result = save(db, spec, rows, userId, updated, joining);
      pulled += result.saved;
      complete &&= result.complete;
      if (rows.length) {
        const last = rows[rows.length - 1];
        after = { at: last.server_updated_at, id: last.id };
        newest = after;
      }
      if (rows.length < PAGE) break;
    }
    // If a row could not be saved (its parent is not here yet), keep the
    // old cursor, so the next sync tries it again.
    if (complete && newest) writeCursor(db, spec.name, newest);
  }
  if (updated) setState(db, 'columns', COLUMNS);
  if (joining.size) setState(db, 'joining', '[]');
  return pulled;
}

/**
 * Saves downloaded rows. Last write wins: a row is only taken if it is newer
 * than the phone's copy, and then the phone's own pending change is dropped.
 * `again` also takes rows that are equally new. In a trip you are `joining`,
 * nothing counts as news: all of it is new to you.
 */
function save(
  db: Db,
  spec: TableSpec,
  rows: ChangedRow[],
  userId: string,
  again: boolean,
  joining: Set<string>
): { saved: number; complete: boolean } {
  if (!rows.length) return { saved: 0, complete: true };
  const table = sql.identifier(spec.name);
  let saved = 0;
  let complete = true;

  db.transaction((tx) => {
    const ids = rows.map((row) => row.id);
    const mine = new Map(
      tx
        .all<Row>(sql`SELECT * FROM ${table} WHERE id IN (${list(ids)})`)
        .map((row) => [row.id as string, row])
    );

    for (const row of rows) {
      const old = mine.get(row.id);
      const age = old ? (row.updated_at as number) - (old.updated_at as number) : 1;
      if (age < 0 || (age === 0 && !again)) continue;

      // A wrong row is not saved. The next sync asks for it again.
      const wrong = spec.answer.safeParse(row).error;
      if (wrong) {
        logError(new Error(`${spec.name}: ${prettifyError(wrong)}`), 'sync row');
        complete = false;
        continue;
      }

      const values = toPhone(spec, row);
      if (spec.name === 'people') values.is_self = row.user_id === userId ? 1 : 0;
      // Required on the phone, but not sent: keep this phone's own file.
      if (spec.name === 'photos') {
        values.uri = sql`coalesce((SELECT uri FROM photos WHERE id = ${row.id}), '')`;
      }
      // A friend removed or changed the photo: forget the old file on this
      // phone, or it would show here and be uploaded again.
      if (spec.name === 'expenses' && age > 0 && row.storage_path != null) {
        values.receipt_uri = sql`(
          SELECT receipt_uri FROM expenses WHERE id = ${row.id} AND storage_path = ${row.storage_path})`;
      }
      try {
        // A savepoint: if the row fails, only this row is undone.
        tx.transaction((one) => {
          if (spec.pair) {
            // Never happens while every pair row has its pairId; here so a stray
            // old row cannot block the download forever.
            one.run(sql`
              DELETE FROM ${table} WHERE ${sql.identifier(spec.pair.parent)} = ${values[spec.pair.parent]}
                AND person_id = ${values.person_id} AND id <> ${values.id}`);
          }
          one.run(upsertSql(spec.name, values));
          // The row is the server's now: no upload for it, and a pending
          // older change from this phone is dropped.
          one.run(sql`DELETE FROM sync_outbox WHERE table_name = ${spec.name} AND row_id = ${row.id}`);
          if (age > 0 && !joining.has(row.trip_id as string)) noteNews(one, spec, row, old, userId);
        });
        saved++;
      } catch {
        complete = false;
      }
    }
  });
  return { saved, complete };
}

/** INSERT, or UPDATE if the id is there. Never REPLACE: that would delete and cascade. */
function upsertSql(name: string, values: Row): SQL {
  const columns = Object.keys(values);
  const names = sql.join(columns.map((column) => sql.identifier(column)), sql`, `);
  const updates = sql.join(
    columns
      .filter((column) => column !== 'id')
      .map((column) => sql`${sql.identifier(column)} = excluded.${sql.identifier(column)}`),
    sql`, `
  );
  return sql`
    INSERT INTO ${sql.identifier(name)} (${names}) VALUES (${list(columns.map((column) => values[column]))})
    ON CONFLICT (id) DO UPDATE SET ${updates}`;
}

/** The saved cursor, moved back by OVERLAP_MS. */
function lookBack(cursor: Cursor): Cursor {
  // Postgres gives microseconds; Date.parse wants at most milliseconds.
  const ms = Date.parse(cursor.at.replace(/(\.\d{3})\d+/, '$1'));
  if (Number.isNaN(ms)) return START;
  return { at: new Date(ms - OVERLAP_MS).toISOString(), id: ZERO_ID };
}

function readCursor(db: Db, table: string): Cursor | null {
  const value = getState(db, `cursor:${table}`);
  return value ? (JSON.parse(value) as Cursor) : null;
}

function writeCursor(db: Db, table: string, cursor: Cursor) {
  setState(db, `cursor:${table}`, JSON.stringify(cursor));
}

/** A value from sync_state, the phone's small key/value table. */
export function getState(db: Runner, key: string): string | null {
  return db.get<{ value: string | null }>(sql`SELECT value FROM sync_state WHERE key = ${key}`)?.value ?? null;
}

export function setState(db: Runner, key: string, value: string) {
  db.run(sql`
    INSERT INTO sync_state (key, value) VALUES (${key}, ${value})
    ON CONFLICT (key) DO UPDATE SET value = excluded.value`);
}

/** `a, b, c` as SQL parameters. */
function list(values: unknown[]): SQL {
  return sql.join(
    values.map((value) => sql`${value}`),
    sql`, `
  );
}

function chunks<T>(items: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}
