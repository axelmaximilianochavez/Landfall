import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeInDown,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { postcard } from '@/theme/palette';
import { FONT, textStyle } from '@/theme/tokens';

const HEIGHT = 116;
const HORIZON = 86;
// [x %, y] of each star.
const STARS = [[6, 72], [38, 14], [46, 40], [57, 20], [63, 52], [72, 12], [80, 44], [95, 60]] as const;

/** 0 is day, 0.5 is dusk, 1 is night. */
const STOPS = [0, 0.5, 1];

/**
 * A small picture of making landfall. The sun sets and the moon comes up as
 * `night` goes from 0 to 1, and it greets you in the chosen language.
 */
export function Postcard({ night, greeting, line }: { night: number; greeting: string; line: string }) {
  const time = useSharedValue(night);

  useEffect(() => {
    time.set(withSpring(night, { mass: 1, damping: 14, stiffness: 60 }));
  }, [night, time]);

  const dusk = useAnimatedStyle(() => ({ opacity: interpolate(time.get(), STOPS, [0, 1, 1], 'clamp') }));
  const dark = useAnimatedStyle(() => ({ opacity: interpolate(time.get(), STOPS, [0, 0, 1], 'clamp') }));
  const sun = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(time.get(), STOPS, [14, HORIZON - 20, HEIGHT]) }],
  }));
  const moon = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(time.get(), STOPS, [HEIGHT, 20, 14]) }],
  }));
  const sea = useAnimatedStyle(() => ({
    backgroundColor: interpolateColor(time.get(), STOPS, postcard.sea),
  }));
  const ink = useAnimatedStyle(() => ({
    color: interpolateColor(time.get(), STOPS, [postcard.ink, postcard.bone, postcard.bone]),
  }));

  return (
    <View className="overflow-hidden rounded-3xl" style={{ height: HEIGHT }}>
      <LinearGradient colors={postcard.day} style={StyleSheet.absoluteFill} />
      <Animated.View style={[StyleSheet.absoluteFill, dusk]}>
        <LinearGradient colors={postcard.dusk} style={StyleSheet.absoluteFill} />
      </Animated.View>
      <Animated.View style={[StyleSheet.absoluteFill, dark]}>
        <LinearGradient colors={postcard.night} style={StyleSheet.absoluteFill} />
        {STARS.map(([x, y], index) => (
          <View
            key={x}
            className="absolute rounded-full"
            style={{ left: `${x}%`, top: y, width: 2 + (index % 2), height: 2 + (index % 2), backgroundColor: postcard.bone }}
          />
        ))}
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', right: 84 }, sun]}>
        <View className="h-9 w-9 rounded-full" style={{ backgroundColor: postcard.sun }} />
      </Animated.View>
      <Animated.View style={[{ position: 'absolute', right: 22 }, moon]}>
        <Svg width={32} height={32} viewBox="0 0 24 24">
          <Path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" fill={postcard.bone} />
        </Svg>
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', left: 0, right: 0, top: HORIZON, bottom: 0 }, sea]} />

      {/* The flight path, down to a pin on the island. */}
      <View className="absolute bottom-0 right-0" style={{ width: 300, height: HEIGHT }} pointerEvents="none">
        <Svg width={300} height={HEIGHT} viewBox={`0 0 300 ${HEIGHT}`} fill="none">
          <Path d={`M196 ${HORIZON}c14-2 18-11 30-11s18 9 34 11z`} fill={postcard.island} />
          <Path
            d="M6 102C60 66 164 50 222 71"
            stroke={postcard.bone}
            strokeWidth={1.8}
            strokeLinecap="round"
            strokeDasharray="4 6"
          />
          <Circle cx={225} cy={73} r={5} fill={postcard.pin} stroke={postcard.bone} strokeWidth={2} />
        </Svg>
      </View>

      <Animated.View key={greeting} entering={FadeInDown.duration(320)} style={styles.text}>
        <Animated.Text style={[styles.greeting, ink]}>{greeting}</Animated.Text>
        <Animated.Text style={[styles.line, ink]}>{line}</Animated.Text>
      </Animated.View>
    </View>
  );
}

// Animated views take no classes, so these read the tokens themselves.
const styles = StyleSheet.create({
  text: { paddingHorizontal: 18, paddingTop: 14 },
  greeting: { fontFamily: FONT.display, ...textStyle('sheet') },
  line: { fontFamily: FONT['body-medium'], ...textStyle('label'), opacity: 0.8 },
});
