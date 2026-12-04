import AsyncStorage from '@react-native-async-storage/async-storage';
import { useCallback, useEffect, useState } from 'react';

const KEY = 'landfall.profile.v1';

/** The person using this device. */
export type Profile = { name: string; email: string };

const EMPTY: Profile = { name: '', email: '' };

/**
 * The account owner's own details.
 *
 * Kept outside SQLite, like the onboarding flag: there are no accounts yet,
 * and this is one record per install rather than trip data. Each trip still
 * has its own `isSelf` person row — saving a name here is what keeps those in
 * step (see renameSelf in db/queries/account.ts).
 *
 * `profile` is undefined until the read resolves.
 */
export function useProfile() {
  const [profile, setProfile] = useState<Profile | undefined>(undefined);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (active) setProfile(raw ? { ...EMPTY, ...(JSON.parse(raw) as Partial<Profile>) } : EMPTY);
      })
      // A bad or unreadable record should not lock the screen; start blank.
      .catch(() => {
        if (active) setProfile(EMPTY);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveProfile = useCallback(async (next: Profile) => {
    setProfile(next);
    await AsyncStorage.setItem(KEY, JSON.stringify(next)).catch(() => {});
  }, []);

  return { profile, saveProfile };
}
