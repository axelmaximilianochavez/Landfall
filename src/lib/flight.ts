import type { FlightDetails } from './item-text';

/** What Refresh on a flight fills in. Same list as private.without_refresh on the server. */
const REFRESHED = [
  'departureTerminal',
  'arrivalTerminal',
  'gate',
  'liveStatus',
  'revisedDeparture',
  'revisedArrival',
  'durationMinutes',
  'lookedUpAt',
] as const satisfies readonly (keyof FlightDetails)[];

/** Every field, so a new one cannot be forgotten in the list. */
export type RefreshedFields = { [K in (typeof REFRESHED)[number]]: FlightDetails[K] };

/**
 * True when someone only pressed Refresh: that is for them, not news for friends.
 * A gate typed by hand is news: it does not change lookedUpAt.
 */
export function isOnlyRefresh(was: Partial<FlightDetails>, now: Partial<FlightDetails>): boolean {
  if (was.lookedUpAt === now.lookedUpAt) return false;
  const rest = (details: Partial<FlightDetails>) =>
    Object.entries(details).filter(([field]) => !(REFRESHED as readonly string[]).includes(field)).sort();
  return JSON.stringify(rest(was)) === JSON.stringify(rest(now));
}
