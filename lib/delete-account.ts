import AsyncStorage from '@react-native-async-storage/async-storage';
import { reloadAppAsync } from 'expo';
import { Image } from 'expo-image';

import { deleteBackups } from '@/db/backup';
import { db, sqliteDb } from '@/db/client';
import { eraseAccount, eraseDatabase } from '@/db/erase';
import { withoutSync } from '@/db/sync';
import { getState } from '@/db/sync/engine';

import { disconnectGoogle } from './auth';
import { notificationsSupported } from './friend-alerts';
import { getT } from './i18n';
import { deleteKeptPhotos } from './photo-capture';
import { photoStorage } from './photo-storage';
import { supabase } from './supabase';

/**
 * Deletes your account on the server, then everything on this phone. What
 * friends keep is in *_delete_account.sql. Throws with a text to show, and
 * the phone is untouched, when the server did not do it.
 *
 * Call restartApp() after it: the screens still hold the old data.
 */
export async function deleteAccount(): Promise<void> {
  const t = getT();
  const { data } = await supabase().auth.getSession();
  const user = data.session?.user;
  if (!user) throw new Error(t('Log out, sign in again, and then delete your account.'));

  await withoutSync(async () => {
    try {
      await eraseAccount({
        async deleteAccount() {
          const { data: files, error } = await supabase().rpc('delete_my_account');
          if (error) throw error;
          return files;
        },
        removeFiles: photoStorage.remove,
      });
    } catch {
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
    // The session, profile and settings.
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

/** Starts the app again, like the first time. */
export async function restartApp(): Promise<void> {
  try {
    // expo-sqlite leaves it open on a restart, and then nothing can be saved.
    sqliteDb.closeSync();
  } catch {
    // Closed already: Done was tapped twice.
  }
  await reloadAppAsync('Account deleted');
}
