import { useEffect, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { Text } from '@/components/atoms/text';
import { haptics } from '@/lib/haptics';
import { useColors } from '@/theme';
import { RADIUS } from '@/theme/tokens';

const SPRING = { mass: 1, damping: 21, stiffness: 260 };

export type Tile<T extends string> = {
  value: T;
  label: string;
  /** Draws the picture in the colour the tile hands it. */
  art: (color: string) => ReactNode;
};

/**
 * One choice out of a few, as a row of tiles. The chosen one is filled, grows
 * and gets rounder, and its neighbours make room.
 */
export function TilePicker<T extends string>({
  tiles,
  value,
  onChange,
}: {
  tiles: Tile<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <View className="flex-row gap-1" accessibilityRole="radiogroup">
      {tiles.map((tile, index) => (
        <OneTile
          key={tile.value}
          tile={tile}
          active={tile.value === value}
          first={index === 0}
          last={index === tiles.length - 1}
          onPress={() => {
            haptics.pick();
            onChange(tile.value);
          }}
        />
      ))}
    </View>
  );
}

function OneTile<T extends string>({
  tile,
  active,
  first,
  last,
  onPress,
}: {
  tile: Tile<T>;
  active: boolean;
  first: boolean;
  last: boolean;
  onPress: () => void;
}) {
  const colors = useColors();
  const on = useSharedValue(active ? 1 : 0);
  // The colour fades on its own: with the bounce it would flicker.
  const tone = useSharedValue(active ? 1 : 0);
  const press = useSharedValue(0);

  useEffect(() => {
    on.set(withSpring(active ? 1 : 0, SPRING));
    tone.set(withTiming(active ? 1 : 0, { duration: 160 }));
  }, [active, on, tone]);

  const style = useAnimatedStyle(() => {
    // The outer corners of the row are rounder than the ones in the middle.
    const round = RADIUS['3xl'];
    const left = interpolate(on.get(), [0, 1], [first ? round : RADIUS.xs, round]);
    const right = interpolate(on.get(), [0, 1], [last ? round : RADIUS.xs, round]);
    return {
      flexGrow: 1 + on.get() * 0.3 + press.get() * 0.12,
      backgroundColor: interpolateColor(tone.get(), [0, 1], [colors.card, colors.primary]),
      borderTopLeftRadius: left,
      borderBottomLeftRadius: left,
      borderTopRightRadius: right,
      borderBottomRightRadius: right,
    };
  });

  return (
    <Animated.View style={[styles.tile, style]}>
      <Pressable
        onPress={onPress}
        onPressIn={() => press.set(withSpring(1, SPRING))}
        onPressOut={() => press.set(withSpring(0, SPRING))}
        accessibilityRole="radio"
        accessibilityLabel={tile.label}
        accessibilityState={{ checked: active }}
        hitSlop={{ top: 4, bottom: 4 }}
        className="flex-1 flex-row items-center justify-center gap-1.75"
      >
        {tile.art(active ? colors.primaryForeground : colors.foreground)}
        <Text
          variant="small"
          className="font-body-medium"
          style={{ color: active ? colors.primaryForeground : colors.mutedForeground }}
        >
          {tile.label}
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  tile: { flexBasis: 0, height: 44, overflow: 'hidden' },
});
