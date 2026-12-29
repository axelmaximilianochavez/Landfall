import { useEffect, useState } from 'react';

import { getInvite, resetInvite } from '@/db/sync/invites';
import { savedInvite } from '@/db/sync/saved-invites';
import { messageOf } from '@/lib/error';
import { getT } from '@/lib/i18n';

type Link = { token?: string; problem?: string };

const fetchLink = (make: (tripId: string) => Promise<string>, tripId: string): Promise<Link> =>
  make(tripId).then(
    (token) => ({ token }),
    (error) => ({ problem: messageOf(error, getT()('Could not make a link.')) })
  );

/**
 * The invite link of an event. It comes from the server (db/sync/invites.ts).
 * One saved on this phone shows at once, while the server is asked in the
 * background. With no token and no problem it is still loading.
 */
export function useInviteLink(tripId: string) {
  const [link, setLink] = useState<Link>(() => ({ token: savedInvite(tripId) ?? undefined }));

  useEffect(() => {
    let active = true;
    // The saved link may have been replaced on another phone, so ask anyway.
    // If that fails, keep showing the saved link rather than an error.
    fetchLink(getInvite, tripId).then((next) => {
      if (active) setLink((now) => (next.problem && now.token ? now : next));
    });
    return () => {
      active = false;
    };
  }, [tripId]);

  const load = (make: typeof getInvite) => {
    setLink({});
    fetchLink(make, tripId).then(setLink);
  };

  return {
    ...link,
    retry: () => load(getInvite),
    /** A new link. The old one stops working. */
    renew: () => load(resetInvite),
  };
}
