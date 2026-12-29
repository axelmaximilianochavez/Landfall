import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { useColors } from '@/theme';

/** Your side of the money: you get some back, you owe some, or neither. */
export type Mood = 'owed' | 'owe' | 'square';

// The gauge, drawn like the Landfall mark: a horizon line, an arc, the orange pin.
const SIZE = 64;
const PIVOT = { x: 32, y: 43 };
const R = 22;
const NEEDLE = 17;

/** Where the needle rests: right is "owed to you", left is "you owe". */
const TILT: Record<Mood, number> = { owed: 52, owe: -52, square: 0 };

/** A point on the dial. 180° is the left end, 90° the top, 0° the right end. */
function point(deg: number) {
  const rad = (deg * Math.PI) / 180;
  return `${(PIVOT.x + R * Math.cos(rad)).toFixed(2)} ${(PIVOT.y - R * Math.sin(rad)).toFixed(2)}`;
}

function arc(from: number, to: number) {
  return `M ${point(from)} A ${R} ${R} 0 0 1 ${point(to)}`;
}

/**
 * A little gauge whose needle swings to your side of the balance, then
 * trembles like a real instrument. Holds still when the phone asks for
 * less motion.
 */
export function BalanceDial({ mood }: { mood: Mood }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const tilt = useSharedValue(0);

  useEffect(() => {
    const target = TILT[mood];
    if (reduceMotion) {
      tilt.set(target);
      return;
    }
    tilt.set(
      withSequence(
        withSpring(target, { damping: 16, stiffness: 140 }),
        withRepeat(
          withSequence(
            withTiming(target + 3, { duration: 900 }),
            withTiming(target - 3, { duration: 900 })
          ),
          -1,
          true
        )
      )
    );
  }, [mood, reduceMotion, tilt]);

  const needleStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: `${tilt.get()}deg` }],
  }));

  return (
    <View style={{ width: SIZE, height: SIZE }}>
      <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} fill="none">
        <Path d={arc(180, 114)} stroke={colors.owedStrong} strokeWidth={5} strokeLinecap="round" />
        <Path d={arc(102, 78)} stroke={colors.input} strokeWidth={5} strokeLinecap="round" />
        <Path d={arc(66, 0)} stroke={colors.settledStrong} strokeWidth={5} strokeLinecap="round" />
        <Line
          x1={7}
          y1={PIVOT.y}
          x2={SIZE - 7}
          y2={PIVOT.y}
          stroke={colors.foreground}
          strokeWidth={2.2}
          strokeLinecap="round"
        />
      </Svg>

      {/* The needle turns around the pin, so the pin is its rotation origin. */}
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          { transformOrigin: [PIVOT.x, PIVOT.y, 0] },
          needleStyle,
        ]}
      >
        <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} fill="none">
          <Line
            x1={PIVOT.x}
            y1={PIVOT.y}
            x2={PIVOT.x}
            y2={PIVOT.y - NEEDLE}
            stroke={colors.foreground}
            strokeWidth={3}
            strokeLinecap="round"
          />
        </Svg>
      </Animated.View>

      <Svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        fill="none"
        style={StyleSheet.absoluteFill}
      >
        <Circle cx={PIVOT.x} cy={PIVOT.y} r={4.2} fill={colors.place} />
      </Svg>
    </View>
  );
}
