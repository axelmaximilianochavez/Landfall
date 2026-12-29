import { Pressable } from 'react-native';

import { Text } from '@/components/atoms/text';

/** What is chosen now, like "Paid by · You". Tap it to change it. */
export function ValueButton({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${value}`}
      className="bg-well flex-row items-center justify-between gap-3 rounded-md px-4 py-3.5 active:opacity-80"
    >
      <Text variant="body">{label}</Text>
      <Text variant="body" className="text-muted-foreground shrink" numberOfLines={1}>
        {value}
      </Text>
    </Pressable>
  );
}
