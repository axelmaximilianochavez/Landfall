import { readdirSync, readFileSync } from 'node:fs';

import { RejectedError, type Cursor, type Remote } from '../src/db/sync/engine';
import type { Row } from '../src/db/sync/tables';

const MIGRATIONS = new URL('../supabase/migrations/', import.meta.url);

/** 'table.column' -> its type on the server, and if it always has a value. Read from the migrations. */
export function serverColumns(): Map<string, { type: string; required: boolean }> {
  const columns = new Map<string, { type: string; required: boolean }>();
  for (const file of readdirSync(MIGRATIONS).sort()) {
    const sql = readFileSync(new URL(file, MIGRATIONS), 'utf8');
    for (const [, table, body] of sql.matchAll(/(?:create|alter) table public\.(\w+)([^;]*);/g)) {
      for (const [, column, type, rest] of body.matchAll(/^\s+(?:(?:add|alter) column )?(\w+) (?:type )?(\w+)(.*)/gm)) {
        const name = `${table}.${column}`;
        const old = columns.get(name);
        if (type === 'drop' && old) old.required = false;
        else if (old) old.type = type;
        else columns.set(name, { type, required: /not null|primary key/.test(rest) });
      }
    }
  }
  return columns;
}

const WHOLE_NUMBERS = new Set(
  [...serverColumns()].filter(([, { type }]) => type === 'integer' || type === 'bigint').map(([name]) => name)
);
/** Columns an older app does not send yet, and what the server puts there. */
const DEFAULTS: Record<string, Row> = {
  trips: { kind: 'trip', has_timeline: true, has_expenses: true, has_photos: true },
};
/** What a trip's lock stops. */
const PLAN = new Set(['segments', 'places', 'items', 'item_people']);

/**
 * A small stand-in for Supabase with the rules of supabase/migrations:
 * members only, you add and delete only trips you own, a locked plan stays, no decimals in whole-number
 * columns, last write wins by updated_at, and server_updated_at from the
 * server's clock, in microseconds like Postgres.
 */
export class FakeServer {
  private tables = new Map<string, Map<string, Row>>();
  private members = new Map<string, Set<string>>();
  private deleted = new Set<string>();
  private clock = Date.UTC(2026, 11, 21) * 1000; // microseconds
  /** Runs before each download page, to change the server in the middle of a sync. */
  beforeChanges?: (table: string) => void;

  table(name: string): Map<string, Row> {
    if (!this.tables.has(name)) this.tables.set(name, new Map());
    return this.tables.get(name)!;
  }

  /** Moves the server clock forward. */
  wait(ms: number) {
    this.clock += ms * 1000;
  }

  /** Like join_trip: adds the user to the trip and to its people. */
  join(tripId: string, userId: string, personId: string, name: string) {
    this.addMember(tripId, userId);
    const now = Date.now();
    this.write(userId, 'people', [
      {
        id: personId,
        created_at: now,
        updated_at: now,
        deleted_at: null,
        trip_id: tripId,
        display_name: name,
        avatar_uri: null,
        email: null,
        invited_at: null,
        user_id: userId,
      },
    ]);
  }

  /** Like join_trip with a pick: links a typed person to the user, with a newer updated_at. */
  claim(tripId: string, userId: string, personId: string) {
    this.addMember(tripId, userId);
    const old = this.table('people').get(personId)!;
    const updatedAt = Math.max(Date.now(), (old.updated_at as number) + 1);
    this.write(userId, 'people', [{ ...old, user_id: userId, updated_at: updatedAt }]);
  }

  /** Like delete_my_account: shared trips stay and get a new owner, the person loses the account. */
  deleteAccount(userId: string) {
    this.deleted.add(userId);
    const change = (table: string, row: Row, values: Row) => {
      this.clock += 1234;
      const updated_at = Math.max(Date.now(), (row.updated_at as number) + 1);
      this.table(table).set(row.id as string, { ...row, ...values, updated_at, server_updated_at: stamp(this.clock) });
    };
    for (const [tripId, users] of this.members) {
      if (!users.delete(userId)) continue;
      const [next] = users;
      const trip = this.table('trips').get(tripId)!;
      if (!next) this.table('trips').delete(tripId);
      else if (trip.owner_user_id === userId) change('trips', trip, { owner_user_id: next });
    }
    for (const person of [...this.table('people').values()]) {
      if (person.user_id === userId) change('people', person, { user_id: null, email: null, avatar_uri: null });
    }
  }

  /** Saves rows as `userId`. All or nothing, like one SQL statement. */
  write(userId: string, table: string, rows: Row[]) {
    for (const row of rows) {
      for (const [column, value] of Object.entries(row)) {
        if (typeof value === 'number' && !Number.isInteger(value) && WHOLE_NUMBERS.has(`${table}.${column}`)) {
          throw new RejectedError(`invalid input syntax for type integer: "${value}"`, '22P02');
        }
      }
      if (row.from_place_id && !this.table('places').has(row.from_place_id as string)) {
        throw new RejectedError('violates foreign key constraint', '23503');
      }
      if (table === 'trips' && !this.table('trips').has(row.id as string)) {
        if (row.owner_user_id !== userId) throw new RejectedError('violates row-level security policy', '42501');
        if (this.deleted.has(userId)) throw new RejectedError('violates foreign key constraint', '23503');
        continue;
      }
      // A new person is a typed name (no account) or yourself.
      if (table === 'people' && !this.table('people').has(row.id as string) && row.user_id && row.user_id !== userId) {
        throw new RejectedError('violates row-level security policy', '42501');
      }
      const tripId = this.tripOf(table, row);
      if (!tripId || !this.table('trips').has(tripId)) {
        throw new RejectedError('violates foreign key constraint', '23503');
      }
      if (!this.isMember(tripId, userId)) throw new RejectedError('violates row-level security policy', '42501');
    }

    for (const sent of structuredClone(rows)) {
      const old = this.table(table).get(sent.id as string);
      // An older app leaves new columns out: they keep their value, or get the default.
      const row: Row = { ...(old ?? DEFAULTS[table]), ...sent };
      if (old && (row.updated_at as number) < (old.updated_at as number)) continue; // last write wins
      if (old) row.created_at = old.created_at;
      if (old && table === 'trips' && old.owner_user_id) row.owner_user_id = old.owner_user_id;
      // Not your trip: the delete is undone, a little newer so your phone gets it back.
      if (old && table === 'trips' && old.owner_user_id !== userId && row.deleted_at !== old.deleted_at) {
        row.deleted_at = old.deleted_at;
        row.updated_at = (row.updated_at as number) + 1;
      }
      // Locked plan: a later change is undone, and a new row is saved as deleted.
      if (PLAN.has(table)) {
        const at = row.updated_at as number;
        const locked = this.table('trips').get(this.tripOf(table, row)!)?.locked_at as number | null | undefined;
        if (locked && at > locked) Object.assign(row, old ?? { deleted_at: at }, { updated_at: at + 1 });
      }
      this.clock += 1234;
      row.server_updated_at = stamp(this.clock);
      this.table(table).set(row.id as string, row);
      if (table === 'trips' && !old) this.addMember(row.id as string, row.owner_user_id as string);
    }
  }

  /** The Remote one phone uses, signed in as `userId`. */
  remote(userId: string): Remote {
    return {
      upsert: async (table, rows) => this.write(userId, table, rows),
      changes: async (table, after, limit) => {
        this.beforeChanges?.(table);
        return [...this.table(table).values()]
          .filter((row) => this.isMember(this.tripOf(table, row) ?? '', userId))
          .sort(compare)
          .filter((row) => compare(row, { server_updated_at: after.at, id: after.id }) > 0)
          .slice(0, limit)
          .map((row) => structuredClone(row));
      },
      myTripIds: async () => [...this.members].filter(([, users]) => users.has(userId)).map(([trip]) => trip),
    };
  }

  private addMember(tripId: string, userId: string) {
    if (!this.members.has(tripId)) this.members.set(tripId, new Set());
    this.members.get(tripId)!.add(userId);
  }

  private isMember(tripId: string, userId: string) {
    return this.members.get(tripId)?.has(userId) ?? false;
  }

  private tripOf(table: string, row: Row): string | undefined {
    if (table === 'trips') return row.id as string;
    if (table === 'item_people') return this.table('items').get(row.item_id as string)?.trip_id as string;
    if (table === 'expense_shares') return this.table('expenses').get(row.expense_id as string)?.trip_id as string;
    return row.trip_id as string;
  }
}

/** Orders rows by (server time, id), like the real download. */
function compare(a: Row, b: Row): number {
  const time = micros(a.server_updated_at as string) - micros(b.server_updated_at as string);
  return time || String(a.id).localeCompare(String(b.id));
}

/** '2026-12-21T00:00:00.001234+00:00' or '...001Z' -> microseconds. */
function micros(at: string): number {
  const [, base, fraction = '', zone] = /^(.*?:\d\d)(?:\.(\d+))?(Z|[+-]\d\d:\d\d)$/.exec(at) ?? [];
  return Date.parse(base + zone) * 1000 + Number(fraction.padEnd(6, '0').slice(0, 6));
}

/** Microseconds -> a Postgres-style time with 6 decimals. */
function stamp(value: number): string {
  const iso = new Date(Math.floor(value / 1000)).toISOString(); // ...00.001Z
  return iso.replace('Z', `${String(value % 1000).padStart(3, '0')}+00:00`);
}

export type { Cursor };
