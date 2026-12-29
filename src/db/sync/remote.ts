import type { PostgrestError } from '@supabase/supabase-js';

import { readAnswer } from '@/lib/online';
import { serverError, supabase } from '@/lib/supabase';

import { RejectedError, type Remote } from './engine';
import { changedRows, memberRows } from './sync-types';

/** The real server: Supabase, as the signed-in user, so RLS applies. */
export function supabaseRemote(userId: string): Remote {
  const client = supabase();

  return {
    async upsert(table, rows) {
      const { error } = await client.from(table).upsert(rows, { onConflict: 'id' });
      if (error) throw toError(error);
    },

    async changes(table, after, limit) {
      // Rows after (server time, id), so rows with the same time are not skipped.
      const at = `"${after.at}"`;
      const { data, error } = await client
        .from(table)
        .select('*')
        .or(`server_updated_at.gt.${at},and(server_updated_at.eq.${at},id.gt.${after.id})`)
        .order('server_updated_at')
        .order('id')
        .limit(limit);
      if (error) throw toError(error);
      return readAnswer(changedRows, data);
    },

    async myTripIds() {
      const { data, error } = await client.from('trip_members').select('trip_id').eq('user_id', userId);
      if (error) throw toError(error);
      return readAnswer(memberRows, data).map((row) => row.trip_id);
    },
  };
}

/**
 * A Postgres error code (5 characters, e.g. 42501 = not allowed by RLS)
 * means the server refused these rows. Anything else (no network, an
 * expired sign-in) is a plain Error and stops the sync.
 */
function toError(error: PostgrestError): Error {
  if (/^[0-9A-Z]{5}$/.test(error.code ?? '')) return new RejectedError(error.message, error.code);
  return serverError(error);
}
