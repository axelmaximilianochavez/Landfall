import { focusManager, MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { logError } from '@/lib/error';

export const MINUTE = 60_000;

/** `retry` for free calls: one more try, but not when the first was too slow. */
export const retryOnce = (failures: number, error: Error) => failures < 1 && error.name !== 'AbortError';

/**
 * Keeps answers from the internet for a while: weather, exchange rates, places.
 * Not for events: those are in SQLite, and db/live.ts keeps them fresh.
 * In memory only, nothing is saved on the phone.
 */
export const queryClient = new QueryClient({
  // The screen shows what went wrong. These are for the log.
  queryCache: new QueryCache({ onError: (error, { queryKey }) => logError(error, String(queryKey[0])) }),
  mutationCache: new MutationCache({ onError: (error) => logError(error, 'send') }),
  defaultOptions: {
    queries: {
      // Some calls cost money, so a query must ask for a second try itself.
      retry: false,
      refetchOnWindowFocus: false,
      // Always try, so being offline shows an error and not a loader for ever.
      networkMode: 'always',
      gcTime: 60 * MINUTE,
    },
    mutations: { networkMode: 'always' },
  },
});

// A phone has no window focus: coming back to the app is the same thing.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => focusManager.setFocused(state === 'active'));
}
