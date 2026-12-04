import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { useEffect } from 'react';

import { useReminderSources } from '@/db/queries/reminders';
import { planReminders } from '@/lib/reminders';

/**
 * Expo Go cannot load expo-notifications on Android at all (it throws on
 * import), so reminders only run in a real build — the APK. lib/notify.ts is
 * imported dynamically, never statically, so Expo Go never evaluates it.
 */
const supported = Constants.executionEnvironment !== ExecutionEnvironment.StoreClient;

/**
 * Keeps trip reminders scheduled, and opens the item when one is tapped.
 * Renders nothing; mounted once the database is ready (app/_layout.tsx).
 *
 * Flights and trains: 3 hours before. Stays and places: 1 hour before.
 * Only items with a clock time get one — see lib/reminders.ts.
 */
export function Reminders() {
  const sources = useReminderSources();

  useEffect(() => {
    if (!supported || !sources) return;
    // Typing through a form fires several writes; reconcile once they settle.
    const timer = setTimeout(() => {
      import('@/lib/notify').then((notify) => notify.syncReminders(planReminders(sources))).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [sources]);

  useEffect(() => {
    if (!supported) return;
    let unsubscribe: (() => void) | undefined;
    let active = true;
    import('@/lib/notify')
      .then((notify) => {
        if (!active) return;
        unsubscribe = notify.listenForTaps(({ tripId, itemId }) =>
          router.push({ pathname: '/trip/[id]/item/[itemId]', params: { id: tripId, itemId } })
        );
      })
      .catch(() => {});
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return null;
}
