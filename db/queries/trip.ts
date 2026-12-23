import { and, asc, desc, eq, getTableName, isNull } from 'drizzle-orm';

import { newId, pairId } from '@/lib/id';
import { changedStops, type Stop } from '@/lib/stops';

import { db, type Tx } from '../client';
import { useLiveTables } from '../live';
import {
  expenseShares,
  expenses,
  itemPeople,
  items,
  people,
  photos,
  places,
  segments,
  settlements,
  trips,
  type Item,
  type ItemDetails,
  type ItemKind,
  type Expense,
  type ExpenseShare,
  type Person,
  type Photo,
  type Place,
  type Segment,
  type Settlement,
  type Trip,
} from '../schema';
import { trashPhotos } from './trash';

export type TimelineItem = Item & {
  fromPlace: Place | null;
  toPlace: Place | null;
  people: { personId: string }[];
};
export type TripExpense = Expense & { shares: ExpenseShare[] };
export type FullTrip = Trip & {
  segments: Segment[];
  people: Person[];
  items: TimelineItem[];
  expenses: TripExpense[];
  settlements: Settlement[];
  photos: Photo[];
};

// Every table this read touches, so adding an item refreshes the timeline
// without leaving the screen.
const TRIP_TABLES = [
  trips,
  segments,
  people,
  items,
  places,
  itemPeople,
  expenses,
  expenseShares,
  settlements,
  photos,
].map(getTableName);

/** One trip with everything the detail screen renders. */
export function findTrip(tripId: string) {
  return db.query.trips.findFirst({
    where: and(eq(trips.id, tripId), isNull(trips.deletedAt)),
    with: {
      segments: { where: isNull(segments.deletedAt), orderBy: [asc(segments.sortOrder), asc(segments.createdAt)] },
      people: true,
      items: {
        where: isNull(items.deletedAt),
        orderBy: [asc(items.startAt), asc(items.sortOrder)],
        with: {
          fromPlace: true,
          toPlace: true,
          people: { where: isNull(itemPeople.deletedAt) },
        },
      },
      expenses: {
        where: isNull(expenses.deletedAt),
        orderBy: [asc(expenses.spentAt)],
        with: { shares: { where: isNull(expenseShares.deletedAt) } },
      },
      settlements: {
        where: isNull(settlements.deletedAt),
        orderBy: [asc(settlements.paidAt)],
      },
      photos: { where: isNull(photos.deletedAt), orderBy: [asc(photos.takenAt)] },
    },
  });
}

/** findTrip, kept live. */
export function useTrip(tripId: string): { trip: FullTrip | undefined; error?: Error } {
  const { data, error } = useLiveTables(() => findTrip(tripId), TRIP_TABLES, [tripId]);
  return { trip: data as FullTrip | undefined, error };
}

/** Is this account already on the trip, as far as this phone knows? */
export function isOnTrip(tripId: string, userId: string): boolean {
  const trip = db.query.trips
    .findFirst({
      columns: { id: true },
      where: and(eq(trips.id, tripId), isNull(trips.deletedAt)),
      with: {
        people: { columns: { id: true }, where: and(eq(people.userId, userId), isNull(people.deletedAt)) },
      },
    })
    .sync();
  return !!trip?.people.length;
}

export type NewItemInput = {
  tripId: string;
  /** Destination this belongs to. Null falls back to grouping by date. */
  segmentId?: string | null;
  kind: ItemKind;
  title: string;
  startAt?: Date | null;
  endAt?: Date | null;
  isAllDay?: boolean;
  notes?: string | null;
  details?: ItemDetails | null;
  /** People on this item. Empty means "everyone", which we do not store. */
  personIds?: string[];
  /**
   * Where a stay or a place is, from the address autocomplete. Stored as the
   * item's fromPlace. Undefined leaves the current one alone; null removes it.
   */
  place?: PlaceInput | null;
};

/** A located point, as the autocomplete resolves it. */
export type PlaceInput = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  googlePlaceId: string;
};

/**
 * Points the item at `place`: rewrites the row it already has, or adds one.
 * Rewriting rather than adding keeps one place per item, so editing an address
 * five times does not leave four dead rows behind.
 */
function savePlace(tx: Tx, tripId: string, itemId: string, place: PlaceInput | null) {
  const current = tx
    .select({ fromPlaceId: items.fromPlaceId })
    .from(items)
    .where(eq(items.id, itemId))
    .get()?.fromPlaceId;

  if (!place) {
    if (!current) return;
    tx.update(items).set({ fromPlaceId: null }).where(eq(items.id, itemId)).run();
    tx.update(places).set({ deletedAt: new Date() }).where(eq(places.id, current)).run();
    return;
  }

  const values = {
    name: place.name,
    address: place.address,
    lat: place.lat,
    lng: place.lng,
    googlePlaceId: place.googlePlaceId,
  };
  if (current) {
    tx.update(places).set(values).where(eq(places.id, current)).run();
  } else {
    const placeId = newId();
    tx.insert(places).values({ id: placeId, tripId, ...values }).run();
    tx.update(items).set({ fromPlaceId: placeId }).where(eq(items.id, itemId)).run();
  }
}

/** Adds an itinerary item and its passenger list in one transaction. */
export function createItem({
  tripId,
  segmentId = null,
  kind,
  title,
  startAt = null,
  endAt = null,
  isAllDay = false,
  notes = null,
  details = null,
  personIds = [],
  place,
}: NewItemInput): string {
  const itemId = newId();

  db.transaction((tx) => {
    tx.insert(items)
      .values({ id: itemId, tripId, segmentId, kind, title, startAt, endAt, isAllDay, notes, details })
      .run();

    setItemPeople(tx, itemId, personIds);

    if (place) savePlace(tx, tripId, itemId, place);
  });

  return itemId;
}

/**
 * Sets who is on an item. Soft deletes only, so sync can send the removal.
 * A person added back gets their old row back; a new one gets pairId.
 */
function setItemPeople(tx: Tx, itemId: string, personIds: string[]) {
  const rows = tx.select().from(itemPeople).where(eq(itemPeople.itemId, itemId)).all();
  const now = new Date();
  for (const row of rows) {
    const wanted = personIds.includes(row.personId);
    if (wanted === !row.deletedAt) continue;
    tx.update(itemPeople)
      .set({ deletedAt: wanted ? null : now })
      .where(eq(itemPeople.id, row.id))
      .run();
  }

  const known = new Set(rows.map((row) => row.personId));
  for (const personId of personIds) {
    if (known.has(personId)) continue;
    tx.insert(itemPeople).values({ id: pairId(itemId, personId), itemId, personId }).run();
  }
}

export type UpdateItemInput = Omit<NewItemInput, 'tripId'> & { id: string };

/** Rewrites an item and its passenger list, in one transaction. */
export function updateItem({
  id,
  segmentId = null,
  kind,
  title,
  startAt = null,
  endAt = null,
  isAllDay = false,
  notes = null,
  details = null,
  personIds = [],
  place,
}: UpdateItemInput): void {
  db.transaction((tx) => {
    tx.update(items)
      .set({ segmentId, kind, title, startAt, endAt, isAllDay, notes, details })
      .where(eq(items.id, id))
      .run();

    setItemPeople(tx, id, personIds);

    if (place !== undefined) {
      const tripId = tx.select({ tripId: items.tripId }).from(items).where(eq(items.id, id)).get()?.tripId;
      if (tripId) savePlace(tx, tripId, id, place);
    }
  });
}

export type NewSegmentInput = {
  tripId: string;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
};

/**
 * Adds a destination to an existing trip, after the ones already there.
 *
 * Appended rather than slotted in by date: the list is "in visiting order" as
 * the traveller typed it, and a destination may have no dates at all.
 */
export function addSegment({ tripId, name, startDate = null, endDate = null }: NewSegmentInput): string {
  const id = newId();
  db.transaction((tx) => {
    const last = tx
      .select({ sortOrder: segments.sortOrder })
      .from(segments)
      .where(eq(segments.tripId, tripId))
      .orderBy(desc(segments.sortOrder))
      .limit(1)
      .get();
    tx.insert(segments)
      .values({ id, tripId, name, startDate, endDate, sortOrder: (last?.sortOrder ?? -1) + 1 })
      .run();
  });
  return id;
}

/**
 * Saves the edited list of destinations, in its order. Only the ones you
 * changed are written, so what a friend did to the others meanwhile stays.
 */
export function saveStops(tripId: string, before: Segment[], after: Stop[]): void {
  const { changed, removed } = changedStops(before, after);
  db.transaction((tx) => {
    for (const { id } of removed) {
      tx.update(segments).set({ deletedAt: new Date() }).where(eq(segments.id, id)).run();
    }
    for (const { id, isNew, ...values } of changed) {
      if (isNew) tx.insert(segments).values({ id, tripId, ...values }).run();
      else tx.update(segments).set(values).where(eq(segments.id, id)).run();
    }
  });
}

/** Adds a traveller to an existing trip. */
export function addPerson(tripId: string, displayName: string, email?: string | null): string {
  const id = newId();
  db.insert(people)
    .values({
      id,
      tripId,
      displayName,
      email: email ?? null,
      invitedAt: email ? new Date() : null,
    })
    .run();
  return id;
}

/** Merges fresh lookup data into a flight's details, leaving the rest alone. */
export function updateItemDetails(itemId: string, details: ItemDetails): void {
  db.update(items).set({ details }).where(eq(items.id, itemId)).run();
}

/**
 * Records that an invite link went out to `email` (see components/person-sheet.tsx).
 * Sending again rewrites the time, because what matters is how old the
 * last invite is.
 */
export function invitePerson(personId: string, email: string): void {
  db.update(people)
    .set({ email: email.trim(), invitedAt: new Date() })
    .where(eq(people.id, personId))
    .run();
}

/** Marks someone as invited now, e.g. after sending the link on WhatsApp. */
export function markInvited(personId: string): void {
  db.update(people).set({ invitedAt: new Date() }).where(eq(people.id, personId)).run();
}

/** Soft-deletes an item, so a future sync can propagate the removal. */
export function deleteItem(itemId: string): void {
  db.transaction((tx) => {
    tx.update(items).set({ deletedAt: new Date() }).where(eq(items.id, itemId)).run();
    trashPhotos(tx, tx.select().from(photos).where(eq(photos.itemId, itemId)).all());
  });
}
