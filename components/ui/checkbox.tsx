import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/** The square tick box. Only the look: the row around it handles the press. */
export function Checkbox({ checked, className }: { checked: boolean; className?: string }) {
  return (
    <View
      className={cn(
        'h-[26px] w-[26px] items-center justify-center rounded-[8px]',
        checked ? 'bg-primary' : 'border-input border',
        className
      )}
    >
      {checked ? (
        <Text className="text-primary-foreground text-[14px] leading-[16px]">✓</Text>
      ) : null}
    </View>
  );
}
