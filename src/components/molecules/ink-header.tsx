import type { Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { BackButton } from '@/components/atoms/back-button';
import { Icon, type IconName } from '@/components/atoms/icon';
import { IconButton } from '@/components/atoms/icon-button';
import { InkStatusBar } from '@/components/atoms/ink-status-bar';
import { cn } from '@/lib/utils';
import { useColors } from '@/theme';

/**
 * The top of a page about one thing: back, what it is, and a button to change
 * it. Dark, or light like a map (`onMap`) with a `backdrop` behind it.
 */
export function InkHeader({
  fallback,
  label,
  action,
  onMap,
  backdrop,
  className,
  children,
}: {
  /** Where back goes when there is nothing to go back to. */
  fallback: Href;
  label: ReactNode;
  action: { icon: IconName; label: string; disabled?: boolean; onPress: () => void };
  onMap?: boolean;
  backdrop?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const color = onMap ? 'foreground' : 'inkForeground';
  const circle = onMap ? 'bg-card' : 'bg-white/12';
  return (
    <View className={cn('px-5 pb-6', onMap ? 'bg-well' : 'bg-ink', className)}>
      {onMap ? null : <InkStatusBar />}
      {backdrop}
      <SafeAreaView edges={['top']}>
        <View className="flex-row items-center justify-between pb-4 pt-2">
          <BackButton fallback={fallback} color={colors[color]} className={circle} />
          {label}
          <IconButton label={action.label} disabled={action.disabled} onPress={action.onPress} className={circle}>
            <Icon name={action.icon} size="lg" color={color} />
          </IconButton>
        </View>
        {children}
      </SafeAreaView>
    </View>
  );
}
