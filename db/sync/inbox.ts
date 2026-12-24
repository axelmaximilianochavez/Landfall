import { useEffect, useSyncExternalStore } from 'react';

import type { Notice } from '@/lib/notices';
import { supabase } from '@/lib/supabase';

import { db } from '../client';
import { getState, setState } from './engine';

const KEY = 'inbox';

// The last answer. Also saved on this phone, to read it without internet.
let notices: Notice[] | undefined;
// Goes up when you see lines or sign out, so an older answer is not used.
let marks = 0;
const listeners = new Set<() => void>();

const get = () => (notices ??= JSON.parse(getState(db, KEY) ?? '[]') as Notice[]);

function keep(next: Notice[]) {
  notices = next;
  setState(db, KEY, JSON.stringify(next));
  listeners.forEach((listener) => listener());
}

/** Asks the server for your list (*_inbox.sql). The sync calls this too. */
export async function loadInbox(): Promise<void> {
  const before = marks;
  const { data, error } = await supabase().rpc('my_inbox');
  if (error) throw new Error(error.message);
  if (marks !== before) return loadInbox();
  keep((data ?? []) as Notice[]);
}

/** For when nobody is signed in. */
export function emptyInbox(): void {
  marks++;
  if (get().length) keep([]);
}

/** Nothing here is new any more: all of it, or the lines of one event. */
export async function seeInbox(tripId?: string): Promise<void> {
  const isNew = (notice: Notice) => !notice.seen && (!tripId || notice.event_id === tripId);
  const newest = get().find(isNew);
  if (!newest) return;
  marks++;
  keep(get().map((notice) => (isNew(notice) ? { ...notice, seen: true } : notice)));
  // Without internet they are new again after the next sync.
  await supabase().rpc('see_inbox', { up_to: newest.at, on_trip: tripId ?? null });
  marks++;
}

/** What friends did in your events, newest first. */
export function useInbox(): Notice[] {
  return useSyncExternalStore((listener) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, get);
}

/** While an event is open, its lines are not new. */
export function useInboxSeen(tripId: string): void {
  const unseen = useInbox().filter((notice) => !notice.seen && notice.event_id === tripId).length;
  useEffect(() => {
    if (unseen) seeInbox(tripId).catch(() => {});
  }, [tripId, unseen]);
}
