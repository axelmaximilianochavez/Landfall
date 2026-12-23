import type { Photo } from '../schema';

export type NewPhotoInput = {
  tripId: string;
  itemId: string | null;
  assetId: string | null;
  uri: string;
  takenAt: Date;
  lat?: number | null;
  lng?: number | null;
  locationLabel?: string | null;
  title?: string | null;
};

const unavailable = () => {
  throw new Error('The database is unavailable on web. Run on iOS or Android.');
};

/** No database on web (see db/client.web.ts), so there are never any photos. */
export function useItemPhotos(_tripId: string, _itemId: string | null): { photos: Photo[]; error?: Error } {
  return { photos: [] };
}

export function addPhoto(_input: NewPhotoInput): string {
  return unavailable();
}

export function updatePhotoTitle(_photoId: string, _title: string | null): void {
  unavailable();
}

export function setPhotoFile(_kind: 'photos' | 'expenses', _id: string, _uri: string): void {
  unavailable();
}

export function removePhoto(_photoId: string): void {
  unavailable();
}
