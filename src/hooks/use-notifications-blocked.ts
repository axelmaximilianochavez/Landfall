import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { notificationsSupported } from '@/lib/friend-alerts';

/** Whether the phone blocks our notifications. Asks again when you come back from its settings. */
export function useNotificationsBlocked() {
  const [blocked, setBlocked] = useState(false);

  useEffect(() => {
    if (!notificationsSupported) return;
    const check = () =>
      import('@/lib/notify')
        .then((notify) => notify.notificationsBlocked())
        .then(setBlocked)
        .catch(() => {});
    check();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => listener.remove();
  }, []);

  return [blocked, setBlocked] as const;
}
