import { useEffect, type ReactNode } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { Text, type TextVariant } from '@/components/atoms/text';
import { cn } from '@/lib/utils';

/**
 * Goes around the grey blocks (Bone, TextBone) that stand in for something
 * that is loading. They fade together, or hold still when the phone asks for
 * less motion. Give them the shape of the real thing, so nothing jumps.
 */
export function Skeleton({
  label,
  style,
  children,
}: {
  /** What is loading, for screen readers. */
  label?: string;
  style?: StyleProp<ViewStyle>;
  children: ReactNode;
}) {
  const reduceMotion = useReducedMotion();
  const opacity = useSharedValue(1);

  useEffect(() => {
    opacity.set(reduceMotion ? 1 : withRepeat(withTiming(0.4, { duration: 800 }), -1, true));
  }, [reduceMotion, opacity]);

  const fade = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  return (
    <Animated.View
      style={[style, fade]}
      accessible={!!label}
      accessibilityRole={label ? 'progressbar' : undefined}
      accessibilityLabel={label}
      aria-hidden={!label}
    >
      {children}
    </Animated.View>
  );
}

/** A grey block. Its classes give the size: `size-11 rounded-full`. */
export function Bone({ className }: { className: string }) {
  return <View className={cn('bg-border rounded-xs', className)} />;
}

/** A grey line in place of a text, as high as that text, also when the phone uses big letters. */
export function TextBone({
  variant,
  chars,
  className,
}: {
  variant: TextVariant;
  /** About how long the text will be. */
  chars: number;
  className?: string;
}) {
  return (
    <View className={cn('max-w-full self-start', className)}>
      {/* Only gives the size. Not `text-transparent`: Android draws that text in black. */}
      <Text variant={variant} numberOfLines={1} className="opacity-0">
        {'n'.repeat(chars)}
      </Text>
      <Bone className="absolute inset-x-0 inset-y-0.5" />
    </View>
  );
}
