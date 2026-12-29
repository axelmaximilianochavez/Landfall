import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { cn } from '@/lib/utils';

/** A round button with only an icon in it, so it needs a `label` for screen readers. */
export function IconButton({
  label,
  className,
  ...props
}: Omit<ComponentProps<typeof Pressable>, 'accessibilityLabel'> & { label: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      className={cn('bg-well h-8.5 w-8.5 items-center justify-center rounded-full active:opacity-70', className)}
      {...props}
    />
  );
}
