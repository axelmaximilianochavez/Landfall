import { useEffect } from 'react';

import { useTrips } from '@/db/queries/trips';
import { requestSync, useSyncStatus } from '@/db/sync';
import { notificationsSupported, setFriendAlerts } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { loadProfile } from '@/lib/profile';

/**
 * Keeps this phone signed up for "Ana updated Lisbon", and syncs when one
 * arrives. Renders nothing; mounted once next to <Reminders />.
 *
 * Android asks for permission only once a trip is shared with someone.
 */
export function FriendAlerts() {
  // Someone else with an account, on any trip.
  const hasFriends = useTrips().data.some((trip) =>
    trip.people.some((person) => person.userId && !person.isSelf && !person.deletedAt)
  );
  const { language } = useT();
  const synced = useSyncStatus().lastSyncedAt !== undefined;

  useEffect(() => {
    if (!notificationsSupported || !synced) return;
    loadProfile()
      .then(({ friendAlerts }) => {
        if (hasFriends || !friendAlerts) return setFriendAlerts(friendAlerts);
      })
      // Offline, or a build without Firebase: tried again at the next start.
      .catch(() => {});
  // The server writes the messages in this language.
  }, [hasFriends, synced, language]);

  useEffect(() => {
    if (!notificationsSupported) return;
    let unsubscribe: (() => void) | undefined;
    let active = true;
    import('@/lib/notify')
      .then((notify) => {
        if (active) unsubscribe = notify.listenForFriendAlerts(() => requestSync());
      })
      .catch(() => {});
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);

  return null;
}
