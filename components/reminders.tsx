import { router } from 'expo-router';
import { useEffect } from 'react';

import { useReminderSources } from '@/db/queries/reminders';
import { notificationsSupported } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { planReminders } from '@/lib/reminders';

/**
 * Keeps trip reminders scheduled, and opens the item, trip or Settle up when
 * a notification is tapped.
 * Renders nothing; mounted once the database is ready (app/_layout.tsx).
 *
 * Flights and trains: 3 hours before. Stays and places: 1 hour before.
 * Only items with a clock time get one — see lib/reminders.ts.
 */
export function Reminders() {
  const t = useT();
  const sources = useReminderSources();

  useEffect(() => {
    if (!notificationsSupported || !sources) return;
    // Typing through a form fires several writes; reconcile once they settle.
    const timer = setTimeout(() => {
      import('@/lib/notify').then((notify) => notify.syncReminders(planReminders(t, sources))).catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, [t, sources]);

  useEffect(() => {
    if (!notificationsSupported) return;
    let unsubscribe: (() => void) | undefined;
    let active = true;
    import('@/lib/notify')
      .then((notify) => {
        if (!active) return;
        unsubscribe = notify.listenForTaps(({ tripId, itemId, settle }) => {
          if (itemId) {
            router.push({ pathname: '/trip/[id]/item/[itemId]', params: { id: tripId, itemId } });
            return;
          }
          router.push({ pathname: '/trip/[id]', params: { id: tripId } });
          // On top of the trip, so Done goes back to it.
          if (settle) router.push({ pathname: '/trip/[id]/settle', params: { id: tripId } });
        });
      })
      .catch(() => {});
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return null;
}
