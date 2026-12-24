import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ComponentProps, ReactNode } from 'react';
import { Pressable, Switch, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const TINT = {
  settled: { box: 'bg-settled-muted', icon: 'settledStrong' },
  transit: { box: 'bg-transit-muted', icon: 'transitStrong' },
  stay: { box: 'bg-stay-muted', icon: 'stay' },
  place: { box: 'bg-place-muted', icon: 'placeStrong' },
  owed: { box: 'bg-owed-muted', icon: 'owedStrong' },
} as const;
export type Tint = keyof typeof TINT;

/** An icon in a soft circle of its colour. */
export function IconCircle({ icon, tint }: { icon: IconName; tint: Tint }) {
  const colors = useColors();
  return (
    <View className={cn('h-[40px] w-[40px] items-center justify-center rounded-full', TINT[tint].box)}>
      <MaterialCommunityIcons name={icon} size={20} color={colors[TINT[tint].icon]} />
    </View>
  );
}

/** Rows as separate cards: round outside, almost square where they meet. */
export function Rows({ children }: { children: ReactNode }) {
  return <View className="gap-[3px] overflow-hidden rounded-3xl">{children}</View>;
}

/** A small title above rows. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-[9px]">
      <Text variant="label">{title}</Text>
      {children}
    </View>
  );
}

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
  right?: ReactNode;
  onPress?: () => void;
}) {
  const Box = onPress ? Pressable : View;
  return (
    <Box
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      className={cn(
        'bg-card min-h-[68px] flex-row items-center gap-[14px] rounded-[6px] px-4 py-3',
        onPress && 'active:opacity-70'
      )}
    >
      <IconCircle icon={icon} tint={tint} />
      <View className="flex-1 gap-[2px]">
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

export function Toggle({
  on,
  disabled,
  label,
  onChange,
}: {
  on: boolean;
  disabled?: boolean;
  /** For screen readers, when the row does not say it. */
  label?: string;
  onChange: (on: boolean) => void;
}) {
  const colors = useColors();
  return (
    <Switch
      value={on}
      disabled={disabled}
      accessibilityLabel={label}
      onValueChange={onChange}
      trackColor={{ true: colors.transit, false: colors.input }}
      thumbColor="#FFFFFF"
      style={disabled ? { opacity: 0.45 } : undefined}
    />
  );
}
