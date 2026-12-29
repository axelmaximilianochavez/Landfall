import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { LineIcon, type LineIconName } from '@/components/atoms/line-icon';
import { NewCount } from '@/components/atoms/new-mark';
import { Text } from '@/components/atoms/text';
import { useT, type Label } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useColors } from '@/theme';

export type TabSpec<T extends string> = { key: T; label: Label; icon: LineIconName };

/** Bottom tabs (design canvas 1c). Shared by the events list and a single event. */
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
      className="border-border bg-background/95 flex-row border-t px-2 pt-2.75"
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
            className="flex-1 items-center justify-center gap-1.25 active:opacity-60"
          >
            <View>
              <LineIcon name={tab.icon} color={isActive ? colors.foreground : colors.subtle} />
              <NewCount small count={counts?.[tab.key] ?? 0} className="absolute -top-1.5 left-4" />
            </View>
            <Text
              className={cn(
                'text-tab',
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
