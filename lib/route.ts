import type { TimelineItem } from '@/db/queries/trip';

import { distanceKm, greatCirclePath, type LatLng } from './geo';
import type { T } from './i18n';

/**
 * The trip as a line on a map: every point it passes through, in timeline
 * order, and the legs between them.
 *
 * Only items that know where they are take part — a looked-up flight (both
 * airports) and a stay or place pinned with the address search. A train has
 * no coordinates yet, so it is simply not drawn; the line goes straight from
 * the stop before it to the stop after.
 */

export type StopKind = 'airport' | 'stay' | 'place';

export type Stop = LatLng & {
  key: string;
  /** 1-based position along the route; null for an undated item off the route. */
  number: number | null;
  kind: StopKind;
  label: string;
  /** Second line: the airport name, the address. */
  detail: string | null;
  itemId: string;
};

export type Leg = {
  key: string;
  from: Stop;
  to: Stop;
  /** A flight is drawn as a great circle; anything else as a straight line. */
  mode: 'flight' | 'ground';
  /** Where the direction arrow sits, and which way it points (degrees from north). */
  mid: LatLng;
  bearing: number;
};

export type Route = { stops: Stop[]; legs: Leg[]; offRoute: Stop[] };

/** Two points closer than this are the same stop: landing at NRT, then NRT again. */
const SAME_PLACE_KM = 0.3;

function pointsOf(t: T, item: TimelineItem): Omit<Stop, 'key' | 'number'>[] {
  const d = item.details;
  if (d?.kind === 'flight' && d.fromLat != null && d.fromLon != null && d.toLat != null && d.toLon != null) {
    return [
      {
        latitude: d.fromLat,
        longitude: d.fromLon,
        kind: 'airport',
        label: d.from ?? t('Departure'),
        detail: d.airportFromName ?? null,
        itemId: item.id,
      },
      {
        latitude: d.toLat,
        longitude: d.toLon,
        kind: 'airport',
        label: d.to ?? t('Arrival'),
        detail: d.airportToName ?? null,
        itemId: item.id,
      },
    ];
  }
  const place = item.fromPlace;
  if ((item.kind === 'lodging' || item.kind === 'activity') && place?.lat != null && place.lng != null) {
    return [
      {
        latitude: place.lat,
        longitude: place.lng,
        kind: item.kind === 'lodging' ? 'stay' : 'place',
        label: item.title,
        detail: place.address,
        itemId: item.id,
      },
    ];
  }
  return [];
}

function bearingBetween(a: LatLng, b: LatLng): number {
  const rad = Math.PI / 180;
  const y = Math.sin((b.longitude - a.longitude) * rad) * Math.cos(b.latitude * rad);
  const x =
    Math.cos(a.latitude * rad) * Math.sin(b.latitude * rad) -
    Math.sin(a.latitude * rad) * Math.cos(b.latitude * rad) * Math.cos((b.longitude - a.longitude) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}

/** Midpoint and heading there. For a flight, on the curve the map actually draws. */
function arrowFor(from: LatLng, to: LatLng, mode: Leg['mode']): Pick<Leg, 'mid' | 'bearing'> {
  if (mode === 'flight') {
    const path = greatCirclePath(from, to, 20);
    return { mid: path[10], bearing: bearingBetween(path[9], path[11]) };
  }
  return {
    mid: { latitude: (from.latitude + to.latitude) / 2, longitude: (from.longitude + to.longitude) / 2 },
    bearing: bearingBetween(from, to),
  };
}

/** `items` in timeline order, as useTrip returns them. */
export function buildRoute(t: T, items: TimelineItem[]): Route {
  const stops: Stop[] = [];
  const legs: Leg[] = [];
  const offRoute: Stop[] = [];

  for (const item of items) {
    const points = pointsOf(t, item);
    // An undated item has no place in the sequence; show it, but off the line.
    if (!item.startAt) {
      points.forEach((point, i) => offRoute.push({ ...point, key: `${item.id}:${i}`, number: null }));
      continue;
    }

    points.forEach((point, i) => {
      const previous = stops[stops.length - 1];
      if (previous && distanceKm(previous, point) < SAME_PLACE_KM) return;

      const stop: Stop = { ...point, key: `${item.id}:${i}`, number: stops.length + 1 };
      if (previous) {
        // The second point of a flight is its arrival: that leg was flown.
        const mode = item.kind === 'flight' && i === 1 ? 'flight' : 'ground';
        legs.push({ key: `${previous.key}->${stop.key}`, from: previous, to: stop, mode, ...arrowFor(previous, stop, mode) });
      }
      stops.push(stop);
    });
  }

  return { stops, legs, offRoute };
}
