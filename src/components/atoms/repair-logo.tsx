import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path } from 'react-native-svg';

import { useColors } from '@/theme';

/** The logo is 48 wide. This leaves room around it for the wrench. */
const VIEW = 64;
const VIEW_BOX = `-8 -8 ${VIEW} ${VIEW}`;
/** The orange dot of the logo: here it is the nut that came loose. */
const NUT = { x: 29.2, y: 29.5 };

/** Six sides, with two of them upright so they fit the wrench. */
const HEXAGON = 'M0-3.9L3.4-1.95V1.95L0 3.9L-3.4 1.95V-1.95Z';
/** An open wrench around 0,0, with its handle pointing down. */
const WRENCH =
  'M-3.5-6.3V1.9L0 3.9L3.5 1.9V-6.3A7.2 7.2 0 0 1 2.5 6.75V21.5A2.5 2.5 0 0 1-2.5 21.5V6.75A7.2 7.2 0 0 1-3.5-6.3Z';

const FROM = -78;
/** One side of the nut. After it the nut looks the same, so the wrench can go back alone. */
const TURN = 60;
/** The parts of one round: turn, wait, go back, wait. */
const STEPS = [0, 0.35, 0.5, 0.85, 1];

/** From 0 to 1, slow at both ends. */
function smooth(p: number): number {
  'worklet';
  return p * p * (3 - 2 * p);
}

/**
 * The Landfall mark under repair: a wrench tightens the dot where the flight
 * lands. `small` is for a card: it does not move.
 */
export function RepairLogo({ small }: { small?: boolean }) {
  const colors = useColors();
  const still = useReducedMotion() || small;
  const round = useSharedValue(0);
  const size = small ? 52 : 208;
  const behind = small ? colors.card : colors.background;

  useEffect(() => {
    if (!still) round.set(withRepeat(withTiming(1, { duration: 2600, easing: Easing.linear }), -1));
  }, [still, round]);

  const wrench = useAnimatedStyle(() => ({
    transform: [{ rotate: `${FROM + TURN * smooth(interpolate(round.get(), STEPS, [0, 1, 1, 0, 0]))}deg` }],
  }));
  const nut = useAnimatedStyle(() => ({
    transform: [{ rotate: `${FROM + TURN * smooth(interpolate(round.get(), STEPS, [0, 1, 1, 1, 1]))}deg` }],
  }));
  // The whole mark gives a little under the force.
  const globe = useAnimatedStyle(() => ({
    transform: [{ rotate: `${interpolate(round.get(), STEPS, [0, 3, 0, 0, 0])}deg` }],
  }));
  const sparks = useAnimatedStyle(() => ({
    opacity: interpolate(round.get(), [0, 0.3, 0.36, 0.5, 1], [0, 0, 1, 0, 0]),
  }));

  const scale = size / VIEW;
  const aroundNut = { transformOrigin: [(NUT.x + 8) * scale, (NUT.y + 8) * scale, 0] };
  const layer = { width: size, height: size, viewBox: VIEW_BOX, fill: 'none' } as const;

  return (
    <View style={{ width: size, height: size }} aria-hidden>
      <Animated.View style={[StyleSheet.absoluteFill, globe]}>
        <Svg {...layer}>
          <Circle cx={24} cy={24} r={20.5} stroke={colors.foreground} strokeWidth={2.4} />
          <Path d="M4.6 29.5H43.4" stroke={colors.foreground} strokeWidth={2.4} strokeLinecap="round" />
          {/* The flight path is not finished yet. */}
          <Path
            d="M9 8.5C22 12.5 27.5 19.5 29 28"
            stroke={colors.transit}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeDasharray="0.1 4.6"
          />
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, aroundNut, wrench]}>
        <Svg {...layer}>
          <G transform={`translate(${NUT.x} ${NUT.y})`}>
            {/* An edge first, so it stands out from the globe. */}
            <Path d={WRENCH} stroke={behind} strokeWidth={2.6} strokeLinejoin="round" />
            <Path d={WRENCH} fill={colors.foreground} />
            <Circle cy={20.8} r={1.1} fill={behind} />
          </G>
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, aroundNut, nut]}>
        <Svg {...layer}>
          <G transform={`translate(${NUT.x} ${NUT.y})`}>
            <Path d={HEXAGON} fill={colors.place} />
            <Circle r={1.3} fill={behind} />
          </G>
        </Svg>
      </Animated.View>

      <Animated.View style={[StyleSheet.absoluteFill, sparks]}>
        <Svg {...layer}>
          <G transform={`translate(${NUT.x} ${NUT.y})`} stroke={colors.place} strokeWidth={1.4} strokeLinecap="round">
            <Line x1={5.5} y1={-9.5} x2={7} y2={-12.2} />
            <Line x1={9.5} y1={-5.5} x2={12.2} y2={-7} />
            <Line x1={11} y1={0} x2={14} y2={0} />
          </G>
        </Svg>
      </Animated.View>
    </View>
  );
}
