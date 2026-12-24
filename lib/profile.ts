import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useSyncExternalStore } from 'react';

import { DEFAULT_CURRENCY } from './money';

const KEY = 'landfall.profile.v1';

/**
 * The person using this device. `photo` is a URL from Google sign-in.
 * `phone` is international, like '+819012345678'; only on this phone for now.
 * `currency` is what a new trip starts with. `friendAlerts` is the
 * "Friends' changes" switch in Settings.
 */
export type Profile = {
  name: string;
  email: string;
  photo: string | null;
  phone: string | null;
  currency: string;
  friendAlerts: boolean;
};

const EMPTY: Profile = {
  name: '',
  email: '',
  photo: null,
  phone: null,
  currency: DEFAULT_CURRENCY,
  friendAlerts: true,
};

// Read from storage once, then kept here, so every screen has it at once.
let current: Profile | undefined;
const listeners = new Set<() => void>();
const get = () => current;
const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

function keep(next: Profile) {
  current = next;
  listeners.forEach((listener) => listener());
}

/** The stored profile. A bad or unreadable record reads as blank. */
export async function loadProfile(): Promise<Profile> {
  if (current) return current;
  let stored = EMPTY;
  try {
    const raw = await AsyncStorage.getItem(KEY);
    if (raw) stored = { ...EMPTY, ...(JSON.parse(raw) as Partial<Profile>) };
  } catch {
    // Blank.
  }
  // Saved while this was reading: that one is newer.
  if (!current) keep(stored);
  return current ?? stored;
}

export async function storeProfile(next: Profile): Promise<void> {
  keep(next);
  await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
}

/**
 * The account owner's own details.
 *
 * Kept outside SQLite, like the onboarding flag: one record per install
 * rather than trip data. Google sign-in fills the email (see lib/auth.ts).
 * Each trip still has its own `isSelf` person row — saving a name here is
 * what keeps those in step (see renameSelf in db/queries/account.ts).
 *
 * `profile` is undefined only until the first read, when the app starts.
 */
export function useProfile() {
  const profile = useSyncExternalStore(subscribe, get, get);
  useEffect(() => {
    loadProfile();
  }, []);
  return { profile, saveProfile: storeProfile };
}
