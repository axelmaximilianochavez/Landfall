import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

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

/** Reads the stored profile. A bad or unreadable record reads as blank. */
export async function loadProfile(): Promise<Profile> {
  try {
    const raw = await AsyncStorage.getItem(KEY);
    return raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Profile>) } : EMPTY;
  } catch {
    return EMPTY;
  }
}

export async function storeProfile(next: Profile): Promise<void> {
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
 * `profile` is undefined until the read resolves.
 */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | undefined>(undefined);

  useEffect(() => {
    let active = true;
    loadProfile().then((stored) => {
      if (active) setProfile(stored);
    });
    return () => {
      active = false;
    };
  }, []);

  const saveProfile = useCallback(async (next: Profile) => {
    setProfile(next);
    await storeProfile(next);
  }, []);

  return { profile, saveProfile };
}
