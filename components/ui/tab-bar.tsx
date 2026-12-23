import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { NewCount } from '@/components/ui/new-mark';
import { Text } from '@/components/ui/text';
import { useT, type Label } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';



export type TabSpec<T extends string> = {
  key: T;
  label: Label;
  /** Draws the icon in the colour the bar hands it, so active state stays in one place. */
  icon: (color: string) => ReactNode;
};

/** Bottom tabs (design canvas 1c). Shared by the trips list and a single trip. */
export function TabBar<T extends string>({
  tabs,
  active,
  counts,
  onChange,
}: {
  tabs: TabSpec<T>[];
  active: T;
  /** New things per tab, shown as a number on its icon. */
  counts?: Partial<Record<T, number>>;
  onChange: (tab: T) => void;
}) {
  const t = useT();
  const insets = useSafeAreaInsets();
  const colors = useColors();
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
            <View>
              {tab.icon(isActive ? colors.foreground : colors.subtle)}
              <NewCount small count={counts?.[tab.key] ?? 0} className="absolute -top-[6px] left-[16px]" />
            </View>
            <Text
              className={cn(
                'text-[10.5px]',
                isActive ? 'font-body-semibold text-foreground' : 'font-body-medium text-subtle'
              )}
            >
              {t(tab.label)}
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
