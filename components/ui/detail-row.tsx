import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/**
 * A label/value line in a details card. Renders nothing without a value.
 * With `onPress` it is a link, with a › at the end.
 */
export function DetailRow({
  label,
  value,
  last,
  onPress,
}: {
  label: string;
  value?: string | null;
  last?: boolean;
  onPress?: () => void;
}) {
  if (!value) return null;
  const Box = onPress ? Pressable : View;
  return (
    <Box
      onPress={onPress}
      accessibilityRole={onPress ? 'link' : undefined}
      className={cn(
        'flex-row items-center justify-between gap-4 px-4 py-[15px]',
        onPress && 'active:opacity-70',
        !last && 'border-border border-b'
      )}
    >
      <Text variant="body" className="text-muted-foreground">
        {label}
      </Text>
      <Text variant="body" className="font-body-medium flex-1 text-right" numberOfLines={2}>
        {value}
        {onPress ? '  ›' : ''}
      </Text>
    </Box>
  );
}
