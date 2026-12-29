import { router } from 'expo-router';
import { FlatList, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { EmptyState } from '@/components/molecules/empty-state';
import { PartBoundary } from '@/components/molecules/part-boundary';
import { InboxButton } from '@/components/organisms/home/inbox-button';
import { TripCard, TripCardSkeleton } from '@/components/organisms/home/trip-card';
import { TripConfirm } from '@/components/organisms/trip/trip-confirm';
import { deleteTrip, type TripWithPeople } from '@/db/queries/trips';
import { useUnread } from '@/db/queries/unread';
import { isFirstSync, useSyncStatus } from '@/db/sync';
import { useAsking } from '@/hooks/use-asking';
import { useT } from '@/lib/i18n';
import { trySave } from '@/lib/save';

/** The Events tab on the home screen. */
export function TripsList({
  trips,
  loading,
  error,
}: {
  trips: TripWithPeople[];
  loading?: boolean;
  error?: Error;
}) {
  const t = useT();
  const firstSync = isFirstSync(useSyncStatus());
  const unread = useUnread();
  const deleting = useAsking<TripWithPeople>();

  return (
    <>
      <FlatList
        data={trips}
        extraData={unread}
        keyExtractor={(trip) => trip.id}
        contentContainerClassName="gap-4.5 px-5 pb-7 pt-6"
        ListHeaderComponent={
          <View className="mb-4.5 flex-row items-center justify-between gap-4">
            <Text variant="display" className="shrink">
              {t('Your events')}
            </Text>
            <View className="flex-row items-center gap-3">
              <InboxButton />
              <Button size="sm" onPress={() => router.push('/trip/new')}>
                <Text>{t('New event')}</Text>
              </Button>
            </View>
          </View>
        }
        ListEmptyComponent={
          error ? (
            <EmptyState title={t('Something went wrong')} message={error.message} />
          ) : loading || firstSync ? (
            <EventsSkeleton />
          ) : (
            <NoEvents />
          )
        }
        renderItem={({ item }) => (
          <PartBoundary name="event card">
            <TripCard
              trip={item}
              newCount={unread.filter((row) => row.tripId === item.id).length}
              onLongPress={() => deleting.ask(item)}
            />
          </PartBoundary>
        )}
      />

      <TripConfirm
        visible={deleting.open}
        people={deleting.about?.people ?? []}
        title={t('Delete {name}?', { name: deleting.about?.title ?? '' })}
        message={t('Every flight, stay, place, expense and photo in it goes too. This cannot be undone.')}
        confirmLabel={t('Delete event')}
        onCancel={deleting.close}
        onConfirm={() => {
          const { about } = deleting;
          if (about) trySave(() => deleteTrip(about.id));
          deleting.close();
        }}
      />
    </>
  );
}

/** While your events come from the server, for example on a new phone. */
function EventsSkeleton() {
  const t = useT();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={t('Getting your events…')}
      className="gap-4.5"
    >
      <TripCardSkeleton />
      <TripCardSkeleton />
      <TripCardSkeleton />
    </View>
  );
}

function NoEvents() {
  const t = useT();
  return (
    <EmptyState
      logo
      title={t('No events yet')}
      message={t('A trip, a day with friends, a dinner: plan it, split the costs and keep the photos together.')}
    >
      <Button size="sm" onPress={() => router.push('/trip/new')}>
        <Text>{t('Create your first event')}</Text>
      </Button>
      <Button variant="outline" size="sm" onPress={() => router.push('/join')}>
        <Text>{t("Join a friend's event")}</Text>
      </Button>
    </EmptyState>
  );
}
