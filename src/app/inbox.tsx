import { useEffect, type ComponentProps } from 'react';

import { Text } from '@/components/atoms/text';
import { EmptyState } from '@/components/molecules/empty-state';
import { Row, Rows } from '@/components/molecules/rows';
import { Section } from '@/components/molecules/section';
import { Page } from '@/components/templates/page';
import { loadInbox, seeInbox, useInbox } from '@/db/sync/inbox';
import type { Notice } from '@/db/sync/sync-types';
import { formatRelativeTime } from '@/lib/date';
import { logError } from '@/lib/error';
import { clearFriendAlerts } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { noticeDetail, noticeTarget, noticeTitle } from '@/lib/notices';
import { openTrip } from '@/lib/open-trip';

type Look = Pick<ComponentProps<typeof Row>, 'icon' | 'tint'>;

const LOOKS: Record<string, Look> = {
  expense: { icon: 'receipt-text-outline', tint: 'settled' },
  plan: { icon: 'calendar-blank-outline', tint: 'transit' },
  stops: { icon: 'map-marker-outline', tint: 'transit' },
  photo: { icon: 'image-outline', tint: 'stay' },
  album: { icon: 'image-multiple-outline', tint: 'stay' },
  person: { icon: 'account-plus-outline', tint: 'transit' },
  joined: { icon: 'account-plus-outline', tint: 'transit' },
  payment: { icon: 'cash', tint: 'settled' },
  paid: { icon: 'cash', tint: 'settled' },
  got: { icon: 'cash', tint: 'settled' },
  asks: { icon: 'cash', tint: 'place' },
};

function lookOf(what: string): Look {
  if (what.endsWith('deleted')) return { icon: 'trash-can-outline', tint: 'owed' };
  return LOOKS[what.split('_')[0]] ?? { icon: 'pencil-outline', tint: 'place' };
}

/** What friends did in your events. Opens from the bell on the Events page. */
export default function Inbox() {
  const t = useT();
  const notices = useInbox();

  useEffect(() => {
    clearFriendAlerts().catch(() => {});
    // Offline: the saved list stays.
    loadInbox().catch((error) => logError(error, 'inbox'));
    // On the way out, so "New" stays while you read.
    return () => {
      seeInbox().catch(() => {});
    };
  }, []);

  return (
    <Page title={t('Notifications')} fallback="/dashboard">
      <Notices title={t('New')} notices={notices.filter((notice) => !notice.seen)} />
      <Notices title={t('Earlier')} notices={notices.filter((notice) => notice.seen)} />
      {notices.length ? (
        <Text variant="caption" className="text-center">
          {t('Notifications stay here for 30 days.')}
        </Text>
      ) : (
        <EmptyState
          title={t('Nothing yet')}
          message={t('When friends change an event you share, you see it here.')}
        />
      )}
    </Page>
  );
}

function Notices({ title, notices }: { title: string; notices: Notice[] }) {
  const t = useT();
  if (!notices.length) return null;
  return (
    <Section title={title}>
      <Rows>
        {notices.map((notice) => {
          const target = noticeTarget(notice);
          const where = `${notice.event} · ${formatRelativeTime(t, new Date(notice.at))}`;
          return (
            <Row
              key={notice.id}
              {...lookOf(notice.what)}
              label={noticeTitle(t, notice)}
              caption={[noticeDetail(notice), where].filter(Boolean).join('\n')}
              onPress={target ? () => openTrip(target) : undefined}
            />
          );
        })}
      </Rows>
    </Section>
  );
}
