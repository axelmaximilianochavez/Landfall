import { View } from 'react-native';

import { Text } from '@/components/ui/text';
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
        small ? 'h-[15px] min-w-[15px] px-[4px]' : 'h-[20px] min-w-[20px] px-[5px]',
        className
      )}
      accessibilityLabel={t('{n} new', { n: count })}
    >
      <Text
        className={cn(
          'font-body-semibold text-primary-foreground',
          small ? 'text-[9.5px] leading-[13px]' : 'text-[11.5px] leading-[15px]'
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
    <View className={cn('bg-place-strong h-[10px] w-[10px] rounded-full', className)} accessibilityLabel={t('New')} />
  );
}
