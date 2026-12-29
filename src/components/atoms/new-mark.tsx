import { View } from 'react-native';

import { Text } from '@/components/atoms/text';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** How many new things are behind a card or a tab. Nothing at zero. */
export function NewCount({ count, small, className }: { count: number; small?: boolean; className?: string }) {
  const t = useT();
  if (!count) return null;
  return (
    <View
      className={cn(
        'bg-place-strong items-center justify-center rounded-full',
        small ? 'h-3.75 min-w-3.75 px-1' : 'h-5 min-w-5 px-1.25',
        className
      )}
      accessibilityLabel={t('{n} new', { n: count })}
    >
      <Text
        className={cn(
          'font-body-semibold text-primary-foreground',
          small ? 'text-count' : 'text-caption'
        )}
      >
        {count > 9 ? '9+' : count}
      </Text>
    </View>
  );
}

/** Marks the one thing that is new, until it is opened. */
export function NewDot({ className }: { className?: string }) {
  const t = useT();
  return (
    <View className={cn('bg-place-strong h-2.5 w-2.5 rounded-full', className)} accessibilityLabel={t('New')} />
  );
}
