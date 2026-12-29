import type { ReactNode } from 'react';
import { View } from 'react-native';

import { cn } from '@/lib/utils';

/** The main buttons of a screen, always in view at the bottom. */
export function FooterBar({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <View className={cn('border-border bg-background/95 gap-2.5 border-t px-5 pb-4 pt-3', className)}>{children}</View>
  );
}
