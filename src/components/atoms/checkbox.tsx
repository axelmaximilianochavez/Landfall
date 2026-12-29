import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { cn } from '@/lib/utils';

/** The square tick box. Only the look: the row around it handles the press. */
export function Checkbox({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <View
      className={cn(
        'h-6.5 w-6.5 items-center justify-center rounded-sm',
        checked ? 'bg-primary' : 'border-input border',
        className
      )}
    >
      {checked ? (
        <Text className="text-primary-foreground text-sm leading-4">✓</Text>
      ) : null}
    </View>
  );
}
