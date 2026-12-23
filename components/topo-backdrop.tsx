import { StyleSheet } from 'react-native';
import Svg, { Defs, Line, Pattern, Rect } from 'react-native-svg';

import { useColors, useIsDark } from '@/lib/theme';

/**
 * The crosshatch used behind the login screen and map surfaces
 * (design canvas: two repeating-linear-gradients at 58° and -32°).
 */
export function TopoBackdrop() {
  const color = useColors().foreground;
  // Thin light lines on brown need a little more to show.
  const opacity = useIsDark() ? 0.09 : 0.05;
  return (
    <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <Pattern
          id="topoA"
          width={34}
          height={34}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(58)"
        >
          <Line x1={0} y1={0} x2={0} y2={34} stroke={color} strokeOpacity={opacity} strokeWidth={1} />
        </Pattern>
        <Pattern
          id="topoB"
          width={42}
          height={42}
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(-32)"
        >
          <Line x1={0} y1={0} x2={0} y2={42} stroke={color} strokeOpacity={opacity} strokeWidth={1} />
        </Pattern>
      </Defs>
      <Rect x={0} y={0} width="100%" height="100%" fill="url(#topoA)" />
      <Rect x={0} y={0} width="100%" height="100%" fill="url(#topoB)" />
    </Svg>
  );
}
