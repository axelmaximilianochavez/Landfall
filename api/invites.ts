import type { PostgrestError } from '@supabase/supabase-js';
import { skipToken, useMutation, useQuery } from '@tanstack/react-query';

import { isOnTrip } from '@/db/queries/trip';
import { requestSync } from '@/db/sync';
import { KEEP_IF_LEFT_MS, savedInvite, saveInvite } from '@/db/sync/saved-invites';
import type { AuthUser } from '@/lib/auth';
import { messageOf } from '@/lib/error';
import { getT } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { isInviteToken } from '@/lib/invite';
import { supabase } from '@/lib/supabase';

import { queryClient } from './query-client';

/** What an invite link shows before you join (public.invite_preview). */
export type InvitePreview = {
  tripId: string;
  title: string;
  startDate: string | null;
  endDate: string | null;
  /** People on the trip. `linked`: they have an account. */
  people: { id: string; name: string; linked: boolean }[];
};

/**
 * A good link for the trip from the server: one with 3+ days left, or a new
 * one. It is saved on the phone (db/sync/saved-invites.ts). Only members can
 * make links, so if the trip is not on the server yet, this uploads it first.
 */
export async function getInvite(tripId: string): Promise<string> {
  const client = supabase();
  const { data } = await client.auth.getSession();
  if (!data.session) throw new Error(getT()('Sign in to invite people.'));

  const goodUntil = new Date(Date.now() + KEEP_IF_LEFT_MS).toISOString();
  const found = await client
    .from('trip_invites')
    .select('token, expires_at')
    .eq('trip_id', tripId)
    .is('revoked_at', null)
    .gt('expires_at', goodUntil)
    .order('created_at', { ascending: false })
    .limit(1);
  if (found.error) throw inviteError(found.error);
  if (found.data[0]) return save(tripId, found.data[0]);

  let made = await makeInvite(tripId);
  if (made.error?.code === '42501') {
    // Not a member yet: the trip is not on the server. Upload, then try again.
    await requestSync(false);
    made = await makeInvite(tripId);
    if (made.error?.code === '42501') {
      throw new Error(getT()('The event is not on the server yet. Try again in a moment.'));
    }
  }
  if (made.error) throw inviteError(made.error);
  return save(tripId, made.data);
}

function makeInvite(tripId: string) {
  return supabase().from('trip_invites').insert({ trip_id: tripId }).select('token, expires_at').single();
}

function save(tripId: string, row: { token: string; expires_at: string }): string {
  return saveInvite(tripId, row.token, Date.parse(row.expires_at));
}

/** Stops every link for the trip, then makes a new one. */
async function resetInvite(tripId: string): Promise<string> {
  const { error } = await supabase()
    .from('trip_invites')
    .update({ revoked_at: new Date().toISOString() })
    .eq('trip_id', tripId)
    .is('revoked_at', null);
  if (error) throw inviteError(error);
  return getInvite(tripId);
}

async function previewInvite(token: string): Promise<InvitePreview> {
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
async function joinWithInvite({ token, name, meId }: {
  token: string;
  name: string;
  meId: string | null;
}): Promise<{ tripId: string; downloaded: boolean }> {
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

// Our functions raise P0002 for a bad link and 42501 when signed out.
function inviteError(error: PostgrestError): Error {
  const t = getT();
  if (error.code === 'P0002') return new Error(t('This invite link is not valid any more'));
  if (error.code === '42501') return new Error(t('Sign in to join an event'));
  return new Error(t('Could not reach Landfall. Check your connection and try again.'));
}

/**
 * The invite link of an event. The one saved on this phone shows at once, while
 * the server is asked: it may have been replaced on another phone. If that
 * fails, the saved one stays. With no token and no problem it is still loading.
 */
export function useInviteLink(tripId: string) {
  const queryKey = ['invite-link', tripId];
  const link = useQuery({
    queryKey,
    queryFn: () => getInvite(tripId),
    initialData: () => savedInvite(tripId) ?? undefined,
    gcTime: 0,
  });
  const renew = useMutation({
    mutationFn: () => resetInvite(tripId),
    // So an answer with the old link cannot come in after the new one.
    onMutate: () => queryClient.cancelQueries({ queryKey }),
    onSuccess: (token) => queryClient.setQueryData(queryKey, token),
  });

  // While a new link is made the old one may be dead already, so it is hidden.
  const token = renew.isPending || renew.isError ? undefined : link.data;
  const error = renew.error ?? (token ? null : link.error);
  return {
    token,
    problem: error ? messageOf(error) : undefined,
    retry: () => void (renew.isError ? renew.mutate() : link.refetch()),
    /** A new link. The old one stops working. */
    renew: () => renew.mutate(),
  };
}

/** The event behind an invite link. The server only shows it to someone signed in. */
export function useInvitePreview(token: string, user: AuthUser | null | undefined) {
  return useQuery({
    queryKey: ['invite', token, user?.id],
    queryFn:
      user && isInviteToken(token)
        ? async () => {
            const preview = await previewInvite(token);
            return { ...preview, joined: isOnTrip(preview.tripId, user.id) };
          }
        : skipToken,
    // Private: forget it when the page closes, and ask again the next time.
    gcTime: 0,
  });
}

/** Joins an event with its invite link. */
export const useJoinEvent = () => useMutation({ mutationFn: joinWithInvite });
