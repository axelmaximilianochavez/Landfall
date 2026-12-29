import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { Icon } from '@/components/atoms/icon';
import type { EventKind } from '@/db/schema';
import { kindLook } from '@/lib/features';
import { useColors } from '@/theme';
import { ICON } from '@/theme/tokens';

const WIDTH = 310;
const HEIGHT = 84;
/** The curve from the first day to the last: start, two pulls, end. */
const X = [10, 96, 214, 300];
const Y = [72, -8, -8, 72];

/** A point on the curve. `p` goes from 0 (start) to 1 (end). */
function pointAt(line: number[], p: number): number {
  'worklet';
  const q = 1 - p;
  return q * q * q * line[0] + 3 * q * q * p * line[1] + 3 * q * p * p * line[2] + p * p * p * line[3];
}

const PLANE = ICON['3xl'];
// Kept off both ends, so the plane never covers the dots.
const FIRST = 0.09;
const LAST = 0.9;

/** The flight path of the logo. A plane, or a fork and knife, is where the event is today. */
export function FlightArc({ kind, flown }: { kind: EventKind; flown: number }) {
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const flies = kind === 'trip';
  const target = FIRST + (LAST - FIRST) * flown;
  const position = useSharedValue(reduceMotion ? target : FIRST);

  useEffect(() => {
    if (reduceMotion) position.set(target);
    else position.set(withDelay(300, withTiming(target, { duration: 1400, easing: Easing.inOut(Easing.cubic) })));
  }, [target, reduceMotion, position]);

  const plane = useAnimatedStyle(() => {
    const p = position.get();
    const slope = Math.atan2(pointAt(Y, p + 0.01) - pointAt(Y, p - 0.01), pointAt(X, p + 0.01) - pointAt(X, p - 0.01));
    return {
      left: `${(pointAt(X, p) / WIDTH) * 100}%`,
      top: `${(pointAt(Y, p) / HEIGHT) * 100}%`,
      // The plane follows the curve: its icon points up and to the right.
      transform: [{ rotate: flies ? `${slope + Math.PI / 4}rad` : '0rad' }],
    };
  });

  const done = Array.from({ length: 25 }, (_, i) => (i / 24) * target);
  return (
    <View style={{ width: '100%', aspectRatio: WIDTH / HEIGHT }}>
      <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none">
        <Line x1={0} y1={72} x2={WIDTH} y2={72} stroke={colors.inkLine} strokeWidth={1.5} />
        <Path
          d={`M${X[0]} ${Y[0]}C${X[1]} ${Y[1]} ${X[2]} ${Y[2]} ${X[3]} ${Y[3]}`}
          stroke={colors.transit}
          strokeWidth={2}
          strokeLinecap="round"
          strokeDasharray="1 7"
        />
        {flown > 0 ? (
          <Path
            d={`M${done.map((p) => `${pointAt(X, p)} ${pointAt(Y, p)}`).join('L')}`}
            stroke={colors.transit}
            strokeWidth={2}
            strokeLinecap="round"
          />
        ) : null}
        <Circle cx={X[0]} cy={72} r={5} fill={colors.transit} stroke={colors.inkForeground} strokeWidth={2} />
        <Circle cx={X[3] - 3} cy={72} r={12} fill={colors.place} opacity={0.25} />
        <Circle cx={X[3] - 3} cy={72} r={6} fill={colors.place} stroke={colors.inkForeground} strokeWidth={2} />
      </Svg>
      <Animated.View
        style={[{ position: 'absolute', width: PLANE, height: PLANE, marginLeft: -PLANE / 2, marginTop: -PLANE / 2 }, plane]}
      >
        <Icon name={kindLook(kind).icon} size="3xl" color="inkForeground" />
      </Animated.View>
    </View>
  );
}
