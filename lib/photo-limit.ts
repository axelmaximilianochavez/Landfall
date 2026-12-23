import type { ItemKind } from '@/db/schema';

import type { T } from './i18n';

/** Most photos on one stay or place. An expense has one, in its own column. */
export const photoLimit = (kind: ItemKind) => (kind === 'lodging' ? 1 : 5);

/** What to say when an item has no room for another photo. null: there is room. */
export function photoLimitNote(t: T, kind: ItemKind, count: number): string | null {
  if (count < photoLimit(kind)) return null;
  return kind === 'lodging'
    ? t('The limit for a stay is 1 photo. To add a new one, remove one first.')
    : t('The limit for a place is {n} photos. To add a new one, remove one first.', { n: photoLimit(kind) });
}

/** Where the rest of the pictures can go, for free. */
export const MORE_PHOTOS_TIP =
  'More to share? Anyone on the trip can make a shared Google Photos album and send the link to the group.';
