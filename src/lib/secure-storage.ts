import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

import { logError } from './error';

// Up to version 17 the sign-in was plain text in AsyncStorage. Moved once per
// start, and before anything else, so an old copy never replaces a newer one.
const moved: Record<string, Promise<void>> = {};

async function moveOld(key: string) {
  try {
    const old = await AsyncStorage.getItem(key);
    if (old === null) return;
    if ((await SecureStore.getItemAsync(key)) === null) await SecureStore.setItemAsync(key, old);
    await AsyncStorage.removeItem(key);
  } catch (error) {
    // The old copy stays, and the next start tries again.
    logError(error, 'move sign-in');
  }
}

/**
 * Where Supabase keeps the sign-in: encrypted, with a key that never leaves
 * the phone. For small secrets only. Settings stay in AsyncStorage.
 */
export const secureStorage = {
  async getItem(key: string): Promise<string | null> {
    await (moved[key] ??= moveOld(key));
    try {
      return await SecureStore.getItemAsync(key);
    } catch (error) {
      // The phone lost its key: the same as signed out, and signing in fixes it.
      logError(error, 'read sign-in');
      return null;
    }
  },
  async setItem(key: string, value: string): Promise<void> {
    await (moved[key] ??= moveOld(key));
    await SecureStore.setItemAsync(key, value);
  },
  async removeItem(key: string): Promise<void> {
    await (moved[key] ??= moveOld(key));
    await AsyncStorage.removeItem(key);
    await SecureStore.deleteItemAsync(key);
  },
};
