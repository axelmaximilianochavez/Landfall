import type MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { ComponentProps } from 'react';

import type { FullTrip } from '@/db/queries/trip';
import type { EventKind, Trip } from '@/db/schema';

import type { Label } from './i18n';

/** The parts of an event you can turn on or off. People are always there. */
export type Feature = 'timeline' | 'expenses' | 'photos';
export const FEATURES: readonly Feature[] = ['timeline', 'expenses', 'photos'];

/** Its column on the event. */
export const FLAG = {
  timeline: 'hasTimeline',
  expenses: 'hasExpenses',
  photos: 'hasPhotos',
} as const satisfies Record<Feature, keyof Trip>;

type Look = {
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  tint: 'settled' | 'transit' | 'stay' | 'place';
  label: Label;
};

export const FEATURE_LOOK: Record<Feature, Look & { caption: Label }> = {
  timeline: { icon: 'timeline-text-outline', tint: 'transit', label: 'Timeline', caption: 'Flights, stays and places, with a map' },
  expenses: { icon: 'cash-multiple', tint: 'settled', label: 'Expenses', caption: 'Split the costs and settle up' },
  photos: { icon: 'image-multiple-outline', tint: 'stay', label: 'Photos', caption: 'Pictures and a shared album' },
};

/** The quick starts of a new event. Each one only picks what is on at first. */
export const EVENT_KINDS: Record<EventKind, Look & { example: Label; features: readonly Feature[] }> = {
  trip: { icon: 'airplane', tint: 'transit', label: 'Trip', example: 'Tokyo → Seoul', features: FEATURES },
  day: { icon: 'shopping-outline', tint: 'stay', label: 'Day plan', example: 'Shopping in Shibuya', features: FEATURES },
  hangout: { icon: 'party-popper', tint: 'place', label: 'Hangout', example: 'Birthday dinner', features: ['expenses', 'photos'] },
  costs: { icon: 'cash-multiple', tint: 'settled', label: 'Only expenses', example: 'A gift for Ben', features: ['expenses'] },
};

/** A kind this version does not know (a friend has a newer app) looks like a trip. */
export const kindLook = (kind: EventKind) => EVENT_KINDS[kind] ?? EVENT_KINDS.trip;

/** Is there something in it? Then it cannot be turned off. */
export function featureUsed(trip: FullTrip, feature: Feature): boolean {
  switch (feature) {
    case 'timeline':
      return trip.items.length + trip.segments.length > 0;
    case 'expenses':
      return trip.expenses.length + trip.settlements.length > 0;
    case 'photos':
      return !!trip.albumUrl || livePhotos(trip).length > 0;
  }
}

/** Shown or not. One with something in it always is, so nothing ever disappears. */
export const featureOn = (trip: FullTrip, feature: Feature): boolean =>
  trip[FLAG[feature]] || featureUsed(trip, feature);

/** Not the photos of a stay or place that was removed. */
const livePhotos = (trip: FullTrip) =>
  trip.photos.filter((photo) => !photo.itemId || trip.items.some((item) => item.id === photo.itemId));
