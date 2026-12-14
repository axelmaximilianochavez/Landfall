import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useState } from 'react';
import {
  GoogleOneTapSignIn,
  isErrorWithCode,
  isNoSavedCredentialFoundResponse,
  isSuccessResponse,
  statusCodes,
  type OneTapUser,
} from 'react-native-nitro-google-signin';

const KEY = 'landfall.auth.v1';

/** The Google account signed in on this phone. */
export type AuthUser = {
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
 * For now the account is only remembered on this phone, so nothing here is a
 * security check yet. When trips move to a server, send the idToken there and
 * check it on the server (see the Google sign-in docs).
 */
let configured = false;

function configure() {
  if (configured) return;
  const webClientId = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
  if (!webClientId) {
    throw new Error('EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID is not set. See .env.example.');
  }
  GoogleOneTapSignIn.configure({ webClientId });
  configured = true;
}

/** Returns the signed-in user, or null when the person closed the Google sheet. */
export async function signInWithGoogle(): Promise<AuthUser | null> {
  configure();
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

    const user = toAuthUser(response.data.user);
    await AsyncStorage.setItem(KEY, JSON.stringify(user));
    return user;
  } catch (error) {
    throw new Error(signInErrorMessage(error));
  }
}

/** Forgets the account on this phone, then tells Google. */
export async function signOut(): Promise<void> {
  await AsyncStorage.removeItem(KEY).catch(() => {});
  try {
    configure();
    await GoogleOneTapSignIn.signOut();
  } catch {
    // Already signed out here; a Google-side failure should not block it.
  }
}

/** The stored user: undefined while reading, null when signed out. */
export function useAuthUser(): AuthUser | null | undefined {
  const [user, setUser] = useState<AuthUser | null | undefined>(undefined);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (active) setUser(raw ? (JSON.parse(raw) as AuthUser) : null);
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

function toAuthUser(user: OneTapUser): AuthUser {
  return {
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
  if (isErrorWithCode(error)) {
    if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
      return 'Google Play services is missing or out of date on this phone.';
    }
    if (error.code === statusCodes.DEVELOPER_ERROR) {
      // Wrong SHA-1, package name or client ID in Google Cloud.
      return 'Google sign-in is not set up for this build of the app.';
    }
  }
  return 'Could not sign in with Google. Check your connection and try again.';
}
