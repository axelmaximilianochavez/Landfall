import { renameSelf, setSelfPhoto } from '@/db/queries/account';

import type { AuthUser } from './auth';
import { loadProfile, storeProfile } from './profile';

/** After Google sign-in: fills the profile from Google. A name you already typed is kept. */
export async function applyGoogleProfile(user: AuthUser) {
  const profile = await loadProfile();
  const name = profile.name || user.name;
  await storeProfile({ ...profile, name, email: user.email, photo: user.photo });
  if (name && name !== profile.name) renameSelf(name);
  setSelfPhoto(user.photo);
}
