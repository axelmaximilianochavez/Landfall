import type { ComponentProps } from 'react';
import { useEffect } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/ui/back-button';
import { Row, Rows, Section } from '@/components/ui/rows';
import { Text } from '@/components/ui/text';
import { loadInbox, seeInbox, useInbox } from '@/db/sync/inbox';
import { formatRelativeTime } from '@/lib/date';
import { clearFriendAlerts } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { noticeDetail, noticeTarget, noticeTitle, type Notice } from '@/lib/notices';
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
  const fresh = notices.filter((notice) => !notice.seen);
  const earlier = notices.filter((notice) => notice.seen);

  useEffect(() => {
    clearFriendAlerts().catch(() => {});
    // Offline: the saved list stays.
    loadInbox().catch(() => {});
    // On the way out, so "New" stays while you read.
    return () => {
      seeInbox().catch(() => {});
    };
  }, []);

  return (
    <SafeAreaView edges={['top']} className="bg-background flex-1">
      <View className="flex-row items-center gap-3 px-5 pb-3 pt-2">
        <BackButton fallback="/dashboard" />
        <Text variant="h3">{t('Notifications')}</Text>
      </View>
      <ScrollView contentContainerClassName="gap-[22px] px-5 pb-10 pt-1">
        {fresh.length ? (
          <Section title={t('New')}>
            <Notices notices={fresh} />
          </Section>
        ) : null}
        {earlier.length ? (
          <Section title={t('Earlier')}>
            <Notices notices={earlier} />
          </Section>
        ) : null}
        {notices.length ? (
          <Text variant="caption" className="text-center">
            {t('Notifications stay here for 30 days.')}
          </Text>
        ) : (
          <View className="bg-card items-center gap-2 rounded-3xl px-6 py-[34px]">
            <Text variant="title">{t('Nothing yet')}</Text>
            <Text variant="bodySm" className="text-muted-foreground max-w-[240px] text-center">
              {t('When friends change an event you share, you see it here.')}
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function Notices({ notices }: { notices: Notice[] }) {
  const t = useT();
  return (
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
  );
}
