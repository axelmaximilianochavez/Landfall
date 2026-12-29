import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

import { light } from '@/theme/palette';
import { RADIUS, SHADOW } from '@/theme/tokens';

/** Three prints in a pile. They fan out once there is an album. */
export function Polaroids({ spread }: { spread: boolean }) {
  return (
    <View className="h-album items-center justify-center">
      <Polaroid spread={spread} side={-1}>
        <Rect width={72} height={64} fill={light.transitMuted} />
        <Circle cx={50} cy={20} r={9} fill={light.stay} />
        <Path d="M0 38H72V64H0Z" fill={light.transit} />
        <Path d="M8 48H26M36 54H60" stroke={light.card} strokeOpacity={0.6} strokeWidth={2} strokeLinecap="round" />
      </Polaroid>
      <Polaroid spread={spread} side={1}>
        <Rect width={72} height={64} fill={light.placeMuted} />
        <Circle cx={24} cy={30} r={11} fill={light.place} />
        <Path d="M0 50L22 30L38 46L54 24L72 44V64H0Z" fill={light.settledStrong} />
        <Path d="M54 24L47 33.5L54 31L60 34L61 31Z" fill={light.card} />
      </Polaroid>
      <Polaroid spread={spread} side={0}>
        <Rect width={72} height={64} fill={light.ink} />
        <Path d="M0 46H72" stroke={light.inkForeground} strokeWidth={2} />
        <Path d="M8 14C32 16 46 26 50 44" stroke={light.transit} strokeWidth={2.5} strokeLinecap="round" fill="none" />
        <Circle cx={50.5} cy={46} r={5.5} fill={light.place} />
      </Polaroid>
    </View>
  );
}

/** One print. A photo on paper, so it looks the same in both themes. */
function Polaroid({ spread, side, children }: { spread: boolean; side: -1 | 0 | 1; children: ReactNode }) {
  const reduceMotion = useReducedMotion();
  const fan = useSharedValue(0);

  useEffect(() => {
    const to = spread ? 1 : 0;
    fan.set(reduceMotion ? to : withDelay(250, withSpring(to, { damping: 11, stiffness: 120 })));
  }, [spread, reduceMotion, fan]);

  const moved = useAnimatedStyle(() => ({
    transform: [
      { translateX: side * (40 + 46 * fan.get()) },
      { translateY: Math.abs(side) * (2 + 6 * fan.get()) },
      { rotate: `${side * (10 + 4 * fan.get()) - (side === 0 ? 3 : 0)}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          padding: 6,
          paddingBottom: 18,
          borderRadius: RADIUS.xs,
          backgroundColor: light.card,
          shadowColor: light.scrim,
          ...SHADOW.picture,
        },
        moved,
      ]}
    >
      <Svg width={72} height={64} viewBox="0 0 72 64">
        {children}
      </Svg>
    </Animated.View>
  );
}
