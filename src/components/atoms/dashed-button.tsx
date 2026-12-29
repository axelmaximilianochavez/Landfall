import { Pressable } from 'react-native';

import { Text } from '@/components/atoms/text';

/** An empty place in a list that you can fill: "+ Add destination". */
export function DashedButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="border-input items-center rounded-2xl border border-dashed px-4 py-4 active:opacity-70"
    >
      <Text className="font-body-medium text-muted-foreground text-sm">{label}</Text>
    </Pressable>
  );
}
