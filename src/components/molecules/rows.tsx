import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { IconName } from '@/components/atoms/icon';
import { IconCircle, type Tint } from '@/components/atoms/icon-circle';
import { Text } from '@/components/atoms/text';
import { cn } from '@/lib/utils';

/** Rows as separate cards: round outside, almost square where they meet. */
export function Rows({ children }: { children: ReactNode }) {
  return <View className="gap-0.75 overflow-hidden rounded-3xl">{children}</View>;
}

/** An icon, a label and a value. With `onPress` it opens something. */
export function Row({
  icon,
  tint,
  label,
  caption,
  value,
  right,
  onPress,
}: {
  icon: IconName;
  tint: Tint;
  label: string;
  caption?: string;
  value?: string;
  /** In place of the value: a switch, for example. */
  right?: ReactNode;
  onPress?: () => void;
}) {
  const Box = onPress ? Pressable : View;
  return (
    <Box
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      className={cn(
        'bg-card min-h-17 flex-row items-center gap-3.5 rounded-xs px-4 py-3',
        onPress && 'active:opacity-70'
      )}
    >
      <IconCircle icon={icon} tint={tint} />
      <View className="flex-1 gap-0.5">
        <Text variant="body" className="font-body-medium">
          {label}
        </Text>
        {caption ? <Text variant="caption">{caption}</Text> : null}
      </View>
      {right ?? (
        <Text variant="body" className="text-muted-foreground">
          {value}
          {onPress ? '  ›' : ''}
        </Text>
      )}
    </Box>
  );
}
