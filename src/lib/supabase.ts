import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  createClient,
  isAuthRetryableFetchError,
  type PostgrestError,
  type Session,
  type SupabaseClient,
} from '@supabase/supabase-js';
import { AppState } from 'react-native';

import { ExpectedError } from './error';
import { FILE_LIMIT_MS, fetchInTime, noAnswer } from './online';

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
    global: {
      fetch: (url, init) =>
        fetchInTime(url, init, String(url).includes('/storage/v1/') ? FILE_LIMIT_MS : undefined),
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

/**
 * Who is signed in, or null. Throws noAnswer() when the sign-in is old and
 * cannot be renewed offline: that is not the same as signed out.
 */
export async function getSession(): Promise<Session | null> {
  const { data, error } = await supabase().auth.getSession();
  if (isAuthRetryableFetchError(error)) throw noAnswer();
  return data.session;
}

/** What the server answered, as an Error to throw. `text` is for people; the log also gets the server's words. */
export function serverError({ code, message }: PostgrestError, text?: string): Error {
  // Supabase leaves the code empty when the call never got an answer.
  if (code === '') return text ? new ExpectedError(text) : noAnswer();
  return text ? new Error(text, { cause: new Error(`${code}: ${message}`) }) : new Error(message);
}

/** One of our server functions said no. `reason` is its own word for it, like 'too_many'. */
export class RefusedError extends Error {
  reason: string;
  constructor(name: string, reason: string) {
    super(`The function "${name}" said ${reason}`);
    this.reason = reason;
  }
}

/** Calls one of our server functions (supabase/functions) as the person who is signed in. */
export async function callFunction(name: string, body: object, signal?: AbortSignal): Promise<unknown> {
  const { data, error } = await supabase().functions.invoke(name, { body, signal });
  if (!error) return data;
  // Nobody answered: that is noAnswer(), from fetchInTime.
  if (error.context instanceof Error) throw error.context;
  const answer = await error.context?.json().catch(() => null);
  throw new RefusedError(name, String(answer?.error ?? error.context?.status));
}

/** The link of one, for a picture. It needs signInHeaders() to load. */
export const functionUrl = (name: string, params: string[][]) =>
  `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/${name}?${new URLSearchParams(params)}`;

export async function signInHeaders(): Promise<Record<string, string>> {
  const session = await getSession();
  return {
    apikey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    ...(session && { Authorization: `Bearer ${session.access_token}` }),
  };
}
