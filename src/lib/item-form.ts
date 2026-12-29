import type { FlightInfo } from '@/api/flights/flights-types';
import type { TimelineItem } from '@/db/queries/trip';
import type { ItemDetails, ItemKind } from '@/db/schema';

import { atClock, formatClock, toISODate } from './date';
import type { T } from './i18n';

type FlightDetails = Extract<ItemDetails, { kind: 'flight' }>;

/** What only the flight lookup fills in. It travels as one unit, and nobody edits it by hand. */
const LOOKUP_FIELDS = [
  'airline',
  'aircraft',
  'airportFromName',
  'airportToName',
  'cityFrom',
  'cityTo',
  'countryFrom',
  'countryTo',
  'distanceKm',
  'durationMinutes',
  'liveStatus',
  'revisedDeparture',
  'revisedArrival',
  'fromLat',
  'fromLon',
  'toLat',
  'toLon',
  'lookedUpAt',
] as const satisfies readonly (keyof FlightDetails)[];

export type FlightLookupFields = Pick<FlightDetails, (typeof LOOKUP_FIELDS)[number]>;

export type FormKind = 'flight' | 'train' | 'stay' | 'place';

export type ItemFormState = {
  kind: FormKind;
  /** Flight number, or train operator. */
  code: string;
  from: string;
  to: string;
  /** Hotel or place name. */
  name: string;
  seat: string;
  gate: string;
  fromTerminal: string;
  toTerminal: string;
  confirmation: string;
  /** Carriage number, trains only. */
  car: string;
  /** Room number and type, stays only. */
  room: string;
  phone: string;
  /** Opening hours, places only. */
  openingHours: string;
  /** Website or any link for the place, places only. */
  url: string;
  /** Everything the flight lookup filled in, carried through unedited. */
  lookup: FlightLookupFields | null;
  address: string;
  note: string;
  date: string | null;
  time: string | null;
  /** Arrival clock time. Rolls to the next day when it precedes departure. */
  endTime: string | null;
  /** Check-out, stays only. */
  endDate: string | null;
  segmentId: string | null;
  /** Who goes. null: everyone. */
  personIds: string[] | null;
};

const BLANK: ItemFormState = {
  kind: 'flight',
  code: '',
  from: '',
  to: '',
  name: '',
  seat: '',
  gate: '',
  fromTerminal: '',
  toTerminal: '',
  confirmation: '',
  car: '',
  room: '',
  phone: '',
  openingHours: '',
  url: '',
  lookup: null,
  address: '',
  note: '',
  date: null,
  time: null,
  endTime: null,
  endDate: null,
  segmentId: null,
  personIds: null,
};

/** The picker maps onto the four ItemKinds the schema stores. */
const ITEM_KIND: Record<FormKind, ItemKind> = {
  flight: 'flight',
  train: 'transport',
  stay: 'lodging',
  place: 'activity',
};

const FORM_KIND: Record<ItemKind, FormKind> = {
  flight: 'flight',
  transport: 'train',
  lodging: 'stay',
  activity: 'place',
};

export function isTransitKind(kind: FormKind): boolean {
  return kind === 'flight' || kind === 'train';
}

const skipNull = <Value,>(value: Value | null): Value | undefined => value ?? undefined;

/** The part of a lookup result that is stored as it is. */
function lookupFieldsOf(info: FlightInfo): FlightLookupFields {
  return {
    airline: skipNull(info.airline),
    aircraft: skipNull(info.aircraft),
    airportFromName: skipNull(info.fromName),
    airportToName: skipNull(info.toName),
    cityFrom: skipNull(info.fromCity),
    cityTo: skipNull(info.toCity),
    countryFrom: skipNull(info.fromCountry),
    countryTo: skipNull(info.toCountry),
    distanceKm: skipNull(info.distanceKm),
    durationMinutes: skipNull(info.durationMinutes),
    liveStatus: skipNull(info.status),
    revisedDeparture: skipNull(info.departRevisedTime),
    revisedArrival: skipNull(info.arriveRevisedTime),
    fromLat: skipNull(info.fromLat),
    fromLon: skipNull(info.fromLon),
    toLat: skipNull(info.toLat),
    toLon: skipNull(info.toLon),
    lookedUpAt: info.checkedAt,
  };
}

/** Turns a lookup result into the form fields it should overwrite. */
export function applyFlightInfo(state: ItemFormState, info: FlightInfo): ItemFormState {
  return {
    ...state,
    code: info.number || state.code,
    from: info.fromIata ?? state.from,
    to: info.toIata ?? state.to,
    fromTerminal: info.fromTerminal ?? '',
    toTerminal: info.toTerminal ?? '',
    gate: info.fromGate ?? state.gate,
    date: info.departDate ?? state.date,
    time: info.departTime ?? state.time,
    endTime: info.arriveTime ?? state.endTime,
    lookup: lookupFieldsOf(info),
  };
}

/** Fills the form from a stored item, so an edit opens on exactly what exists. */
export function formStateFromItem(item?: TimelineItem): ItemFormState {
  if (!item) return BLANK;
  return {
    ...BLANK,
    kind: FORM_KIND[item.kind],
    date: item.startAt ? toISODate(item.startAt) : null,
    time: item.startAt && !item.isAllDay ? formatClock(item.startAt) : null,
    endTime: item.endAt ? formatClock(item.endAt) : null,
    endDate: item.endAt ? toISODate(item.endAt) : null,
    segmentId: item.segmentId,
    personIds: item.people.map((person) => person.personId),
    ...fieldsFromDetails(item),
  };
}

/** The fields only this kind of item has. */
function fieldsFromDetails({ details, title, notes }: TimelineItem): Partial<ItemFormState> {
  switch (details?.kind) {
    case 'flight':
    case 'transport': {
      const legacy = splitLegacyTitle(title);
      const shared = {
        from: details.from ?? legacy.from,
        to: details.to ?? legacy.to,
        seat: details.seat ?? '',
        fromTerminal: details.departureTerminal ?? '',
        toTerminal: details.arrivalTerminal ?? '',
        confirmation: details.confirmationCode ?? '',
        note: notes ?? '',
      };
      return details.kind === 'flight'
        ? { ...shared, code: details.flightNumber ?? '', gate: details.gate ?? '', lookup: lookupFromDetails(details) }
        : { ...shared, code: details.operator ?? '', car: details.car ?? '' };
    }
    case 'lodging':
      return {
        name: title,
        ...addressAndNote(details.address, notes),
        room: details.room ?? '',
        phone: details.phone ?? '',
        confirmation: details.confirmationCode ?? '',
      };
    case 'activity':
      return {
        name: title,
        ...addressAndNote(details.address, notes),
        openingHours: details.openingHours ?? '',
        url: details.url ?? '',
      };
    default:
      return { name: title };
  }
}

function lookupFromDetails(details: FlightDetails): FlightLookupFields | null {
  if (!details.lookedUpAt) return null;
  return Object.fromEntries(LOOKUP_FIELDS.map((field) => [field, details[field]]));
}

/** Older rows kept the address in notes, before details.address existed. */
const addressAndNote = (address: string | undefined, notes: string | null) =>
  address ? { address, note: notes ?? '' } : { address: address ?? notes ?? '', note: '' };

/**
 * Splits a legacy "A → B" title, for items saved before from/to were stored.
 *
 * Only when the arrow is actually there — otherwise a title like "TR 885"
 * would land whole in the From field.
 */
function splitLegacyTitle(title: string): { from: string; to: string } {
  if (!title.includes('→')) return { from: '', to: '' };
  const [from = '', to = ''] = title.split('→').map((part) => part.trim());
  return { from, to };
}

export type ItemPayload = {
  kind: ItemKind;
  title: string;
  startAt: Date | null;
  endAt: Date | null;
  isAllDay: boolean;
  notes: string | null;
  details: ItemDetails;
};

/** Turns form state back into the columns the schema stores. */
export function itemPayloadFromState(state: ItemFormState): ItemPayload {
  return {
    kind: ITEM_KIND[state.kind],
    title: titleFromState(state),
    startAt: state.date ? atClock(state.date, state.time) : null,
    endAt: endFromState(state),
    isAllDay: !!state.date && !state.time,
    notes: blank(state.note) ?? null,
    details: detailsFromState(state),
  };
}

const blank = (value: string) => value.trim() || undefined;

function titleFromState({ kind, from, to, code, name }: ItemFormState): string {
  if (!isTransitKind(kind)) return name.trim();
  return from.trim() && to.trim() ? `${from.trim()} → ${to.trim()}` : code.trim();
}

/** What stops it from being saved: it has no name yet. null: nothing. */
export function missingInItem(t: T, state: ItemFormState): string | null {
  if (titleFromState(state)) return null;
  if (!isTransitKind(state.kind)) return t('Add a name.');
  return state.kind === 'flight'
    ? t('Add the flight number, or both From and To.')
    : t('Add the operator, or both From and To.');
}

function endFromState({ kind, date, time, endDate, endTime }: ItemFormState): Date | null {
  // A stay ends on its own date — check-out is days later, not hours.
  if (kind === 'stay') return endDate ? atClock(endDate, endTime) : null;
  if (!date || !endTime) return null;
  const end = atClock(date, endTime);
  // An arrival earlier than departure is an overnight leg, not a mistake.
  if (end <= atClock(date, time)) end.setDate(end.getDate() + 1);
  return end;
}

function detailsFromState(state: ItemFormState): ItemDetails {
  switch (state.kind) {
    case 'flight':
      return {
        kind: 'flight',
        flightNumber: blank(state.code),
        gate: blank(state.gate),
        ...transitDetails(state),
        ...state.lookup,
      };
    case 'train':
      return {
        kind: 'transport',
        mode: 'train',
        operator: blank(state.code),
        car: blank(state.car),
        ...transitDetails(state),
      };
    case 'stay':
      return {
        kind: 'lodging',
        address: blank(state.address),
        room: blank(state.room),
        phone: blank(state.phone),
        confirmationCode: blank(state.confirmation),
      };
    case 'place':
      return {
        kind: 'activity',
        address: blank(state.address),
        openingHours: blank(state.openingHours),
        url: normalizeUrl(state.url),
      };
  }
}

const transitDetails = (state: ItemFormState) => ({
  from: blank(state.from),
  to: blank(state.to),
  departureTerminal: blank(state.fromTerminal),
  arrivalTerminal: blank(state.toTerminal),
  seat: blank(state.seat),
  confirmationCode: blank(state.confirmation),
});

/**
 * Makes a typed link openable. People paste "tabelog.com/…" without the
 * scheme, which Linking cannot open, so a bare address gets https://.
 * Anything that already names a scheme (https://, tel:, geo:) is left alone.
 */
function normalizeUrl(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  // A bare scheme check would read "example.com:8080" as scheme "example.com",
  // so only "scheme://" or a known slashless scheme counts.
  const hasScheme =
    /^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) || /^(tel|mailto|sms|geo|maps):/i.test(trimmed);
  return hasScheme ? trimmed : `https://${trimmed}`;
}
