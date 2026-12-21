import type { AuthUser } from './auth';

/**
 * Web is a UI preview only (see the README), and Google sign-in here is
 * native. So the button just lets you in, as before, with a blank user.
 */
export type { AuthUser } from './auth';

const PREVIEW_USER: AuthUser = {
  id: 'web-preview',
  googleId: 'web-preview',
  email: '',
  name: '',
  photo: null,
};

export async function signInWithGoogle(): Promise<AuthUser | null> {
  return PREVIEW_USER;
}

export async function signOut(): Promise<void> {}

/** Always signed out on load, so the login screen still shows. */
export function useAuthUser(): AuthUser | null | undefined {
  return null;
}
