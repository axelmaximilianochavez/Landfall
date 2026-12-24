import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { Platform } from 'react-native';

import { getT } from './i18n';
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

/** Takes "Ana updated Lisbon" off the phone, once the trip or the inbox is open. */
export async function clearFriendAlerts(tripId?: string): Promise<void> {
  if (!notificationsSupported) return;
  const { dismissFriendAlerts } = await import('./notify');
  await dismissFriendAlerts(tripId);
}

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
  const { error } = await supabase().rpc('save_push_phone', {
    phone_token: token,
    phone_language: getT().language,
  });
  if (error) throw new Error(error.message);
  await AsyncStorage.setItem(KEY, token);
  return 'on';
}

export type AskResult = 'sent' | 'no_phone' | 'too_soon';

/**
 * Sends "Ana asks you to pay" with your text to a friend's phone. What the
 * answers mean is in the server's ask_to_pay (*_payment_alerts.sql).
 */
export async function askToPay(tripId: string, payerId: string, message: string): Promise<AskResult> {
  const { data, error } = await supabase().rpc('ask_to_pay', { on_trip: tripId, payer_id: payerId, message });
  if (error) throw new Error(getT()("Couldn't send it. Check your connection and try again."));
  return data as AskResult;
}
