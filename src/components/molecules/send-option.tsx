import { Pressable, View } from 'react-native';

import { Checkbox } from '@/components/atoms/checkbox';
import { Icon, type IconName } from '@/components/atoms/icon';
import { Text } from '@/components/atoms/text';
import { useT, type Label } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import type { ColorName } from '@/theme';

/** The ways to send something. */
const LOOKS = {
  whatsapp: { icon: 'whatsapp', color: 'whatsapp', box: 'bg-settled-muted', title: 'WhatsApp' },
  email: { icon: 'email-outline', color: 'foreground', box: 'bg-well', title: 'Email' },
  notification: { icon: 'bell-ring-outline', color: 'foreground', box: 'bg-well', title: 'Landfall notification' },
} as const satisfies Record<string, { icon: IconName; color: ColorName; box: string; title: Label | 'WhatsApp' }>;

/** One way to send something, with a tick box. `locked` can't be changed. `radio`: one choice out of several. */
export function SendOption({
  via,
  caption,
  checked,
  locked,
  radio,
  onPress,
}: {
  via: keyof typeof LOOKS;
  caption: string;
  checked: boolean;
  locked?: boolean;
  radio?: boolean;
  onPress?: () => void;
}) {
  const t = useT();
  const { icon, color, box, title } = LOOKS[via];
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked, disabled: locked }}
      className="flex-row items-center gap-3 px-4 py-3 active:opacity-70"
    >
      <View className={cn('h-9.5 w-9.5 items-center justify-center rounded', box)}>
        <Icon name={icon} color={color} />
      </View>
      <View className="flex-1 gap-0.5">
        {/* A name, the same in every language. */}
        <Text variant="body">{title === 'WhatsApp' ? title : t(title)}</Text>
        <Text variant="caption">{caption}</Text>
      </View>
      <Checkbox checked={checked} className={cn(locked && 'opacity-40')} />
    </Pressable>
  );
}
