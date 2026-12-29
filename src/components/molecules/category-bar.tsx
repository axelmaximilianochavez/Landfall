import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';

/**
 * One bar split by category. It fills from left to right when the card shows
 * or the numbers change, and is drawn at once when the phone asks for less
 * motion.
 */
export function CategoryBar({
  parts,
  replayKey,
}: {
  parts: { key: string; color: string; weight: number }[];
  replayKey: string;
}) {
  const reduceMotion = useReducedMotion();
  const progress = useSharedValue(reduceMotion ? 1 : 0);

  useEffect(() => {
    if (reduceMotion) {
      progress.set(1);
      return;
    }
    progress.set(0);
    progress.set(
      withDelay(150, withTiming(1, { duration: 900, easing: Easing.out(Easing.cubic) }))
    );
  }, [replayKey, reduceMotion, progress]);

  // A cover in the card colour shrinks to the right, so the bar shows from the left.
  const cover = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - progress.get() }] }));

  return (
    <View className="my-1 h-1.5 flex-row gap-0.5 overflow-hidden rounded-full bg-white/12">
      {parts.map((part) => (
        <View key={part.key} style={{ flex: part.weight, backgroundColor: part.color }} />
      ))}
      <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: 'right' }, cover]}>
        <View className="bg-ink flex-1" />
      </Animated.View>
    </View>
  );
}
