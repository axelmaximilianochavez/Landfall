import { router } from 'expo-router';

import { Icon } from '@/components/atoms/icon';
import { IconButton } from '@/components/atoms/icon-button';
import { NewCount } from '@/components/atoms/new-mark';
import { useInbox } from '@/db/sync/inbox';
import { useT } from '@/lib/i18n';

/** The bell on the Events page, with how many lines are new. */
export function InboxButton() {
  const t = useT();
  const count = useInbox().filter((notice) => !notice.seen).length;
  return (
    <IconButton
      label={t('Notifications')}
      onPress={() => router.push('/inbox')}
      hitSlop={6}
      className="bg-card h-10 w-10"
    >
      <Icon name="bell-outline" size="2xl" />
      <NewCount count={count} className="absolute -right-1.25 -top-1.25" />
    </IconButton>
  );
}
