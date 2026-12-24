import type { ItemKind } from '@/db/schema';

import type { T } from './i18n';

/** Most photos on one stay, one place, or the event itself (null). An expense has one, in its own column. */
export const photoLimit = (kind: ItemKind | null) => (kind === null ? 10 : kind === 'lodging' ? 1 : 5);

/** What to say when an item has no room for another photo. null: there is room. */
export function photoLimitNote(t: T, kind: ItemKind | null, count: number): string | null {
  if (count < photoLimit(kind)) return null;
  if (kind === null) {
    return t('The limit for an event is {n} photos. To add a new one, remove one first.', { n: photoLimit(kind) });
  }
  return kind === 'lodging'
    ? t('The limit for a stay is 1 photo. To add a new one, remove one first.')
    : t('The limit for a place is {n} photos. To add a new one, remove one first.', { n: photoLimit(kind) });
}

/** '0.3 MB', '12 MB'. */
export function formatSpace(bytes: number): string {
  const megabytes = bytes && Math.max(0.1, bytes / 1_000_000);
  return `${Number(megabytes.toFixed(megabytes < 10 ? 1 : 0))} MB`;
}

/** Where the rest of the pictures can go, for free. */
export const MORE_PHOTOS_TIP =
  'More to share? Make a shared Google Photos album and paste its link in Details.';
