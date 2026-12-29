import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { logError, messageOf } from '@/lib/error';
import { photoStorage } from '@/lib/photo-storage';
import { getSession, supabase } from '@/lib/supabase';

import { backupDatabase } from '../backup';
import { db } from '../client';
import { sync } from './engine';
import { emptyInbox, loadInbox } from './inbox';
import { emptyPhotoTrash, uploadPhotos, type PhotoFiles } from './photo-files';
import { pushSoon } from './push-soon';
import { supabaseRemote } from './remote';
import { getSyncStatus, setSyncStatus, type SyncStatus } from './status';
import { SYNC_TABLES } from './tables';

export { describeSync, isFirstSync, useSyncStatus, type SyncStatus } from './status';

// How often to look for friends' changes while the app is open.
const PULL_EVERY_MS = 60_000;

const SYNCED = new Set(SYNC_TABLES.map((table) => table.name));

let stopped = false;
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

/** Sends your last changes, then runs `work` with no sync at the same time. */
export async function withoutSync(work: () => Promise<void>): Promise<void> {
  await requestSync(false);
  stopped = true;
  try {
    await running;
    await photosRunning;
    await work();
  } finally {
    stopped = false;
  }
}

async function runSync(pull: boolean) {
  if (stopped) return;
  try {
    const user = (await getSession())?.user;
    if (!user) {
      setSyncStatus({ state: 'signed-out' });
      emptyInbox();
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
    if (result.reason) logError(new Error(result.reason), 'sync refused');
    photosRunning ??= syncPhotos().finally(() => (photosRunning = null));
    // Everything is synced, so a problem here is not worth a message.
    if (pull) await loadInbox().catch((error) => logError(error, 'inbox'));
  } catch (error) {
    logError(error, 'sync');
    setSyncStatus({ ...getSyncStatus(), state: 'error', error: messageOf(error, String(error)) });
  }
}

let photosRunning: Promise<void> | null = null;

/** The cloud, until the sync is stopped: then no new upload starts. */
const files: PhotoFiles = {
  ...photoStorage,
  upload: async (uri, path) => {
    if (stopped) throw new Error('Stopped');
    return photoStorage.upload(uri, path);
  },
};

/**
 * Uploads new photos and deletes old files, after the rows. Not part of the
 * sync, so slow uploads do not hold it back. Each upload changes a row, and
 * that change syncs like any edit.
 */
async function syncPhotos() {
  let photoError: string | undefined;
  try {
    await emptyPhotoTrash(db, files);
    await uploadPhotos(db, files, (photosLeft) => {
      if (photosLeft !== getSyncStatus().photosLeft) setSyncStatus({ ...getSyncStatus(), photosLeft });
    });
  } catch (error) {
    if (!stopped) logError(error, 'photos');
    photoError = messageOf(error, String(error));
  }
  if (stopped) return;
  if (photoError !== getSyncStatus().photoError) setSyncStatus({ ...getSyncStatus(), photoError });
}

/**
 * Keeps this phone in sync while the app is open: at start, on sign-in, when
 * the app comes back, every minute, and shortly after each edit (push-soon.ts).
 * Call once, at the root, after the migrations ran.
 */
export function useSync(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    requestSync();

    const upload = pushSoon(
      () => requestSync(false),
      () => AppState.currentState === 'background'
    );
    const edits = addDatabaseChangeListener(({ tableName }) => {
      if (SYNCED.has(tableName)) upload.edited();
    });
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') requestSync();
      else upload.left();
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
      upload.stop();
      edits.remove();
      appState.remove();
      clearInterval(timer);
      auth?.unsubscribe();
    };
  }, [enabled]);
}
