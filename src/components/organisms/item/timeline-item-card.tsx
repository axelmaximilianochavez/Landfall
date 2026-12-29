import { Pressable, View } from 'react-native';

import { NewDot } from '@/components/atoms/new-mark';
import { Text } from '@/components/atoms/text';
import type { TimelineItem } from '@/db/queries/trip';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { formatItemTime } from '@/lib/timeline';
import { cn } from '@/lib/utils';
import { ITEM_LOOK } from '@/theme/looks';

/** One line of the timeline: when, a dot in its colour, and what it is. */
export function TimelineItemCard({
  item,
  isNew,
  onPress,
  onLongPress,
}: {
  item: TimelineItem;
  /** A friend added or changed it, and you have not opened it yet. */
  isNew?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
}) {
  const t = useT();
  const look = ITEM_LOOK[item.kind];
  const details = item.details;
  const tag =
    details?.kind === 'flight'
      ? [details.airline, details.flightNumber].filter(Boolean).join(' ')
      : details?.kind === 'transport'
        ? (details.operator ?? '')
        : '';

  const subtitle =
    item.fromPlace && item.toPlace
      ? `${item.fromPlace.name} → ${item.toPlace.name}`
      : (item.fromPlace?.address ?? item.fromPlace?.name ?? item.notes ?? '');

  return (
    <View className="flex-row items-stretch gap-3">
      <View className="w-11 pt-3.75">
        <Text variant="mono" className="text-muted-foreground text-right">
          {formatItemTime(item)}
        </Text>
      </View>

      {/* The rail, with one dot per item in the item's own colour. */}
      <View className="bg-border w-0.5 rounded-full">
        <View className={cn('absolute -left-1 top-4.5 h-2.5 w-2.5 rounded-full', look.dot)} />
      </View>

      <Pressable
        onPress={onPress}
        onLongPress={
          onLongPress
            ? () => {
                // A tick of feedback, so the press registers before the screen moves.
                haptics.press();
                onLongPress();
              }
            : undefined
        }
        // 500ms is the platform standard for a long press; a full second reads
        // as the app having missed the gesture.
        delayLongPress={500}
        accessibilityRole={onPress || onLongPress ? 'button' : undefined}
        accessibilityHint={onLongPress ? t('Long press to edit') : undefined}
        className={cn(
          'flex-1 gap-1.25 rounded-lg p-3.5',
          look.card,
          (onPress || onLongPress) && 'active:opacity-80'
        )}
      >
        <View className="flex-row items-center gap-2">
          <Text variant="eyebrow" className={look.text}>
            {t(look.timelineLabel)}
          </Text>
          {tag ? <Text variant="eyebrow">{tag.toUpperCase()}</Text> : null}
          {isNew ? <NewDot className="ml-auto" /> : null}
        </View>
        <Text variant="subtitle">{item.title}</Text>
        {subtitle ? (
          <Text variant="small" className="text-muted-foreground">
            {subtitle}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}
