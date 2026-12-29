import { desc, eq, getTableName, isNull } from 'drizzle-orm';

import { getT } from '@/lib/i18n';
import { FEATURES, FLAG, type Feature } from '@/lib/features';
import { newId } from '@/lib/id';

import { db } from '../client';
import { useLiveTables } from '../live';
import { expenses, people, photos, segments, trips, type EventKind, type Person, type Trip } from '../schema';
import { trashPhotos } from './trash';

export type TripWithPeople = Trip & { people: Person[] };
export type TripsResult = { data: TripWithPeople[]; loading?: boolean; error?: Error };

/**
 * Live list of trips with their travellers, for the avatar stack on each card.
 *
 * Filters soft-deleted rows. Friends' trips you joined are here too: see
 * `isCreator` in lib/trip-friends.ts.
 */
// Watches people too, so the avatar stack updates when travellers change.
const TRIPS_TABLES = [trips, people].map(getTableName);

export function useTrips(): TripsResult {
  const { data, error } = useLiveTables(
    () =>
      db.query.trips.findMany({
        where: isNull(trips.deletedAt),
        orderBy: [desc(trips.createdAt)],
        with: { people: true },
      }),
    TRIPS_TABLES
  );
  return { data: (data ?? []) as TripWithPeople[], loading: !data && !error, error };
}

/** A leg of the trip: a country, a city, or a single neighbourhood. */
export type NewDestination = { name: string; startDate?: string | null; endDate?: string | null };

export type NewTripInput = {
  title: string;
  kind?: EventKind;
  /** What it uses. All of them when left out. */
  features?: readonly Feature[];
  startDate?: string | null;
  endDate?: string | null;
  baseCurrency?: string;
  /** Destinations in visiting order. */
  destinations?: NewDestination[];
  /** Names of the people coming along, besides you. */
  companions?: string[];
  /** Your name from the Account tab. Falls back to "Me". */
  selfName?: string;
  /** Your photo URL, from Google sign-in. */
  selfPhoto?: string | null;
};

/**
 * Creates a trip and its owner person in one transaction, returning the trip id.
 *
 * The person row is not optional: db/schema/people.ts requires exactly one
 * `isSelf` person per trip, and expenses reference people, so a trip without
 * one cannot record a single expense. It takes your name from the Account tab,
 * or "Me" until you have set one.
 *
 * Synchronous because drizzle's expo-sqlite driver is a sync driver.
 */
export function createTrip({
  title,
  kind = 'trip',
  features = FEATURES,
  startDate = null,
  endDate = null,
  baseCurrency,
  destinations = [],
  companions = [],
  selfName,
  selfPhoto = null,
}: NewTripInput): string {
  const tripId = newId();

  db.transaction((tx) => {
    tx.insert(trips)
      .values({
        id: tripId,
        title,
        kind,
        hasTimeline: features.includes('timeline'),
        hasExpenses: features.includes('expenses'),
        hasPhotos: features.includes('photos'),
        startDate,
        endDate,
        ...(baseCurrency ? { baseCurrency } : {}),
      })
      .run();

    tx.insert(people)
      .values({
        id: newId(),
        tripId,
        displayName: selfName?.trim() || getT()('Me'),
        avatarUri: selfPhoto,
        isSelf: true,
      })
      .run();

    for (const name of companions) {
      tx.insert(people).values({ id: newId(), tripId, displayName: name }).run();
    }

    destinations.forEach((destination, index) => {
      tx.insert(segments)
        .values({
          id: newId(),
          tripId,
          name: destination.name,
          startDate: destination.startDate ?? null,
          endDate: destination.endDate ?? null,
          sortOrder: index,
        })
        .run();
    });
  });

  return tripId;
}

/**
 * Soft-deletes a trip, taking everything inside it out of the app with it.
 *
 * Only the trip row is touched (and its uploaded photos are noted, to delete
 * them from the cloud): every read of items, people, segments and
 * expenses goes through the trip, so once it is out of `useTrips` and
 * `useTrip` none of them are reachable. That is also the only way this can be
 * one statement — the child tables are `ON DELETE RESTRICT`, so a hard delete
 * would have to unwind them in dependency order and would be unrecoverable if
 * it stopped halfway. The rows stay on disk for a future sync to propagate,
 * exactly as `deleteItem` leaves them.
 */
export function deleteTrip(tripId: string): void {
  db.transaction((tx) => {
    tx.update(trips).set({ deletedAt: new Date() }).where(eq(trips.id, tripId)).run();
    trashPhotos(tx, tx.select().from(photos).where(eq(photos.tripId, tripId)).all());
    trashPhotos(tx, tx.select().from(expenses).where(eq(expenses.tripId, tripId)).all());
  });
}

/** Saves the link of the group's photo album, for everyone on the trip. null removes it. */
export function setTripAlbum(tripId: string, albumUrl: string | null): void {
  db.update(trips).set({ albumUrl }).where(eq(trips.id, tripId)).run();
}

/** Locks the plan for everyone, or opens it again. Only for the trip's creator. */
export function setTripLock(tripId: string, locked: boolean): void {
  db.update(trips).set({ lockedAt: locked ? new Date() : null }).where(eq(trips.id, tripId)).run();
}

/** Turns a feature on or off, for everyone. Off only hides what is empty: see lib/features.ts. */
export function setFeature(tripId: string, feature: Feature, on: boolean): void {
  db.update(trips).set({ [FLAG[feature]]: on }).where(eq(trips.id, tripId)).run();
}
