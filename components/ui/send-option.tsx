import { Pressable, View } from 'react-native';

import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

export const WHATSAPP_GREEN = '#25D366';

/**
 * One way to send something (WhatsApp, email…): icon, title, caption and a
 * tick box. `locked` can't be changed. `radio`: one choice out of several.
 */
export function SendOption({
  icon,
  iconClassName,
  title,
  caption,
  badge,
  checked,
  locked,
  radio,
  onPress,
  divider,
}: {
  icon: React.ReactNode;
  iconClassName: string;
  title: string;
  caption: string;
  badge?: string;
  checked: boolean;
  locked?: boolean;
  radio?: boolean;
  onPress?: () => void;
  divider?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole={radio ? 'radio' : 'checkbox'}
      accessibilityState={{ checked, disabled: locked }}
      className={cn(
        'flex-row items-center gap-3 px-4 py-[12px] active:opacity-70',
        divider && 'border-border border-t'
      )}
    >
      <View
        className={cn(
          'h-[38px] w-[38px] items-center justify-center rounded-[11px]',
          iconClassName
        )}
      >
        {icon}
      </View>
      <View className="flex-1 gap-[2px]">
        <View className="flex-row items-center gap-2">
          <Text variant="body" className="text-[15px]">
            {title}
          </Text>
          {badge ? <Badge label={badge} variant="transit" className="px-[8px] py-[3px]" /> : null}
        </View>
        <Text variant="caption">{caption}</Text>
      </View>
      <Checkbox checked={checked} className={cn(locked && 'opacity-40')} />
    </Pressable>
  );
}
