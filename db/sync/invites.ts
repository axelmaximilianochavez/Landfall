import type { PostgrestError } from '@supabase/supabase-js';

import { newId } from '@/lib/id';
import { supabase } from '@/lib/supabase';

import { requestSync } from './index';

/** What an invite link shows before you join (public.invite_preview). */
export type InvitePreview = {
  tripId: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  /** People on the trip. `linked`: they have an account. */
  people: { id: string; name: string; linked: boolean }[];
};

// Keep using a link while it has at least this long left (links last 14 days).
const KEEP_IF_LEFT_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * The trip's invite token. The trip must be on the server first, so this
 * uploads it, then reuses a link that is still good or makes a new one.
 */
export async function getInvite(tripId: string): Promise<string> {
  const status = await requestSync(false);
  if (status.state === 'signed-out') throw new Error('Sign in to invite people.');

  const client = supabase();
  const goodUntil = new Date(Date.now() + KEEP_IF_LEFT_MS).toISOString();
  const found = await client
    .from('trip_invites')
    .select('token')
    .eq('trip_id', tripId)
    .is('revoked_at', null)
    .gt('expires_at', goodUntil)
    .order('created_at', { ascending: false })
    .limit(1);
  if (found.error) throw inviteError(found.error);
  if (found.data[0]) return found.data[0].token as string;

  const made = await client.from('trip_invites').insert({ trip_id: tripId }).select('token').single();
  if (made.error) throw inviteError(made.error);
  return made.data.token as string;
}

/** Stops every link for the trip, then makes a new one. */
export async function resetInvite(tripId: string): Promise<string> {
  const { error } = await supabase()
    .from('trip_invites')
    .update({ revoked_at: new Date().toISOString() })
    .eq('trip_id', tripId)
    .is('revoked_at', null);
  if (error) throw inviteError(error);
  return getInvite(tripId);
}

export async function previewInvite(token: string): Promise<InvitePreview> {
  const { data, error } = await supabase().rpc('invite_preview', { invite_token: token });
  if (error) throw inviteError(error);
  return {
    tripId: data.trip_id,
    title: data.title,
    startDate: data.start_date,
    endDate: data.end_date,
    people: data.people,
  };
}

/**
 * Joins the trip, then downloads it. `meId` is a person already on the trip
 * (a typed name) picked as "that's me". `downloaded` is false when the
 * download failed: the trip still comes with the next sync.
 */
export async function joinWithInvite(
  token: string,
  name: string,
  meId: string | null
): Promise<{ tripId: string; downloaded: boolean }> {
  const { data, error } = await supabase().rpc('join_trip', {
    invite_token: token,
    my_person_id: newId(),
    my_name: name,
    claim_person_id: meId,
  });
  if (error) throw inviteError(error);
  const status = await requestSync();
  return { tripId: data as string, downloaded: status.state === 'idle' };
}

// Our functions raise P0002 (bad link) and 42501 (signed out) with a clear message.
function inviteError(error: PostgrestError): Error {
  if (error.code === 'P0002' || error.code === '42501') return new Error(error.message);
  return new Error('Could not reach Landfall. Check your connection and try again.');
}
