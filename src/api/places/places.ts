/**
 * Address search and map pictures from Google, through our own server
 * (supabase/functions/maps). The Google key is there, not in the app.
 *
 * Both can cost money, so:
 * - Every keystroke-burst shares one SESSION TOKEN, and the session ends with
 *   one Place Details call. Ended that way, only the first 12 autocomplete
 *   requests of the session are billed; the rest are free.
 * - The field waits for you to stop typing and skips short input
 *   (components/molecules/address-field.tsx), and results are kept, so
 *   retyping costs nothing.
 */

import { queryOptions, useMutation, useQuery } from '@tanstack/react-query';
import { Image } from 'expo-image';
import { useRef } from 'react';

import { getT, useT } from '@/lib/i18n';
import { newId } from '@/lib/id';
import { DARK_MAP_STYLES } from '@/lib/map-style';
import { readAnswer } from '@/lib/online';
import type { PickedPlace } from '@/lib/pin';
import { callFunction, functionUrl, signInHeaders } from '@/lib/supabase';
import { light } from '@/theme/palette';

import { placeAnswer, suggestionsAnswer, type Suggestion } from './places-types';

export async function autocomplete(input: string, session: string, signal?: AbortSignal): Promise<Suggestion[]> {
  const answer = await callFunction('maps', { search: input.trim(), session, language: getT().language }, signal);
  const { suggestions } = readAnswer(suggestionsAnswer, answer);
  return suggestions.flatMap(({ placePrediction: p }) =>
    p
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

/** Resolves a suggestion to an address and coordinates, ending the session. */
export async function placeDetails(suggestion: Suggestion, session: string): Promise<PickedPlace> {
  const answer = await callFunction('maps', { place: suggestion.placeId, session, language: getT().language });
  const place = readAnswer(placeAnswer, answer);
  return {
    name: suggestion.mainText,
    address: place.formattedAddress ?? suggestion.secondaryText,
    lat: place.location.latitude,
    lng: place.location.longitude,
    googlePlaceId: place.id ?? suggestion.placeId,
  };
}

/** A picture of the map around a place. Billed per load, so whoever shows it keeps it on disk. */
export const mapPictureQuery = (lat: number, lng: number, isDark: boolean) =>
  queryOptions({
    queryKey: ['map-picture', lat, lng, isDark],
    queryFn: async () => {
      const uri = functionUrl('maps', [
        ['lat', lat.toFixed(6)],
        ['lng', lng.toFixed(6)],
        ['pin', light.place.slice(1)],
        ...(isDark ? DARK_MAP_STYLES : []).map((style) => ['style', style]),
      ]);
      // On the phone already: it needs no sign-in, so it also shows offline.
      if (await Image.getCachePathAsync(uri)) return { uri };
      return { uri, headers: await signInHeaders() };
    },
    // The sign-in inside it gets old.
    gcTime: 0,
  });

export const useMapPicture = (lat: number, lng: number, isDark: boolean) =>
  useQuery(mapPictureQuery(lat, lng, isDark)).data;

/**
 * Google's suggestions for `query`, while `active`. Picking one finds it on the
 * map and ends the billing session. A failed call is never tried again on its
 * own: it can cost money.
 */
export function usePlaceSearch(query: string, active: boolean) {
  const { language } = useT();
  // One token from the first request until a pick ends the session.
  const session = useRef<string | null>(null);

  const search = useQuery({
    // "Gwangjang" and "gwangjang" are one request.
    queryKey: ['places', language, query.toLowerCase()],
    // A newer query cancels the one in flight.
    queryFn: ({ signal }) => autocomplete(query, (session.current ??= newId()), signal),
    enabled: active,
    staleTime: Infinity,
  });

  const details = useMutation({
    mutationFn: (suggestion: Suggestion) => placeDetails(suggestion, session.current ?? newId()),
    onSuccess: () => {
      session.current = null;
    },
  });

  return {
    suggestions: (active && search.data) || [],
    searching: active && search.isPending,
    failed: (active && search.isError) || details.isError,
    /** The picked one is being found on the map. */
    finding: details.isPending,
    pick: (suggestion: Suggestion, onFound: (place: PickedPlace) => void) =>
      details.mutate(suggestion, { onSuccess: onFound }),
    clearProblem: details.reset,
  };
}
