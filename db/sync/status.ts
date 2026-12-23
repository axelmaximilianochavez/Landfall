import { useSyncExternalStore } from 'react';

import { formatRelativeTime } from '@/lib/date';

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
export function describeSync(status: SyncStatus): string {
  if (status.state === 'signed-out') return 'Sign in with Google to share your trips.';
  if (status.state === 'syncing') return 'Syncing…';
  if (status.state === 'error') return `Could not sync: ${status.error}`;
  if (status.refused) {
    return `${status.refused} change${status.refused === 1 ? '' : 's'} could not be sent. Landfall will try again. (${status.reason})`;
  }
  if (status.photoError) return `Photos could not be uploaded: ${status.photoError}`;
  if (status.photosLeft) return `Uploading photos… ${status.photosLeft} left.`;
  if (status.lastSyncedAt) return `Up to date. Synced ${formatRelativeTime(new Date(status.lastSyncedAt))}.`;
  return 'Not synced yet.';
}
