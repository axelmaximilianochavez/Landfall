import { formatRelativeTime } from '@/lib/date';
import { plural, type T } from '@/lib/i18n';
import { createStore } from '@/lib/store';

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

const store = createStore<SyncStatus>(() => ({ state: 'idle' }));

export const getSyncStatus = store.get;
export const setSyncStatus = store.set;
/** The current sync status, for screens. */
export const useSyncStatus = store.useValue;

/** The first download since the app opened is not done, so "no events" may not be true yet. */
export const isFirstSync = ({ state, lastSyncedAt }: SyncStatus): boolean =>
  !lastSyncedAt && (state === 'idle' || state === 'syncing');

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
