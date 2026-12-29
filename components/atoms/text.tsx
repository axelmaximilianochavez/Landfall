import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { createContext, useContext, type ComponentProps, type RefAttributes } from 'react';
import { Platform, Text as RNText, type Role } from 'react-native';

import { cn } from '@/lib/utils';

/**
 * Type scale from the Landfall design canvas (artboard 1a, "Type").
 *
 * Space Grotesk carries names and numbers, Inter carries prose, JetBrains Mono
 * carries codes and labels, and Caveat is reserved for handwritten field notes
 * — never UI chrome.
 */
const textVariants = cva(
  cn('text-foreground font-body text-base', Platform.select({ web: 'select-text' })),
  {
    variants: {
      variant: {
        default: '',
        /* Space Grotesk — names, headings */
        hero: 'font-display text-hero',
        display: 'font-display text-display',
        page: 'font-display text-page',
        h1: 'font-display text-h1',
        h2: 'font-display text-h2',
        dialog: 'font-display text-dialog',
        sheet: 'font-display text-sheet',
        h3: 'font-display text-h3',
        title: 'font-display text-title',
        subtitle: 'font-display text-subtitle',
        /* Space Grotesk, tabular — money and counts */
        metricXl: 'font-display-medium text-metric-xl',
        metric: 'font-display-medium text-metric',
        metricLg: 'font-display-medium text-metric-lg',
        metricMd: 'font-display-medium text-metric-md',
        metricSm: 'font-display-medium text-metric-sm',
        amount: 'font-display-medium text-amount',
        code: 'font-display-medium text-code',
        /* Inter — prose */
        body: 'text-body',
        bodySm: 'text-body-sm',
        muted: 'text-muted-foreground text-body-sm',
        small: 'text-small',
        label: 'font-body-medium text-muted-foreground text-label',
        caption: 'text-subtle text-caption',
        error: 'text-owed-strong text-caption',
        /* JetBrains Mono — codes, times, eyebrow labels */
        monoLg: 'font-mono text-mono-lg',
        monoMd: 'font-mono text-mono-md',
        mono: 'font-mono text-mono',
        monoSm: 'font-mono text-mono-sm',
        eyebrow: 'font-mono text-subtle text-eyebrow',
        /* Caveat — field notes only */
        hand: 'font-hand text-paper-foreground text-hand',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

type TextVariantProps = VariantProps<typeof textVariants>;
type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  hero: 'heading',
  display: 'heading',
  page: 'heading',
  h1: 'heading',
  h2: 'heading',
  dialog: 'heading',
  sheet: 'heading',
  h3: 'heading',
};

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  hero: '1',
  display: '1',
  page: '1',
  h1: '1',
  h2: '2',
  dialog: '2',
  sheet: '2',
  h3: '3',
};

const TextClassContext = createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = 'default',
  ...props
}: ComponentProps<typeof RNText> &
  RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
  }) {
  const textClass = useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, className)}
      role={variant ? ROLE[variant] : undefined}
      aria-level={variant ? ARIA_LEVEL[variant] : undefined}
      {...props}
    />
  );
}

export { Text, TextClassContext, type TextVariant };
