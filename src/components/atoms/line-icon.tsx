import Svg, { Circle, Path } from 'react-native-svg';

/** A path, a circle [x, y, radius], or a filled shape. On a 24 by 24 board. */
type Part = string | [x: number, y: number, radius: number] | { fill: string };

/** The icons drawn for Landfall: one line, round ends. */
const DRAWINGS = {
  back: ['M15 5l-7 7 7 7'],

  // The home tabs.
  calendar: ['M4 6h16v13.5H4zM4 10.5h16M8.5 3.5v4M15.5 3.5v4'],
  scan: ['M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5M7 12h10'],
  person: [[12, 8.5, 3.6], 'M5 20c0-3.6 3.1-5.6 7-5.6s7 2 7 5.6'],
  sliders: ['M4 8h8.4M17.6 8H20M4 16h2.4M11.6 16H20', [15, 8, 2.6], [9, 16, 2.6]],

  // The tabs of an event.
  list: ['M4 6h16M4 12h16M4 18h10'],
  globe: [
    [12, 12, 8.5],
    'M3.5 12h17M12 3.5c-2.6 2.4-3.9 5.2-3.9 8.5s1.3 6.1 3.9 8.5M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5',
  ],
  people: [
    [9.5, 8.5, 3.3],
    'M3.5 20c0-3.3 2.7-5.1 6-5.1s6 1.8 6 5.1M16.2 5.6a3.3 3.3 0 0 1 0 5.8M18 20c0-2.1-.5-3.7-1.5-4.8',
  ],
  card: ['M3 7h18v12H3zM3 11h18'],

  // The themes.
  sun: [
    [12, 12, 4],
    'M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.2 1.2M17.2 17.2l1.2 1.2M5.6 18.4l1.2-1.2M17.2 6.8l1.2-1.2',
  ],
  moon: ['M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z'],
  halfMoon: [[12, 12, 8], { fill: 'M12 4a8 8 0 0 1 0 16z' }],
} satisfies Record<string, Part[]>;

export type LineIconName = keyof typeof DRAWINGS;

export function LineIcon({
  name,
  color,
  size = 22,
  width = 1.9,
}: {
  name: LineIconName;
  color: string;
  size?: number;
  /** How thick the line is. */
  width?: number;
}) {
  const line = { stroke: color, strokeWidth: width, strokeLinecap: 'round', strokeLinejoin: 'round', fill: 'none' } as const;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {(DRAWINGS[name] as Part[]).map((part, index) => {
        if (typeof part === 'string') return <Path key={index} d={part} {...line} />;
        if (Array.isArray(part)) return <Circle key={index} cx={part[0]} cy={part[1]} r={part[2]} {...line} />;
        return <Path key={index} d={part.fill} fill={color} />;
      })}
    </Svg>
  );
}
