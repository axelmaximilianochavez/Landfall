import { Pressable, View } from 'react-native';

import { Chip } from '@/components/atoms/chip';
import { Icon } from '@/components/atoms/icon';
import { IconCircle } from '@/components/atoms/icon-circle';
import { Text } from '@/components/atoms/text';
import type { EventKind } from '@/db/schema';
import { EVENT_KINDS, FEATURE_LOOK, FEATURES, type Feature } from '@/lib/features';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

const KINDS = Object.keys(EVENT_KINDS) as EventKind[];

/** What kind of event it is: four cards, two by two. */
export function KindPicker({ value, onChange }: { value: EventKind; onChange: (kind: EventKind) => void }) {
  const t = useT();
  return (
    <View className="flex-row flex-wrap justify-between gap-y-2.5" accessibilityRole="radiogroup">
      {KINDS.map((kind) => {
        const { icon, tint, label } = EVENT_KINDS[kind];
        const on = kind === value;
        return (
          <Pressable
            key={kind}
            onPress={() => {
              haptics.pick();
              onChange(kind);
            }}
            accessibilityRole="radio"
            accessibilityLabel={t(label)}
            accessibilityState={{ checked: on }}
            className={cn(
              'bg-card w-half flex-row items-center gap-2.5 rounded-3xl border-2 p-2.75 active:opacity-80',
              on ? 'border-primary' : 'border-card'
            )}
          >
            <IconCircle icon={icon} tint={tint} />
            <Text className={cn('flex-1', on ? 'font-body-semibold' : 'font-body-medium')}>{t(label)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Check what the event uses. */
export function FeatureChecks({ value, onChange }: { value: readonly Feature[]; onChange: (features: Feature[]) => void }) {
  const t = useT();
  return (
    <View className="flex-row flex-wrap gap-2">
      {FEATURES.map((feature) => {
        const on = value.includes(feature);
        return (
          <Chip
            key={feature}
            role="checkbox"
            look="outline"
            label={t(FEATURE_LOOK[feature].label)}
            left={
              <Icon
                name={on ? 'check-circle' : 'circle-outline'}
                size="md"
                color={on ? 'primaryForeground' : 'subtle'}
              />
            }
            selected={on}
            onPress={() => {
              haptics.pick();
              onChange(FEATURES.filter((other) => (other === feature ? !on : value.includes(other))));
            }}
          />
        );
      })}
    </View>
  );
}
