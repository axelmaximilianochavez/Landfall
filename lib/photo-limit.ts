import type { ItemKind } from '@/db/schema';

/** Most photos on one stay or place. An expense has one, in its own column. */
export const photoLimit = (kind: ItemKind) => (kind === 'lodging' ? 1 : 5);

/** What to say when an item has no room for another photo. null: there is room. */
export function photoLimitNote(kind: ItemKind, count: number): string | null {
  if (count < photoLimit(kind)) return null;
  const limit = kind === 'lodging' ? 'The limit for a stay is 1 photo.' : `The limit for a place is ${photoLimit(kind)} photos.`;
  return `${limit} To add a new one, remove one first.`;
}

/** Where the rest of the pictures can go, for free. */
export const MORE_PHOTOS_TIP =
  'More to share? Anyone on the trip can make a shared Google Photos album and send the link to the group.';
