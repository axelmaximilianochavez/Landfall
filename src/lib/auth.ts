import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthError, isAuthRetryableFetchError } from '@supabase/supabase-js';
import * as Crypto from 'expo-crypto';
import { useEffect, useState } from 'react';
import {
  GoogleOneTapSignIn,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
  type OneTapUser,
} from 'react-native-nitro-google-signin';

import { logError } from './error';
import { setFriendAlerts } from './friend-alerts';
import { getT } from './i18n';
import { supabase } from './supabase';

const KEY = 'landfall.auth.v1';

/** The account signed in on this phone. */
export type AuthUser = {
  /** Supabase user id. The database rules use it to know who is asking. */
  id: string;
  /** Google's stable id for the account. Use this, not the email, as a key. */
  googleId: string;
  email: string;
  name: string;
  photo: string | null;
};

/**
 * Sign in with Google (react-native-nitro-google-signin, Android Credential
 * Manager). Needs a development build: it does not run in Expo Go.
 *
 * Android only for now. Its Expo config plugin is not in app.json: Android
 * does not need it when webClientId is passed here, and the plugin fails
 * without an iOS client. Add it with `iosUrlScheme` when iOS is set up.
 *
 * Google's ID token is then sent to Supabase, which checks it and returns
 * its own session. The Google provider in Supabase must list the Web client
 * ID first, then the Android one.
 */
function configure(nonce?: string) {
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) {
    throw new Error('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set. See .env.example.');
  }
  GoogleOneTapSignIn.configure({ webClientId, nonce });
}

/** Returns the signed-in user, or null when the person closed the Google sheet. */
export async function signInWithGoogle(): Promise<AuthUser | null> {
  // New nonce each time. Google puts its SHA-256 hash in the ID token and
  // Supabase checks it against the raw one, so a copied token is useless.
  const rawNonce = Crypto.randomUUID();
  const nonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  configure(nonce);
  const auth = supabase().auth;
  try {
    await GoogleOneTapSignIn.checkPlayServices();
    // Saved account first, then any account on the phone, then the full picker.
    let response = await GoogleOneTapSignIn.signIn();
    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.createAccount();
    }
    if (isNoSavedCredentialFoundResponse(response)) {
      response = await GoogleOneTapSignIn.presentExplicitSignIn();
    }
    if (!isSuccessResponse(response)) return null;

    // Trade Google's ID token for a Supabase session.
    const { data, error } = await auth.signInWithIdToken({
      provider: 'google',
      token: response.data.idToken,
      nonce: rawNonce,
    });
    if (error) throw error;

    const user = toAuthUser(data.user.id, response.data.user);
    await AsyncStorage.setItem(KEY, JSON.stringify(user));
    return user;
  } catch (error) {
    if (!isAuthRetryableFetchError(error)) logError(error, 'sign-in');
    throw new Error(signInErrorMessage(error));
  }
}

/** Forgets the account on this phone, then tells Supabase and Google. */
export async function signOut(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => {});
  // First, while the server still knows who this is.
  await setFriendAlerts(false).catch(() => {});
  try {
    // 'local' ends only this phone's session, not the user's other phones.
    await supabase().auth.signOut({ scope: 'local' });
  } catch {
    // The next sign-in replaces the session anyway.
  }
  try {
    configure();
    await GoogleOneTapSignIn.signOut();
  } catch {
    // Already signed out here; a Google-side failure should not block it.
  }
}

/** Takes Landfall off the person's Google account, after the account is deleted. */
export async function disconnectGoogle(email: string): Promise<void> {
  configure();
  await GoogleOneTapSignIn.revokeAccess(email);
}

/** The stored user: undefined while reading, null when signed out. */
export function useAuthUser(): AuthUser | null | undefined {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        const stored = raw ? (JSON.parse(raw) as Partial<AuthUser>) : null;
        // Saved before Supabase (no id): sign in once more to get a session.
        if (active) setUser(stored?.id ? (stored as AuthUser) : null);
      })
      // A bad record means signed out, not a locked app.
      .catch(() => {
        if (active) setUser(null);
      });
    return () => {
      active = false;
    };
  }, []);

  return user;
}

function toAuthUser(id: string, user: OneTapUser): AuthUser {
  return {
    id,
    googleId: user.id,
    email: user.email ?? '',
    name: user.name ?? user.givenName ?? '',
    photo: largerPhoto(user.photo),
  };
}

/**
 * Google gives a 96px photo (URL ends in "=s96-c"). Ask for 256px so the
 * bigger avatars stay sharp. Other URLs are kept as they are.
 */
function largerPhoto(photo: string | null): string | null {
  return photo ? photo.replace(/=s\d+-c$/, '=s256-c') : null;
}

function signInErrorMessage(error: unknown): string {
  const t = getT();
  // Supabase said no. Show its reason: it names the setup problem
  // (client IDs, nonce, paused project) while we are still testing.
  if (isAuthError(error)) {
    return t('Landfall could not sign you in: {reason}', { reason: error.message });
  }
  if (isErrorWithCode(error)) {
    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return t('Google Play services is missing or out of date on this phone.');
    }
    if (error.code === statusCodes.DEVELOPER_ERROR) {
      // Wrong SHA-1, package name or client ID in Google Cloud.
      return t('Google sign-in is not set up for this build of the app.');
    }
  }
  return t('Could not sign in with Google. Check your connection and try again.');
}
