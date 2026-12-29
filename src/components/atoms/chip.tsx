import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { Pressable, View, type AccessibilityRole } from 'react-native';

import { Text } from '@/components/atoms/text';
import { cn } from '@/lib/utils';

const chipVariants = cva('flex-row items-center gap-2 rounded-full', {
  variants: {
    size: {
      default: 'px-3.75 py-2.25',
      lg: 'px-4.5 py-2.5',
      /** With a picture on the left. */
      picture: 'py-1.5 pl-1.5 pr-3.5',
    },
    look: { well: 'bg-well', card: 'bg-card', outline: 'border-input border' },
    selected: { true: 'bg-primary', false: '' },
  },
  compoundVariants: [{ look: 'outline', selected: true, className: 'border-primary' }],
  defaultVariants: { size: 'default', look: 'well', selected: false },
});

/** A round label. With `onPress` you can tap it. With `selected` it is a choice, dark when it is on. */
export function Chip({
  label,
  left,
  onPress,
  role = 'button',
  accessibilityLabel,
  className,
  ...look
}: VariantProps<typeof chipVariants> & {
  label: string;
  /** Before the label: a dot, an icon, a face. */
  left?: ReactNode;
  onPress?: () => void;
  role?: AccessibilityRole;
  accessibilityLabel?: string;
  className?: string;
}) {
  const on = !!look.selected;
  const choice = look.selected != null;
  const Box = onPress ? Pressable : View;
  return (
    <Box
      {...(onPress && {
        onPress,
        accessibilityRole: role,
        accessibilityLabel,
        accessibilityState: !choice ? undefined : role === 'checkbox' ? { checked: on } : { selected: on },
      })}
      className={cn(chipVariants(look), onPress && 'active:opacity-80', className)}
    >
      {left}
      <Text
        numberOfLines={1}
        className={cn(
          'font-body-medium shrink',
          look.size === 'lg' ? 'text-sm' : 'text-chip',
          on ? 'text-primary-foreground' : choice ? 'text-muted-foreground' : 'text-foreground'
        )}
      >
        {label}
      </Text>
    </Box>
  );
}
