import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentProps, ReactNode, RefAttributes } from 'react';
import { Platform, Pressable } from 'react-native';

import { Icon, type IconName } from '@/components/atoms/icon';
import { TextClassContext } from '@/components/atoms/text';
import { cn } from '@/lib/utils';
import type { ColorName } from '@/theme';

/** What a button looks like when the pointer is on it. Only the web preview has one. */
const hover = (className: string) => Platform.select({ web: className });

/**
 * Buttons from the Landfall design canvas (artboard 1b, "Buttons").
 *
 * default     — ink CTA                     ("Add to event")
 * outline     — card on a hairline          ("Open in Maps")
 * pill        — grey fill, fully round      ("Edit")
 * transit     — soft blue, fully round      ("Ask")
 * settle      — the one orange CTA, money only ("Settle up")
 * destructive — soft red, for removals. Same tokens as the "You owe" badge.
 * onInk       — bone fill, for use on ink surfaces
 * glass       — the second button on ink
 * ghost       — no fill
 */
const buttonVariants = cva(
  cn(
    'group shrink-0 flex-row items-center justify-center gap-2',
    Platform.select({ web: 'outline-none transition-all disabled:pointer-events-none' })
  ),
  {
    variants: {
      variant: {
        default: cn('bg-primary rounded-md', hover('hover:opacity-90')),
        outline: cn('border-input bg-card rounded-md border', hover('hover:bg-well')),
        pill: cn('bg-well rounded-full', hover('hover:opacity-80')),
        transit: cn('bg-transit-muted rounded-full', hover('hover:opacity-80')),
        settle: cn('bg-place rounded-md', hover('hover:opacity-90')),
        destructive: cn('bg-owed-muted rounded-md', hover('hover:opacity-90')),
        onInk: cn('bg-ink-foreground rounded-md', hover('hover:opacity-90')),
        glass: cn('rounded-md bg-white/12', hover('hover:opacity-80')),
        ghost: cn('rounded-md', hover('hover:bg-well')),
      },
      size: {
        default: 'px-7.5 py-3.75',
        /** Full width, for the main button of a screen. */
        block: 'w-full py-4',
        md: 'px-4.5 py-2.75',
        sm: 'px-4.5 py-2.75',
        chip: 'gap-1.5 px-3.5 py-2',
        /** Round, in the header of an item. */
        round: 'rounded-full px-4 py-2.75',
        /** The smallest one, in a row of a list. */
        xs: 'gap-1 px-3 py-1.25',
        /** Two of them share a line. */
        half: 'flex-1 py-3.5',
        /** The round "+" that floats over a page. */
        fab: 'h-13 w-13 rounded-full',
      },
    },
    defaultVariants: { variant: 'default', size: 'default' },
  }
);

const buttonTextVariants = cva('font-body-semibold', {
  variants: {
    variant: {
      default: 'text-primary-foreground',
      outline: 'text-foreground',
      pill: 'font-body-medium text-foreground',
      transit: 'font-body-medium text-transit-strong',
      settle: 'text-white',
      destructive: 'text-owed-strong',
      onInk: 'text-ink',
      glass: 'text-ink-foreground',
      ghost: 'text-foreground',
    },
    size: {
      default: 'text-base',
      block: 'text-lg',
      md: 'text-base',
      sm: 'text-sm',
      chip: 'font-body-medium text-chip-sm',
      round: 'text-chip-sm',
      xs: 'text-caption',
      half: 'text-sm',
      fab: 'font-body text-plus',
    },
  },
  defaultVariants: { variant: 'default', size: 'default' },
});

type Variant = NonNullable<VariantProps<typeof buttonVariants>['variant']>;

const ICON_COLOR = {
  default: 'primaryForeground',
  outline: 'foreground',
  pill: 'foreground',
  transit: 'transitStrong',
  settle: 'white',
  destructive: 'owedStrong',
  onInk: 'ink',
  glass: 'inkForeground',
  ghost: 'foreground',
} as const satisfies Record<Variant, ColorName>;

const ICON_SIZE = { block: 'xl', xs: 'xs', chip: 'md' } as const;

type ButtonProps = Omit<ComponentProps<typeof Pressable>, 'children'> &
  RefAttributes<typeof Pressable> &
  VariantProps<typeof buttonVariants> & {
    /** Before the words, in the colour of the words. */
    icon?: IconName;
    children?: ReactNode;
  };

/** Put the words in a <Text>: it takes the colour and size of the button. */
export function Button({ className, variant, size, icon, children, ...props }: ButtonProps) {
  const { disabled } = props;
  return (
    <TextClassContext.Provider value={cn(buttonTextVariants({ variant, size }), disabled && 'text-subtle')}>
      <Pressable
        role="button"
        className={cn(
          buttonVariants({ variant, size }),
          // Disabled state from the design sheet: well fill, day-400 label.
          disabled ? 'bg-well' : 'active:opacity-90',
          className
        )}
        {...props}
      >
        {icon ? (
          <Icon
            name={icon}
            size={ICON_SIZE[size as keyof typeof ICON_SIZE] ?? 'lg'}
            color={disabled ? 'subtle' : ICON_COLOR[variant ?? 'default']}
          />
        ) : null}
        {children}
      </Pressable>
    </TextClassContext.Provider>
  );
}
