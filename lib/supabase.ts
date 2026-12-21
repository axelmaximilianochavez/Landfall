import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

let client: SupabaseClient | null = null;

/**
 * The Supabase client. It is made on first use, so a build without the
 * Supabase env vars still opens and only fails when it needs Supabase.
 *
 * The URL and publishable key ship inside the app on purpose: Row Level
 * Security in the database decides who can read what.
 */
export function supabase(): SupabaseClient {
  if (client) return client;

  const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
  const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) {
    throw new Error(
      'EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY is not set. See .env.example.'
    );
  }

  const next = createClient(url, key, {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });

  // Refresh the session only while the app is open (Supabase's Expo guide).
  if (AppState.currentState === 'active') next.auth.startAutoRefresh();
  AppState.addEventListener('change', (state) => {
    if (state === 'active') next.auth.startAutoRefresh();
    else next.auth.stopAutoRefresh();
  });

  client = next;
  return next;
}
