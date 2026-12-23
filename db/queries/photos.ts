import { and, asc, eq, getTableName, isNull, sql } from 'drizzle-orm';

import { newId } from '@/lib/id';

import { db } from '../client';
import { useLiveTables } from '../live';
import { photos, type Photo } from '../schema';
import { trashPhotos } from './trash';

const PHOTO_TABLES = [photos].map(getTableName);

/** An item's photos, oldest first, kept live so a new one appears at once. */
export function useItemPhotos(itemId: string): { photos: Photo[]; error?: Error } {
  const { data, error } = useLiveTables(
    () =>
      db.query.photos.findMany({
        where: and(eq(photos.itemId, itemId), isNull(photos.deletedAt)),
        orderBy: [asc(photos.takenAt)],
      }),
    PHOTO_TABLES,
    [itemId]
  );
  return { photos: (data ?? []) as Photo[], error };
}

export type NewPhotoInput = {
  tripId: string;
  itemId: string;
  assetId: string | null;
  uri: string;
  takenAt: Date;
  lat?: number | null;
  lng?: number | null;
  locationLabel?: string | null;
  title?: string | null;
};

export function addPhoto(input: NewPhotoInput): string {
  const id = newId();
  db.insert(photos).values({ id, ...input }).run();
  return id;
}

export function updatePhotoTitle(photoId: string, title: string | null): void {
  db.update(photos).set({ title }).where(eq(photos.id, photoId)).run();
}

/**
 * Remembers where this phone keeps a photo saved from the cloud. Only this
 * phone needs to know, so updated_at stays: it is not a change for the trip.
 */
export function setPhotoFile(kind: 'photos' | 'expenses', id: string, uri: string): void {
  const column = sql.identifier(kind === 'photos' ? 'uri' : 'receipt_uri');
  db.run(sql`UPDATE ${sql.identifier(kind)} SET ${column} = ${uri} WHERE id = ${id}`);
}

/**
 * Takes the photo off the item, for everyone. The picture stays in the phone's
 * Landfall album: it is the user's photo, and deleting from their library is a
 * decision for the Photos app, not a side effect of tidying a trip.
 */
export function removePhoto(photoId: string): void {
  db.transaction((tx) => {
    tx.update(photos).set({ deletedAt: new Date() }).where(eq(photos.id, photoId)).run();
    trashPhotos(tx, tx.select().from(photos).where(eq(photos.id, photoId)).all());
  });
}
