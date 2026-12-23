import { router, type Href } from 'expo-router';
import { Pressable } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n';

/** Round back button. With nothing to go back to, it opens `fallback`. */
export function BackButton({
  fallback,
  color = '#14161A',
  className,
}: {
  fallback: Href;
  color?: string;
  className?: string;
}) {
  const t = useT();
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
          stroke={color}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        />
      </Svg>
    </Pressable>
  );
}
