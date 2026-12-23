import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { NewDot } from '@/components/ui/new-mark';
import { Text } from '@/components/ui/text';
import type { TimelineItem } from '@/db/queries/trip';
import type { ItemKind } from '@/db/schema';
import { useT, type Label } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { formatItemTime } from '@/lib/timeline';

/**
 * Colour carries meaning (design canvas 1a): blue is something you catch,
 * amber is somewhere you sleep, orange is somewhere you chose to go.
 * One accent per row, never two.
 */
const KIND: Record<ItemKind, { label: Label; dot: string; text: string; card: string }> = {
  flight: { label: 'FLIGHT', dot: 'bg-transit', text: 'text-transit', card: 'bg-card' },
  transport: { label: 'TRANSPORT', dot: 'bg-transit', text: 'text-transit', card: 'bg-card' },
  lodging: { label: 'CHECK IN', dot: 'bg-stay', text: 'text-stay', card: 'bg-card' },
  activity: { label: 'PLACE', dot: 'bg-place', text: 'text-place', card: 'bg-paper' },
};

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
  const kind = KIND[item.kind];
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
      <View className="w-11 pt-[15px]">
        <Text variant="mono" className="text-muted-foreground text-right text-[12px]">
          {formatItemTime(item)}
        </Text>
      </View>

      {/* The rail, with one dot per item in the item's own colour. */}
      <View className="bg-border w-[2px] rounded-full">
        <View className={cn('absolute -left-1 top-[17px] h-[10px] w-[10px] rounded-full', kind.dot)} />
      </View>

      <Pressable
        onPress={onPress}
        onLongPress={
          onLongPress
            ? () => {
                // A tick of feedback, so the press registers before the screen moves.
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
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
          'flex-1 gap-[5px] rounded-lg p-[14px]',
          kind.card,
          (onPress || onLongPress) && 'active:opacity-80'
        )}
      >
        <View className="flex-row items-center gap-2">
          <Text variant="monoSm" className={kind.text}>
            {t(kind.label)}
          </Text>
          {tag ? <Text variant="monoSm">{tag.toUpperCase()}</Text> : null}
          {isNew ? <NewDot className="ml-auto" /> : null}
        </View>
        <Text variant="subtitle">{item.title}</Text>
        {subtitle ? (
          <Text variant="bodySm" className="text-muted-foreground text-[12.5px]">
            {subtitle}
          </Text>
        ) : null}
      </Pressable>
    </View>
  );
}
