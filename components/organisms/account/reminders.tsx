import { useEffect } from 'react';

import { useReminderSources } from '@/db/queries/reminders';
import { useNotifyListener } from '@/hooks/use-notify-listener';
import { notificationsSupported } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { openTrip } from '@/lib/open-trip';
import { planReminders } from '@/lib/reminders';

const openOnTap: Parameters<typeof useNotifyListener>[0] = (notify) => notify.listenForTaps(openTrip);

/**
 * Keeps the event reminders scheduled, and opens the right page when a
 * notification is tapped.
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

  useNotifyListener(openOnTap);

  return null;
}
