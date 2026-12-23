import type { Feature } from '@/lib/features';

import type { Person, Trip } from '../schema';

export type TripWithPeople = Trip & { people: Person[] };
export type TripsResult = { data: TripWithPeople[]; error?: Error };
export type NewDestination = { name: string; startDate?: string | null; endDate?: string | null };

export type NewTripInput = {
  title: string;
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string;
  destinations?: NewDestination[];
  companions?: string[];
  selfName?: string;
  /** Your photo URL, from Google sign-in. */
  selfPhoto?: string | null;
};

/** No database on web (see db/client.web.ts), so there are never any trips. */
export function useTrips(): TripsResult {
  return { data: [] };
}

export function createTrip(_input: NewTripInput): string {
  throw new Error(
    'Cannot create a trip on web: the database is unavailable there. Run on iOS or Android.'
  );
}

export function deleteTrip(_tripId: string): void {
  throw new Error(
    'Cannot delete a trip on web: the database is unavailable there. Run on iOS or Android.'
  );
}

export function setTripAlbum(_tripId: string, _albumUrl: string | null): void {
  throw new Error(
    'Cannot change a trip on web: the database is unavailable there. Run on iOS or Android.'
  );
}

export function setTripLock(_tripId: string, _locked: boolean): void {
  throw new Error(
    'Cannot change a trip on web: the database is unavailable there. Run on iOS or Android.'
  );
}

export function setFeature(_tripId: string, _feature: Feature, _on: boolean): void {
  throw new Error(
    'Cannot change a trip on web: the database is unavailable there. Run on iOS or Android.'
  );
}
