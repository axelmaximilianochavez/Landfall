import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';
import { useColors } from '@/lib/theme';

/** Round back button. With nothing to go back to, it opens `fallback`. */
export function BackButton({
  fallback,
  color,
  className,
}: {
  fallback: Href;
  color?: string;
  className?: string;
}) {
  const t = useT();
  const colors = useColors();
  return (
    <Pressable
      onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
      accessibilityRole="button"
      accessibilityLabel={t('Back')}
      className={cn(
        'bg-well h-[34px] w-[34px] items-center justify-center rounded-full active:opacity-70',
        className
      )}
    >
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path
          d="M15 5l-7 7 7 7"
          stroke={color ?? colors.foreground}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </Pressable>
  );
}
