import { Pressable, View } from 'react-native';

import { NewDot } from '@/components/ui/new-mark';
import { Text } from '@/components/ui/text';
import { useT, type Label } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/** The well-filled pill switcher from the design canvas (artboard 1b). */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  /** `isNew` puts a dot next to the label. */
  options: { value: T; label: Label; isNew?: boolean }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const t = useT();
  return (
    <View className="bg-well flex-row gap-[6px] rounded-full p-[5px]">
      {options.map((option) => {
        const active = option.value === value;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            className={cn(
              'flex-1 flex-row items-center justify-center gap-[6px] rounded-full px-2 py-[9px]',
              active ? 'bg-raised' : 'active:opacity-70'
            )}
          >
            <Text
              className={cn(
                'text-[13px]',
                active ? 'font-body-semibold text-foreground' : 'font-body-medium text-muted-foreground'
              )}
            >
              {t(option.label)}
            </Text>
            {option.isNew ? <NewDot className="h-[8px] w-[8px]" /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}
