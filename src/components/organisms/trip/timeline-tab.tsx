import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Icon } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { EmptyState } from '@/components/molecules/empty-state';
import { PartBoundary } from '@/components/molecules/part-boundary';
import { TimelineItemCard } from '@/components/organisms/item/timeline-item-card';
import type { FullTrip } from '@/db/queries/trip';
import { useT } from '@/lib/i18n';
import { groupTimeline } from '@/lib/timeline';

/** The Timeline tab: the plan in date order, under each destination. */
export function TimelineTab({ trip, newIds }: { trip: FullTrip; newIds: Set<string> }) {
  const t = useT();
  const locked = !!trip.lockedAt;
  const groups = groupTimeline(t, trip.items, trip.segments);
  const page = `/trip/${trip.id}` as const;

  return (
    <>
      {locked ? <LockedPill onPress={() => router.push(`${page}/details`)} /> : null}
      {groups.length ? (
        groups.map((group) => (
          <View key={group.key} className="gap-3.5">
            {group.name ? (
              <View className="border-foreground flex-row items-baseline justify-between border-b-rule pb-2">
                <Text variant="title">{group.name}</Text>
                <Text variant="monoSm" className="text-muted-foreground">
                  {group.meta}
                </Text>
              </View>
            ) : null}
            {group.days.length ? null : (
              <Text variant="bodySm" className="text-subtle pl-0.5">
                {t('Nothing planned in {place} yet.', { place: group.name ?? '' })}
              </Text>
            )}
            {group.days.map((day) => (
              <View key={day.key} className="gap-2">
                <Text variant="monoSm" className="pl-0.5">
                  {day.label}
                </Text>
                {day.items.map((item) => (
                  // A friend with a newer app can add something this one does not know yet.
                  <PartBoundary key={item.id} name="timeline item">
                    <TimelineItemCard
                      item={item}
                      isNew={newIds.has(item.id)}
                      onPress={() => router.push(`${page}/item/${item.id}`)}
                      onLongPress={locked ? undefined : () => router.push(`${page}/edit/${item.id}`)}
                    />
                  </PartBoundary>
                ))}
              </View>
            ))}
          </View>
        ))
      ) : locked ? (
        <EmptyState title={t('Nothing booked yet')} />
      ) : (
        <EmptyState
          title={t('Nothing booked yet')}
          message={t('Add a flight, a stay or a place and it lands on the timeline in date order.')}
        >
          <Button size="sm" onPress={() => router.push(`${page}/add`)}>
            <Text>{t('Add first item')}</Text>
          </Button>
        </EmptyState>
      )}
    </>
  );
}

function LockedPill({ onPress }: { onPress: () => void }) {
  const t = useT();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="bg-stay-muted flex-row items-center gap-1.75 self-center rounded-full px-3.5 py-1.75 active:opacity-70"
    >
      <Icon name="lock" size="sm" color="stay" />
      <Text variant="caption" className="text-foreground">
        {t('The plan is locked')}
      </Text>
    </Pressable>
  );
}
