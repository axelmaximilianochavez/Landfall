import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';

import { useColors } from '@/lib/theme';

const WIDTH = 390;
const HEIGHT = 220;

/** Behind the trips list: the logo, opened up. A horizon, and a plane on its way to the orange pin. */
export function TripsBackdrop() {
  const colors = useColors();
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      <LinearGradient colors={[colors.dawnTop, colors.dawnBottom]} style={StyleSheet.absoluteFill} />
      <View className="absolute bottom-0 w-full" style={{ aspectRatio: WIDTH / HEIGHT }}>
        <Svg width="100%" height="100%" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} fill="none">
          <Line x1={0} y1={160} x2={WIDTH} y2={160} stroke={colors.foreground} strokeOpacity={0.18} strokeWidth={1.5} />
          <Path
            d="M-10 62C110 34 246 60 286 160"
            stroke={colors.transit}
            strokeWidth={2}
            strokeLinecap="round"
            strokeDasharray="1 7"
          />
          <Path
            transform="translate(134.5 55.6) rotate(54) scale(0.95) translate(-12 -12)"
            d="M20.56 3.91C21.15 4.5 21.15 5.45 20.56 6.03L16.67 9.92L18.79 19.11L17.38 20.53L13.5 13.1L9.6 17L9.96 19.47L8.89 20.53L7.13 17.35L3.94 15.58L5 14.5L7.5 14.87L11.37 11L3.94 7.09L5.36 5.68L14.55 7.8L18.44 3.91C19 3.33 20 3.33 20.56 3.91Z"
            fill={colors.foreground}
          />
          <Circle cx={286} cy={160} r={13} fill={colors.place} opacity={0.2} />
          <Circle cx={286} cy={160} r={6.5} fill={colors.place} stroke={colors.inkForeground} strokeWidth={2} />
        </Svg>
      </View>
    </View>
  );
}
