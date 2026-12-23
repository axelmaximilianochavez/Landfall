import type { Stop } from '@/lib/stops';

import type {
  Expense,
  ExpenseShare,
  Item,
  ItemDetails,
  ItemKind,
  Person,
  Place,
  Segment,
  Settlement,
  Trip,
} from '../schema';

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
};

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
  personIds?: string[];
  place?: PlaceInput | null;
};

export type PlaceInput = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  googlePlaceId: string;
};

const unavailable = () => {
  throw new Error('The database is unavailable on web. Run on iOS or Android.');
};

/** No database on web (see db/client.web.ts). */
export function useTrip(_tripId: string): { trip: FullTrip | undefined; error?: Error } {
  return { trip: undefined };
}

export function isOnTrip(_tripId: string, _userId: string): boolean {
  return false;
}

export type UpdateItemInput = Omit<NewItemInput, 'tripId'> & { id: string };

export function createItem(_input: NewItemInput): string {
  return unavailable();
}

export function updateItem(_input: UpdateItemInput): void {
  unavailable();
}

export type NewSegmentInput = {
  tripId: string;
  name: string;
  startDate?: string | null;
  endDate?: string | null;
};

export function addSegment(_input: NewSegmentInput): string {
  return unavailable();
}

export function saveStops(_tripId: string, _before: Segment[], _after: Stop[]): void {
  unavailable();
}

export function addPerson(_tripId: string, _displayName: string, _email?: string | null): string {
  return unavailable();
}

export function deleteItem(_itemId: string): void {
  unavailable();
}

export function updateItemDetails(_itemId: string, _details: ItemDetails): void {
  unavailable();
}

export function invitePerson(_personId: string, _email: string): void {
  unavailable();
}

export function markInvited(_personId: string): void {
  unavailable();
}
