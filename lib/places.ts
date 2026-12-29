/**
 * Address autocomplete via Google Places API (New).
 *
 * Billing is the reason this file looks the way it does:
 *
 * - Every keystroke-burst shares one SESSION TOKEN, and the session ends with
 *   one Place Details call. Ended that way, only the first 12 autocomplete
 *   requests of the session are billed; the rest are free.
 * - Place Details asks for `formattedAddress` and `location` ONLY. Both are
 *   Essentials fields. Adding `displayName` or `googleMapsUri` moves the whole
 *   call to Enterprise + Atmosphere pricing — the name comes from the
 *   suggestion instead, and the Maps link is built from the place id.
 * - The caller debounces and skips short input (components/molecules/address-field.tsx),
 *   and results are cached per query so retyping costs nothing.
 *
 * The key comes from EXPO_PUBLIC_GOOGLE_MAPS_KEY and ships in the bundle, like
 * the AeroDataBox key — restrict it to these APIs and cap its daily quota in
 * the Google Cloud console. See .env.example.
 */

import { light } from '@/theme/palette';

import { getT } from './i18n';
import { DARK_MAP_QUERY } from './map-style';

const BASE = 'https://places.googleapis.com/v1';

export function placesKey(): string | undefined {
  return process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || undefined;
}

export type Suggestion = {
  placeId: string;
  /** 'Gwangjang Market' */
  mainText: string;
  /** '88 Changgyeonggung-ro, Jongno District, Seoul' */
  secondaryText: string;
};

/** What a picked suggestion resolves to — the shape of a `places` row. */
export type PickedPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  googlePlaceId: string;
};

/** A saved place as a pin, or null when it was typed by hand and is nowhere on the map. */
export function pinOf(
  place: { name: string; address: string | null; lat: number | null; lng: number | null; googlePlaceId: string | null } | null
): PickedPlace | null {
  if (place?.lat == null || place.lng == null) return null;
  return {
    name: place.name,
    address: place.address ?? '',
    lat: place.lat,
    lng: place.lng,
    googlePlaceId: place.googlePlaceId ?? '',
  };
}

type AutocompleteResponse = {
  suggestions?: {
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
    };
  }[];
};

// Same query, same answers, within one app run. Keyed by the trimmed,
// lower-cased text so "Gwangjang " and "gwangjang" are one request.
const cache = new Map<string, Suggestion[]>();

export async function autocomplete(
  input: string,
  sessionToken: string,
  signal?: AbortSignal
): Promise<Suggestion[]> {
  const key = placesKey();
  if (!key) return [];

  const languageCode = getT().language;
  const cacheKey = `${languageCode}:${input.trim().toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (cached) return cached;

  const response = await fetch(`${BASE}/places:autocomplete`, {
    method: 'POST',
    signal,
    headers: {
      'Content-Type': 'application/json',
      'X-Goog-Api-Key': key,
      // Only what the list renders; the response is smaller and nothing here
      // changes the price.
      'X-Goog-FieldMask':
        'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat',
    },
    body: JSON.stringify({ input: input.trim(), sessionToken, languageCode }),
  });
  if (!response.ok) throw new Error(`Autocomplete failed (${response.status})`);

  const payload = (await response.json()) as AutocompleteResponse;
  const suggestions = (payload.suggestions ?? []).flatMap(({ placePrediction: p }) =>
    p?.placeId
      ? [
          {
            placeId: p.placeId,
            mainText: p.structuredFormat?.mainText?.text ?? p.text?.text ?? '',
            secondaryText: p.structuredFormat?.secondaryText?.text ?? '',
          },
        ]
      : []
  );
  cache.set(cacheKey, suggestions);
  return suggestions;
}

/**
 * Resolves a suggestion to an address and coordinates, ending the session.
 *
 * The field mask is the price: keep it to Essentials fields.
 */
export async function placeDetails(suggestion: Suggestion, sessionToken: string): Promise<PickedPlace> {
  const key = placesKey();
  if (!key) throw new Error('No Google Maps key configured.');

  const response = await fetch(
    `${BASE}/places/${encodeURIComponent(suggestion.placeId)}?sessionToken=${encodeURIComponent(sessionToken)}&languageCode=${getT().language}`,
    {
      headers: {
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask': 'id,formattedAddress,location',
      },
    }
  );
  if (!response.ok) throw new Error(`Place details failed (${response.status})`);

  const place = (await response.json()) as {
    id?: string;
    formattedAddress?: string;
    location?: { latitude?: number; longitude?: number };
  };
  if (place.location?.latitude == null || place.location.longitude == null) {
    throw new Error('That place has no location.');
  }

  return {
    name: suggestion.mainText,
    address: place.formattedAddress ?? suggestion.secondaryText,
    lat: place.location.latitude,
    lng: place.location.longitude,
    googlePlaceId: place.id ?? suggestion.placeId,
  };
}

/**
 * A Google Maps link that opens the exact place — the Maps app on Android and
 * on iOS when installed, the website otherwise. Built here rather than
 * requested, since `googleMapsUri` is a Pro field.
 */
export function mapsUrlFor(place: { name: string; lat: number; lng: number; googlePlaceId?: string | null }) {
  const query = encodeURIComponent(`${place.lat},${place.lng}`);
  const id = place.googlePlaceId ? `&query_place_id=${encodeURIComponent(place.googlePlaceId)}` : '';
  return `https://www.google.com/maps/search/?api=1&query=${query}${id}`;
}

/**
 * A small map image centred on the place (Maps Static API).
 *
 * Billed per image load, so the caller must cache it on disk — expo-image
 * does by default — rather than refetching on every visit.
 */
export function staticMapUrl(
  lat: number,
  lng: number,
  { width, height, isDark }: { width: number; height: number; isDark: boolean }
): string | undefined {
  const key = placesKey();
  if (!key) return undefined;
  const center = `${lat},${lng}`;
  return (
    'https://maps.googleapis.com/maps/api/staticmap' +
    // 640 is the API's per-side limit; scale=2 doubles the pixels for sharp screens.
    `?center=${center}&zoom=15&size=${Math.min(640, Math.round(width))}x${Math.min(640, Math.round(height))}&scale=2` +
    `&markers=color:${light.place.replace('#', '0x')}%7C${center}${isDark ? DARK_MAP_QUERY : ''}&key=${encodeURIComponent(key)}`
  );
}
