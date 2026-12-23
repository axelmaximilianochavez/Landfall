import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { photoStorage } from '@/lib/photo-storage';
import { supabase } from '@/lib/supabase';

import { backupDatabase } from '../backup';
import { db } from '../client';
import { sync } from './engine';
import { emptyPhotoTrash, uploadPhotos } from './photo-files';
import { supabaseRemote } from './remote';
import { getSyncStatus, setSyncStatus, type SyncStatus } from './status';
import { SYNC_TABLES } from './tables';

export { describeSync, useSyncStatus, type SyncStatus } from './status';

// How often to look for friends' changes while the app is open.
const PULL_EVERY_MS = 60_000;
// After an edit, wait this long, so a burst of edits goes up in one upload.
const PUSH_AFTER_MS = 2_000;

const SYNCED = new Set(SYNC_TABLES.map((table) => table.name));

let running: Promise<SyncStatus> | null = null;
let queued: { pull: boolean; done: Promise<SyncStatus>; finish: (status: SyncStatus) => void } | null = null;

/**
 * Asks for a sync, and resolves with its status when it is done. Only one
 * runs at a time: a request during a sync runs once more after it.
 * `pull: false` only uploads, e.g. after an edit.
 */
export function requestSync(pull = true): Promise<SyncStatus> {
  if (!running) {
    running = runSync(pull).then(getSyncStatus);
    running.finally(() => {
      running = null;
      const next = queued;
      queued = null;
      if (next) requestSync(next.pull).then(next.finish);
    });
    return running;
  }
  if (queued) {
    queued.pull ||= pull;
    return queued.done;
  }
  let finish!: (status: SyncStatus) => void;
  const done = new Promise<SyncStatus>((resolve) => (finish = resolve));
  queued = { pull, done, finish };
  return done;
}

async function runSync(pull: boolean) {
  try {
    const { data } = await supabase().auth.getSession();
    const user = data.session?.user;
    if (!user) {
      setSyncStatus({ state: 'signed-out' });
      return;
    }
    setSyncStatus({ ...getSyncStatus(), state: 'syncing' });
    const result = await sync(db, supabaseRemote(user.id), user.id, {
      pull,
      backup: () => backupDatabase('before-sync'),
    });
    setSyncStatus({
      ...getSyncStatus(),
      state: 'idle',
      lastSyncedAt: Date.now(),
      refused: result.failed,
      reason: result.reason,
    });
    syncPhotos();
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    setSyncStatus({ ...getSyncStatus(), state: 'error', error: message });
  }
}

let photosRunning = false;

/**
 * Uploads new photos and deletes old files, after the rows. Not part of the
 * sync, so slow uploads do not hold it back. Each upload changes a row, and
 * that change syncs like any edit.
 */
async function syncPhotos() {
  if (photosRunning) return;
  photosRunning = true;
  let photoError: string | undefined;
  try {
    await emptyPhotoTrash(db, photoStorage);
    await uploadPhotos(db, photoStorage, (photosLeft) => {
      if (photosLeft !== getSyncStatus().photosLeft) setSyncStatus({ ...getSyncStatus(), photosLeft });
    });
  } catch (error) {
    photoError = error instanceof Error ? error.message : String(error);
  } finally {
    photosRunning = false;
  }
  if (photoError !== getSyncStatus().photoError) setSyncStatus({ ...getSyncStatus(), photoError });
}

/**
 * Keeps this phone in sync while the app is open: at start, on sign-in, when
 * the app comes back, every minute, and shortly after each edit.
 * Call once, at the root, after the migrations ran.
 */
export function useSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    requestSync();

    let pushTimer: ReturnType<typeof setTimeout> | undefined;
    const edits = addDatabaseChangeListener(({ tableName }) => {
      if (!SYNCED.has(tableName)) return;
      clearTimeout(pushTimer);
      pushTimer = setTimeout(() => requestSync(false), PUSH_AFTER_MS);
    });
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') requestSync();
    });
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') requestSync();
    }, PULL_EVERY_MS);

    let auth: { unsubscribe(): void } | undefined;
    try {
      auth = supabase().auth.onAuthStateChange((event) => {
        // Signed out too: the status must say so before the next sign-in.
        if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') requestSync();
      }).data.subscription;
    } catch {
      // No Supabase settings in this build: runSync shows the error.
    }

    return () => {
      clearTimeout(pushTimer);
      edits.remove();
      foreground.remove();
      clearInterval(timer);
      auth?.unsubscribe();
    };
  }, [enabled]);
}
