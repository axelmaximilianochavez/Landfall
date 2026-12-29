import type { TimelineItem } from '@/db/queries/trip';
import type { ItemDetails } from '@/db/schema';

import { formatDuration, formatMinutes, nightsBetween, toISODate } from './date';
import { flagOf } from './flag';
import type { Label, T } from './i18n';

export type FlightDetails = Extract<ItemDetails, { kind: 'flight' }>;

/** Puts a dot between facts, and leaves out the ones that are missing. */
export const joinFacts = (...facts: (string | null | undefined | false)[]): string => facts.filter(Boolean).join(' · ');

/** 'TR 885', or who runs the train. */
export function codeOf(details: ItemDetails | null): string | undefined {
  if (details?.kind === 'flight') return details.flightNumber;
  if (details?.kind === 'transport') return details.operator;
  return undefined;
}

/**
 * How long a flight or a train takes.
 *
 * The lookup's own time wins over subtracting the two clock times. Those are
 * local at each airport, so across a timezone the subtraction is wrong: Tokyo
 * 08:20 to Singapore 14:35 looks like 6h 15m but is really 7h 15m.
 */
export function durationOf(t: T, { details, startAt, endAt }: TimelineItem): string | null {
  const known = details?.kind === 'flight' ? formatMinutes(t, details.durationMinutes ?? null) : null;
  return known ?? (startAt && endAt ? formatDuration(t, startAt, endAt) : null);
}

/** The nights of a stay, at least one. null: it is not a stay, or has no dates. */
export function nightsOf({ kind, startAt, endAt }: TimelineItem): number | null {
  if (kind !== 'lodging' || !startAt || !endAt) return null;
  return Math.max(1, nightsBetween(toISODate(startAt), toISODate(endAt)));
}

type FlightFacts = Pick<
  FlightDetails,
  | 'airline'
  | 'aircraft'
  | 'durationMinutes'
  | 'distanceKm'
  | 'countryFrom'
  | 'countryTo'
  | 'airportFromName'
  | 'airportToName'
>;

export const distanceOf = ({ distanceKm }: Pick<FlightDetails, 'distanceKm'>) =>
  distanceKm ? `${Math.round(distanceKm)} km` : null;

/** 'Scoot · Boeing 787 · 7h 15m · 5353 km' */
export function flightFacts(t: T, flight: FlightFacts): string {
  return joinFacts(
    flight.airline,
    flight.aircraft,
    formatMinutes(t, flight.durationMinutes ?? null),
    distanceOf(flight)
  );
}

/** '🇯🇵 Tokyo Narita → 🇸🇬 Singapore Changi'. `from` and `to` are for an airport without a name. */
export function flightAirports(flight: FlightFacts, from?: string, to?: string): string {
  return `${flagOf(flight.countryFrom)} ${flight.airportFromName ?? from ?? ''} → ${flagOf(flight.countryTo)} ${flight.airportToName ?? to ?? ''}`;
}

const STATUS: Record<string, Label> = {
  Expected: 'Expected',
  CheckIn: 'Check-in open',
  Boarding: 'Boarding',
  GateClosed: 'Gate closed',
  Departed: 'Departed',
  EnRoute: 'En route',
  Delayed: 'Delayed',
  Approaching: 'Approaching',
  Arrived: 'Arrived',
  Diverted: 'Diverted',
  Canceled: 'Cancelled',
  CanceledUncertain: 'Maybe cancelled',
};

/** 'EnRoute' -> 'En route'. A status we do not know is shown as it is. */
export function flightStatus(t: T, status: string): string {
  return STATUS[status] ? t(STATUS[status]) : status;
}
