import type { NewDestination, NewTripInput } from '@/db/queries/trips';
import type { EventKind } from '@/db/schema';

import { toISODate } from './date';
import { EVENT_KINDS, type Feature } from './features';
import type { T } from './i18n';

/** What the New event form holds. */
export type EventFormState = {
  kind: EventKind;
  features: readonly Feature[];
  title: string;
  startDate: string | null;
  endDate: string | null;
  destinations: NewDestination[];
  companions: string[];
  /** A name being typed, not added yet. */
  companionDraft: string;
  /** null: your default. */
  currency: string | null;
};

export const BLANK_EVENT: EventFormState = {
  kind: 'trip',
  features: EVENT_KINDS.trip.features,
  title: '',
  startDate: null,
  endDate: null,
  destinations: [],
  companions: [],
  companionDraft: '',
  currency: null,
};

/** Only a trip has more than one day. */
export const isOneDay = ({ kind }: EventFormState): boolean => kind !== 'trip';

/** The day of a one-day event. A day plan or a hangout is today, until you pick another day. */
export const dayOf = ({ kind, startDate }: EventFormState): string | null =>
  startDate ?? (kind === 'costs' ? null : toISODate(new Date()));

export const hasDestinations = ({ kind, features }: EventFormState): boolean =>
  kind === 'trip' && features.includes('timeline');

/** What stops the event from being created, first field first. null: nothing. */
export function missingInEvent(t: T, { title, companionDraft }: EventFormState): string | null {
  if (!title.trim()) return t('Add a name for the event.');
  // A typed name that is not added yet would be lost.
  const name = companionDraft.trim();
  return name ? t('“{name}” is not added yet. Tap Add, or clear the box.', { name }) : null;
}

/** Turns the form into the event to create. */
export function eventFromState(state: EventFormState): NewTripInput {
  const oneDay = isOneDay(state);
  return {
    title: state.title.trim(),
    kind: state.kind,
    features: state.features,
    startDate: oneDay ? dayOf(state) : state.startDate,
    endDate: oneDay ? dayOf(state) : state.endDate,
    destinations: hasDestinations(state) ? state.destinations.filter((stop) => stop.name.trim()) : [],
    companions: state.companions,
  };
}
