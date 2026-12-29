import { useEffect } from 'react';

import { notificationsSupported } from '@/lib/friend-alerts';

type Notify = typeof import('@/lib/notify');

/**
 * Listens to the phone's notifications while the app is open. `listen` starts
 * it and returns how to stop. Write it outside the component, so it is always
 * the same one.
 */
export function useNotifyListener(listen: (notify: Notify) => () => void) {
  useEffect(() => {
    if (!notificationsSupported) return;
    let stop: (() => void) | undefined;
    let active = true;
    import('@/lib/notify')
      .then((notify) => {
        if (active) stop = listen(notify);
      })
      .catch(() => {});
    return () => {
      active = false;
      stop?.();
    };
  }, [listen]);
}
