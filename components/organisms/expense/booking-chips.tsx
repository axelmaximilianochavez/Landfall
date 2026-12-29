import { ScrollView, View } from 'react-native';

import { Chip } from '@/components/atoms/chip';
import { Section } from '@/components/molecules/section';
import type { TimelineItem } from '@/db/queries/trip';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { ITEM_LOOK } from '@/theme/looks';

/** The bookings an expense can be for, in one row that slides. */
export function BookingChips({
  items,
  selectedId,
  onPress,
}: {
  items: TimelineItem[];
  selectedId: string | null;
  onPress: (item: TimelineItem) => void;
}) {
  const t = useT();
  if (!items.length) return null;
  return (
    <Section
      title={t('Link to a booking · optional')}
      caption={t('Attaches the cost to something on the timeline. Bookings already paid for are not listed.')}
    >
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerClassName="gap-2 pr-5">
        {items.map((item) => (
          <Chip
            key={item.id}
            label={item.title}
            left={<View className={cn('h-1.75 w-1.75 rounded-full', ITEM_LOOK[item.kind].dot)} />}
            selected={item.id === selectedId}
            onPress={() => onPress(item)}
            className="max-w-chip-max"
          />
        ))}
      </ScrollView>
    </Section>
  );
}
