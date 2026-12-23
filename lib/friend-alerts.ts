import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import { supabase } from './supabase';

/**
 * Expo Go cannot load expo-notifications on Android at all (it throws on
 * import), so notifications only run in a real build — the APK. lib/notify.ts
 * is imported dynamically, never statically, so Expo Go never evaluates it.
 * The web version is only for looking at screens, so not there either.
 */
export const notificationsSupported =
  Platform.OS !== 'web' && Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

// The address the server has for this phone, so it can be taken back.
const KEY = 'landfall.push-token.v1';

/**
 * Makes the server match the switch in Settings: "Ana updated Lisbon" on this
 * phone, or not. The server sends the message (*_friend_alerts.sql).
 * Safe to call again: the app does at every start, as the address can change.
 * Throws when the server cannot be reached.
 */
export async function setFriendAlerts(on: boolean): Promise<'on' | 'off' | 'blocked'> {
  if (!notificationsSupported) return on ? 'on' : 'off';
  if (!on) {
    const saved = await AsyncStorage.getItem(KEY);
    if (saved) {
      const { error } = await supabase().rpc('forget_push_phone', { phone_token: saved });
      if (error) throw new Error(error.message);
      await AsyncStorage.removeItem(KEY);
    }
    return 'off';
  }

  const { pushToken } = await import('./notify');
  const token = await pushToken();
  if (!token) return 'blocked';
  const { error } = await supabase().rpc('save_push_phone', { phone_token: token });
  if (error) throw new Error(error.message);
  await AsyncStorage.setItem(KEY, token);
  return 'on';
}
