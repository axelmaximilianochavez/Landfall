import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { Text } from '@/components/atoms/text';

/** Words you can press: Cancel, Undo, Skip. `variant` and `className` are about the text. */
export function TextButton({
  variant = 'body',
  className,
  children,
  ...props
}: Pick<ComponentProps<typeof Text>, 'variant' | 'className'> &
  Omit<ComponentProps<typeof Pressable>, 'className' | 'children'> & { children: string }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} {...props} className="active:opacity-60">
      <Text variant={variant} className={className}>
        {children}
      </Text>
    </Pressable>
  );
}
