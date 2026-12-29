import { useEffect } from 'react';

import { useTrips } from '@/db/queries/trips';
import { requestSync, useSyncStatus } from '@/db/sync';
import { useNotifyListener } from '@/hooks/use-notify-listener';
import { logError } from '@/lib/error';
import { notificationsSupported, setFriendAlerts } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { loadProfile } from '@/lib/profile';
import { friendsOn } from '@/lib/trip-friends';

const syncOnAlert: Parameters<typeof useNotifyListener>[0] = (notify) => notify.listenForFriendAlerts(() => requestSync());

/**
 * Keeps this phone signed up for "Ana updated Lisbon", and syncs when one
 * arrives. Renders nothing; mounted once next to <Reminders />.
 *
 * Android asks for permission only once an event is shared with someone.
 */
export function FriendAlerts() {
  // Someone else with an account, on any event.
  const hasFriends = useTrips().data.some((trip) => friendsOn(trip.people).length > 0);
  const { language } = useT();
  const synced = useSyncStatus().lastSyncedAt !== undefined;

  useEffect(() => {
    if (!notificationsSupported || !synced) return;
    loadProfile()
      .then(({ friendAlerts }) => {
        if (hasFriends || !friendAlerts) return setFriendAlerts(friendAlerts);
      })
      // Offline, or a build without Firebase: tried again at the next start.
      .catch((error) => logError(error, 'friend alerts'));
    // The server writes the messages in this language.
  }, [hasFriends, synced, language]);

  useNotifyListener(syncOnAlert);

  return null;
}
