import { useSyncExternalStore } from 'react';

import { formatRelativeTime } from '@/lib/date';
import { plural, type T } from '@/lib/i18n';

export type SyncStatus = {
  state: 'idle' | 'syncing' | 'signed-out' | 'error';
  /** When the last sync finished without an error. */
  lastSyncedAt?: number;
  /** Changes the server refused last time. They are tried again. */
  refused?: number;
  /** Why the first of them was refused, in the server's words. */
  reason?: string;
  /** Photos still to upload, and what stopped them. */
  photosLeft?: number;
  photoError?: string;
  error?: string;
};

let status: SyncStatus = { state: 'idle' };
const listeners = new Set<() => void>();

export function getSyncStatus(): SyncStatus {
  return status;
}

export function setSyncStatus(next: SyncStatus) {
  status = next;
  listeners.forEach((listener) => listener());
}

/** The current sync status, for screens. */
export function useSyncStatus(): SyncStatus {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    getSyncStatus
  );
}

/** One line for the Account tab. */
export function describeSync(t: T, status: SyncStatus): string {
  if (status.state === 'signed-out') return t('Sign in with Google to share your events.');
  if (status.state === 'syncing') return t('Syncing…');
  if (status.state === 'error') return t('Could not sync: {error}', { error: status.error ?? '' });
  if (status.refused) {
    const changes = plural(
      t,
      status.refused,
      '1 change could not be sent. Landfall will try again.',
      '{n} changes could not be sent. Landfall will try again.'
    );
    return `${changes} (${status.reason})`;
  }
  if (status.photoError) return t('Photos could not be uploaded: {error}', { error: status.photoError });
  if (status.photosLeft) return t('Uploading photos… {n} left.', { n: status.photosLeft });
  if (status.lastSyncedAt) {
    return t('Up to date. Synced {ago}.', { ago: formatRelativeTime(t, new Date(status.lastSyncedAt)) });
  }
  return t('Not synced yet.');
}
