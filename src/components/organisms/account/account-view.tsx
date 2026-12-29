import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { queryClient } from '@/api/query-client';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { Section } from '@/components/molecules/section';
import { DeleteAccountSheet } from '@/components/organisms/account/delete-account-sheet';
import { MoneyCard } from '@/components/organisms/account/money-card';
import { ProfileCard } from '@/components/organisms/account/profile-card';
import { HomeTabPage } from '@/components/templates/home-tab';
import { useAccountSummary } from '@/db/queries/account';
import { describeSync, requestSync, useSyncStatus } from '@/db/sync';
import { signOut } from '@/lib/auth';
import { toISODate } from '@/lib/date';
import { useT } from '@/lib/i18n';
import { useProfile } from '@/lib/profile';

/** The Account tab on the home screen: who you are, and where you stand across every event. */
export function AccountView() {
  const t = useT();
  const { profile, saveProfile } = useProfile();
  const { summary } = useAccountSummary(toISODate(new Date()));
  const [deleting, setDeleting] = useState(false);
  const [leaving, setLeaving] = useState(false);

  return (
    <HomeTabPage title={t('Account')}>
      {/* The fields start from the stored profile, so it must be in. It is
          read when the app starts (app/_layout.tsx). */}
      {profile ? <ProfileCard profile={profile} onSave={saveProfile} /> : null}

      <View className="flex-row gap-3">
        <StatTile label={t('EVENTS')} value={summary?.tripCount} />
        <StatTile label={t('UPCOMING')} value={summary?.upcomingCount} />
      </View>

      <Section title={t('Your money')}>
        {summary?.money.map((totals) => <MoneyCard key={totals.currency} totals={totals} />)}
        {summary && !summary.money.length ? (
          <View className="bg-paper rounded-xl p-4">
            <Text variant="muted">
              {t('No expenses yet. Once you log some, what you paid and what you owe shows up here.')}
            </Text>
          </View>
        ) : null}
      </Section>

      <SyncCard />

      <Button
        variant="outline"
        size="block"
        disabled={leaving}
        onPress={async () => {
          setLeaving(true);
          await signOut();
          // What was searched is not for the next person on this phone.
          queryClient.clear();
          router.replace('/');
        }}
      >
        <Text>{leaving ? t('Logging out…') : t('Log out')}</Text>
      </Button>
      <Button variant="ghost" size="block" className="-mt-3" onPress={() => setDeleting(true)}>
        <Text className="text-owed-strong">{t('Delete account')}</Text>
      </Button>
      <DeleteAccountSheet visible={deleting} onClose={() => setDeleting(false)} />
    </HomeTabPage>
  );
}

/** Whether your events are shared with the server, with a button to sync now. */
function SyncCard() {
  const t = useT();
  const status = useSyncStatus();
  return (
    <Section title={t('Sync')}>
      <View className="bg-paper flex-row items-center gap-3 rounded-xl p-4">
        <Text variant="muted" className="flex-1">
          {describeSync(t, status)}
        </Text>
        {status.state !== 'signed-out' ? (
          <Button variant="outline" size="sm" disabled={status.state === 'syncing'} onPress={() => requestSync()}>
            <Text>{t('Sync now')}</Text>
          </Button>
        ) : null}
      </View>
    </Section>
  );
}

/** `value` is empty for a moment, the first time it is counted. */
function StatTile({ label, value = '–' }: { label: string; value?: number | string }) {
  return (
    <View className="bg-card flex-1 gap-1.5 rounded-xl p-4">
      <Text variant="eyebrow">{label}</Text>
      <Text variant="metric">{value}</Text>
    </View>
  );
}
