import { isOnlyRefresh } from '@/lib/flight';
import { RATE_PENDING } from '@/lib/money';

import type { Tx } from '../client';
import { unread, type UnreadKind } from '../schema';
import { toPhone, type Row, type TableSpec } from './tables';

type News = { id: string; kind: UnreadKind };

/**
 * Remembers a friend's change until you open it (the numbers and dots, see
 * db/queries/unread.ts). Called for each row a download saves: your own
 * changes do not come back, so what arrives here is from someone else.
 * `old` is the phone's copy from before, if there was one.
 */
export function noteNews(tx: Tx, spec: TableSpec, row: Row, old: Row | undefined, userId: string) {
  if (row.deleted_at !== null) return; // Nothing left to open.
  if (old && !changedColumns(spec, row, old).length) return; // A locked plan undid it.
  const news = newsIn(spec, row, old, userId);
  if (news) tx.insert(unread).values({ ...news, tripId: row.trip_id as string }).onConflictDoNothing().run();
}

/** What to open to see this change. Null when it is not news. */
function newsIn(spec: TableSpec, row: Row, old: Row | undefined, userId: string): News | null {
  const id = row.id as string;
  switch (spec.name) {
    case 'items':
      return old && onlyRefreshed(spec, row, old) ? null : { id, kind: 'item' };
    case 'photos':
      // You see it on its place. Later changes are the upload finishing.
      if (old) return null;
      return row.item_id
        ? { id: row.item_id as string, kind: 'item' }
        : { id: row.trip_id as string, kind: 'photo' };
    case 'expenses':
      return old && onlyFinished(spec, row, old) ? null : { id, kind: 'expense' };
    case 'settlements':
      return { id, kind: 'settlement' };
    case 'people': {
      // Someone new, or a typed name that got an account. Not a new name or picture.
      const joined = !old || (old.user_id === null && row.user_id !== null);
      return joined && row.user_id !== userId ? { id, kind: 'person' } : null;
    }
    default:
      return null;
  }
}

/** The app itself got the exchange rate, or finished the photo's upload. */
function onlyFinished(spec: TableSpec, row: Row, old: Row): boolean {
  return changedColumns(spec, row, old).every(
    (column) => column === 'storage_path' || (column === 'rate_to_base_micros' && old[column] === RATE_PENDING)
  );
}

/** A friend pressed Refresh on a flight. */
function onlyRefreshed(spec: TableSpec, row: Row, old: Row): boolean {
  if (changedColumns(spec, row, old).join() !== 'details') return false;
  return isOnlyRefresh(JSON.parse((old.details as string | null) ?? '{}'), row.details ?? {});
}

function changedColumns(spec: TableSpec, row: Row, old: Row): string[] {
  const now = toPhone(spec, row);
  return Object.keys(now).filter((column) => column !== 'updated_at' && now[column] !== old[column]);
}
