import { reloadAppAsync } from 'expo';

import { sqliteDb } from '@/db/client';

/** Starts the app again. `reason` is for the log. */
export async function restartApp(reason: string): Promise<void> {
  try {
    // expo-sqlite leaves it open on a restart, and then nothing can be saved.
    sqliteDb.closeSync();
  } catch {
    // Closed already: the button was tapped twice.
  }
  await reloadAppAsync(reason);
}
