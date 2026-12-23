import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Pressable, View } from 'react-native';

import { IconCircle } from '@/components/ui/rows';
import { Text } from '@/components/ui/text';
import type { EventKind } from '@/db/schema';
import { EVENT_KINDS, FEATURE_LOOK, FEATURES, type Feature } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

const KINDS = Object.keys(EVENT_KINDS) as EventKind[];
const tick = () => Haptics.selectionAsync().catch(() => {});

/** What kind of event it is: four cards, two by two. */
export function KindPicker({ value, onChange }: { value: EventKind; onChange: (kind: EventKind) => void }) {
  const t = useT();
  return (
    <View className="flex-row flex-wrap justify-between gap-y-[10px]" accessibilityRole="radiogroup">
      {KINDS.map((kind) => {
        const { icon, tint, label } = EVENT_KINDS[kind];
        const on = kind === value;
        return (
          <Pressable
            key={kind}
            onPress={() => {
              tick();
              onChange(kind);
            }}
            accessibilityRole="radio"
            accessibilityLabel={t(label)}
            accessibilityState={{ checked: on }}
            className={cn(
              'bg-card w-[48.5%] flex-row items-center gap-[10px] rounded-3xl border-2 p-[11px] active:opacity-80',
              on ? 'border-primary' : 'border-card'
            )}
          >
            <IconCircle icon={icon} tint={tint} />
            <Text className={cn('flex-1 text-[14.5px]', on ? 'font-body-semibold' : 'font-body-medium')}>{t(label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Check what the event uses. */
export function FeatureChecks({ value, onChange }: { value: readonly Feature[]; onChange: (features: Feature[]) => void }) {
  const t = useT();
  const colors = useColors();
  return (
    <View className="flex-row flex-wrap gap-2">
      {FEATURES.map((feature) => {
        const on = value.includes(feature);
        return (
          <Pressable
            key={feature}
            onPress={() => {
              tick();
              onChange(FEATURES.filter((other) => (other === feature ? !on : value.includes(other))));
            }}
            accessibilityRole="checkbox"
            accessibilityLabel={t(FEATURE_LOOK[feature].label)}
            accessibilityState={{ checked: on }}
            className={cn(
              'flex-row items-center gap-[7px] rounded-full border py-[9px] pl-[11px] pr-[15px] active:opacity-80',
              on ? 'bg-primary border-primary' : 'border-input'
            )}
          >
            <MaterialCommunityIcons
              name={on ? 'check-circle' : 'circle-outline'}
              size={17}
              color={on ? colors.primaryForeground : colors.subtle}
            />
            <Text className={cn('font-body-medium text-[13.5px]', on ? 'text-primary-foreground' : 'text-muted-foreground')}>
              {t(FEATURE_LOOK[feature].label)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
