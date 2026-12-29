import { getTableColumns, getTableName } from 'drizzle-orm';
import { z, type ZodType } from 'zod';

import {
  expenseShares,
  expenses,
  itemPeople,
  items,
  people,
  photos,
  places,
  segments,
  settlements,
  trips,
} from '../schema';

/** A row as SQLite or the server gives it: column name -> value. */
export type Row = Record<string, unknown>;

/** Each kind of column, as the server sends it. */
const ANSWERS = {
  string: z.string(),
  number: z.number(),
  date: z.number(), // milliseconds
  boolean: z.boolean(),
  json: z.unknown(),
};
type Kind = keyof typeof ANSWERS;

export type TableSpec = {
  name: string;
  columns: { name: string; kind: Kind }[];
  /**
   * Checks a row from the server. Other columns are fine, and so is a word we do
   * not know, like a new `kind`: a friend's newer app can send both.
   */
  answer: ZodType<Row>;
  /**
   * Join tables: one row per (parent, person), see lib/id.ts pairId.
   * `parent` is the column, `table` the parent's table.
   */
  pair?: { parent: string; table: string };
};

// Only on the phone. is_self means "this phone's user": sync works it out from
// people.user_id instead (see supabase/migrations). The others point to a
// picture on this phone: friends get storage_path.
const PHONE_ONLY = new Set(['people.is_self', 'photos.uri', 'photos.asset_id', 'expenses.receipt_uri']);

const PAIRS: Record<string, { parent: string; table: string }> = {
  item_people: { parent: 'item_id', table: 'items' },
  expense_shares: { parent: 'expense_id', table: 'expenses' },
};

/**
 * The synced tables, parents first. Upload and download go in this order,
 * so a row's parent is always saved before the row.
 * Column names are the same on the phone and the server.
 */
export const SYNC_TABLES: TableSpec[] = [
  trips,
  people,
  segments,
  places,
  items,
  itemPeople,
  expenses,
  expenseShares,
  photos,
  settlements,
].map((table) => {
  const name = getTableName(table);
  const columns = Object.values(getTableColumns(table))
    .filter((column) => !PHONE_ONLY.has(`${name}.${column.name}`))
    .map((column) => ({ name: column.name, kind: column.dataType as Kind, required: column.notNull }));
  const answer = z.looseObject(
    Object.fromEntries(
      columns.map(({ name, kind, required }) => [name, required ? ANSWERS[kind] : ANSWERS[kind].nullish()])
    )
  );
  return { name, columns, answer, ...(PAIRS[name] ? { pair: PAIRS[name] } : {}) };
});

/** A phone row as the server wants it: true/false, and JSON as an object. */
export function toServer(spec: TableSpec, row: Row): Row {
  const out: Row = {};
  for (const { name, kind } of spec.columns) {
    const value = row[name] ?? null;
    if (value === null) out[name] = null;
    else if (kind === 'boolean') out[name] = value === 1 || value === true;
    else if (kind === 'json') out[name] = typeof value === 'string' ? JSON.parse(value) : value;
    else out[name] = value;
  }
  return out;
}

/** A server row as SQLite stores it: 1/0, and JSON as text. */
export function toPhone(spec: TableSpec, row: Row): Row {
  const out: Row = {};
  for (const { name, kind } of spec.columns) {
    const value = row[name] ?? null;
    if (value === null) out[name] = null;
    else if (kind === 'boolean') out[name] = value ? 1 : 0;
    else if (kind === 'json') out[name] = JSON.stringify(value);
    else out[name] = value;
  }
  return out;
}
