import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

const ACTIVE = '#14161A';
const IDLE = '#8A8D95';

export type TabSpec<T extends string> = {
  key: T;
  label: string;
  /** Draws the icon in the colour the bar hands it, so active state stays in one place. */
  icon: (color: string) => ReactNode;
};

/** Bottom tabs (design canvas 1c). Shared by the trips list and a single trip. */
export function TabBar<T extends string>({
  tabs,
  active,
  onChange,
}: {
  tabs: TabSpec<T>[];
  active: T;
  onChange: (tab: T) => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      className="border-border bg-background/95 flex-row border-t px-2 pt-[11px]"
      style={{ paddingBottom: Math.max(insets.bottom, 12) }}
    >
      {tabs.map((tab) => {
        const isActive = tab.key === active;
        return (
          <Pressable
            key={tab.key}
            onPress={() => onChange(tab.key)}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
            className="flex-1 items-center justify-center gap-[5px] active:opacity-60"
          >
            {tab.icon(isActive ? ACTIVE : IDLE)}
            <Text
              className={cn(
                'text-[10.5px]',
                isActive ? 'font-body-semibold text-foreground' : 'font-body-medium text-subtle'
              )}
            >
              {tab.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Stroke settings every tab icon shares. */
export function iconStroke(color: string) {
  return { stroke: color, strokeWidth: 1.9, strokeLinecap: 'round' as const, fill: 'none' };
}
