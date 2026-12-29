import { useEffect } from 'react';

import { readAnswer } from '@/lib/online';
import { createStore } from '@/lib/store';
import { serverError, supabase } from '@/lib/supabase';

import { db } from '../client';
import { getState, setState } from './engine';
import { noticesAnswer, type Notice } from './sync-types';

const KEY = 'inbox';

// The last answer. Also saved on this phone, to read it without internet.
const store = createStore<Notice[]>(() => JSON.parse(getState(db, KEY) ?? '[]'));
// Goes up when you see lines or sign out, so an older answer is not used.
let marks = 0;

function keep(next: Notice[]) {
  setState(db, KEY, JSON.stringify(next));
  store.set(next);
}

/** Asks the server for your list (*_inbox.sql). The sync calls this too. */
export async function loadInbox(): Promise<void> {
  const before = marks;
  const { data, error } = await supabase().rpc('my_inbox');
  if (error) throw serverError(error);
  if (marks !== before) return loadInbox();
  keep(readAnswer(noticesAnswer, data));
}

/** For when nobody is signed in. */
export function emptyInbox(): void {
  marks++;
  if (store.get().length) keep([]);
}

/** Nothing here is new any more: all of it, or the lines of one event. */
export async function seeInbox(tripId?: string): Promise<void> {
  const isNew = (notice: Notice) => !notice.seen && (!tripId || notice.event_id === tripId);
  const newest = store.get().find(isNew);
  if (!newest) return;
  marks++;
  keep(store.get().map((notice) => (isNew(notice) ? { ...notice, seen: true } : notice)));
  // Without internet they are new again after the next sync.
  await supabase().rpc('see_inbox', { up_to: newest.at, on_trip: tripId ?? null });
  marks++;
}

/** What friends did in your events, newest first. */
export const useInbox = store.useValue;

/** While an event is open, its lines are not new. */
export function useInboxSeen(tripId: string): void {
  const unseen = useInbox().filter((notice) => !notice.seen && notice.event_id === tripId).length;
  useEffect(() => {
    if (unseen) seeInbox(tripId).catch(() => {});
  }, [tripId, unseen]);
}
