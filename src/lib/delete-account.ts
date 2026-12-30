import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'expo-image';
import { z } from 'zod';

import { deleteBackups } from '@/db/backup';
import { db } from '@/db/client';
import { eraseAccount, eraseDatabase } from '@/db/erase';
import { withoutSync } from '@/db/sync';
import { getState } from '@/db/sync/engine';

import { disconnectGoogle } from './auth';
import { ExpectedError, logError } from './error';
import { notificationsSupported } from './friend-alerts';
import { getT } from './i18n';
import { readAnswer } from './online';
import { deleteKeptPhotos } from './photo-capture';
import { photoStorage } from './photo-storage';
import { getSession, serverError, supabase } from './supabase';

/**
 * Deletes your account on the server, then everything on this phone. What
 * friends keep is in *_delete_account.sql. Throws with a text to show, and
 * the phone is untouched, when the server did not do it.
 *
 * Call restartApp() (lib/restart-app.ts) after it: the screens still hold the old data.
 */
export async function deleteAccount(): Promise<void> {
  const t = getT();
  const user = (await getSession())?.user;
  if (!user) throw new ExpectedError(t('Log out, sign in again, and then delete your account.'));

  await withoutSync(async () => {
    try {
      await eraseAccount({
        async deleteAccount() {
          const { data, error } = await supabase().rpc('delete_my_account');
          if (error) throw serverError(error);
          // A list we cannot read is not a deleted account: it throws, and the phone stays as it is.
          return readAnswer(z.array(z.string()), data);
        },
        removeFiles: photoStorage.remove,
      });
    } catch (error) {
      logError(error, 'delete account');
      throw new Error(t('Could not delete your account. Check your connection and try again.'));
    }
    await erasePhone(user.id);
  });
  if (user.email) disconnectGoogle(user.email).catch(() => {});
}

/** The account is gone, so one step that fails must not stop the others. */
async function erasePhone(userId: string) {
  // Events from another account on this phone are not yours to delete.
  const owner = getState(db, 'account_id');
  const steps: (() => unknown)[] = [
    () => supabase().auth.signOut({ scope: 'local' }),
    // The profile and settings. The step above took the sign-in.
    () => AsyncStorage.clear(),
    async () => notificationsSupported && (await import('./notify')).clearNotifications(),
    () => Image.clearDiskCache(),
  ];
  if (!owner || owner === userId) steps.unshift(() => eraseDatabase(db), deleteBackups, deleteKeptPhotos);
  for (const step of steps) {
    try {
      await step();
    } catch {
      // The next one.
    }
  }
}
