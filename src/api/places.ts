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
 * - The field waits for you to stop typing and skips short input
 *   (components/molecules/address-field.tsx), and results are kept, so
 *   retyping costs nothing.
 *
 * The key comes from EXPO_PUBLIC_GOOGLE_MAPS_KEY and ships in the bundle, like
 * the AeroDataBox key — restrict it to these APIs and cap its daily quota in
 * the Google Cloud console. See .env.example.
 */

import { useMutation, useQuery } from '@tanstack/react-query';
import { useRef } from 'react';

import { getT, useT } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { fetchInTime } from '@/lib/online';
import { DARK_MAP_QUERY } from '@/lib/map-style';
import type { PickedPlace } from '@/lib/pin';
import { light } from '@/theme/palette';

const BASE = 'https://places.googleapis.com/v1';

const placesKey = () => process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY || undefined;

export type Suggestion = {
  placeId: string;
  /** 'Gwangjang Market' */
  mainText: string;
  /** '88 Changgyeonggung-ro, Jongno District, Seoul' */
  secondaryText: string;
};

type AutocompleteResponse = {
  suggestions?: {
    placePrediction?: {
      placeId?: string;
      text?: { text?: string };
      structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } };
    };
  }[];
};

async function autocomplete(
  input: string,
  sessionToken: string,
  signal?: AbortSignal
): Promise<Suggestion[]> {
  const key = placesKey();
  if (!key) return [];

  const response = await fetchInTime(`${BASE}/places:autocomplete`, {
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
    body: JSON.stringify({ input: input.trim(), sessionToken, languageCode: getT().language }),
  });
  if (!response.ok) throw new Error(`Autocomplete failed (${response.status})`);

  const payload = (await response.json()) as AutocompleteResponse;
  return (payload.suggestions ?? []).flatMap(({ placePrediction: p }) =>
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
}

/**
 * Resolves a suggestion to an address and coordinates, ending the session.
 *
 * The field mask is the price: keep it to Essentials fields.
 */
async function placeDetails(suggestion: Suggestion, sessionToken: string): Promise<PickedPlace> {
  const key = placesKey();
  if (!key) throw new Error('No Google Maps key configured.');

  const response = await fetchInTime(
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

/**
 * Google's suggestions for `query`, while `active`. Picking one finds it on the
 * map and ends the billing session. A failed call is never tried again on its
 * own: it can cost money.
 */
export function usePlaceSearch(query: string, active: boolean) {
  const { language } = useT();
  // One token from the first request until a pick ends the session.
  const session = useRef<string | null>(null);
  const enabled = active && !!placesKey();

  const search = useQuery({
    // "Gwangjang" and "gwangjang" are one request.
    queryKey: ['places', language, query.toLowerCase()],
    // A newer query cancels the one in flight.
    queryFn: ({ signal }) => autocomplete(query, (session.current ??= newId()), signal),
    enabled,
    staleTime: Infinity,
  });

  const details = useMutation({
    mutationFn: (suggestion: Suggestion) => placeDetails(suggestion, session.current ?? newId()),
    onSuccess: () => {
      session.current = null;
    },
  });

  return {
    suggestions: (enabled && search.data) || [],
    searching: enabled && search.isPending,
    failed: (enabled && search.isError) || details.isError,
    /** The picked one is being found on the map. */
    finding: details.isPending,
    pick: (suggestion: Suggestion, onFound: (place: PickedPlace) => void) =>
      details.mutate(suggestion, { onSuccess: onFound }),
    clearProblem: details.reset,
  };
}
