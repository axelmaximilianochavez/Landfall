import Svg, { Circle, Path } from 'react-native-svg';

import { iconStroke, TabBar, type TabSpec } from '@/components/ui/tab-bar';

export type TripTab = 'timeline' | 'route' | 'people' | 'money';

const TABS: TabSpec<TripTab>[] = [
  {
    key: 'timeline',
    label: 'Timeline',
    icon: (color) => (
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M4 6h16M4 12h16M4 18h10" {...iconStroke(color)} />
      </Svg>
    ),
  },
  {
    key: 'route',
    label: 'Route',
    icon: (color) => (
      // A globe: the outline, the equator, and one meridian.
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={8.5} {...iconStroke(color)} />
        <Path d="M3.5 12h17M12 3.5c-2.6 2.4-3.9 5.2-3.9 8.5s1.3 6.1 3.9 8.5M12 3.5c2.6 2.4 3.9 5.2 3.9 8.5s-1.3 6.1-3.9 8.5" {...iconStroke(color)} />
      </Svg>
    ),
  },
  {
    key: 'people',
    label: 'People',
    icon: (color) => (
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Circle cx={9.5} cy={8.5} r={3.3} {...iconStroke(color)} />
        <Path d="M3.5 20c0-3.3 2.7-5.1 6-5.1s6 1.8 6 5.1" {...iconStroke(color)} />
        <Path d="M16.2 5.6a3.3 3.3 0 0 1 0 5.8" {...iconStroke(color)} />
        <Path d="M18 20c0-2.1-.5-3.7-1.5-4.8" {...iconStroke(color)} />
      </Svg>
    ),
  },
  {
    key: 'money',
    label: 'Money',
    icon: (color) => (
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M3 7h18v12H3zM3 11h18" {...iconStroke(color)} />
      </Svg>
    ),
  },
];

/** Bottom tabs for a single trip (design canvas 1c). */
export function TripTabBar({
  tabs,
  active,
  counts,
  onChange,
}: {
  tabs: TripTab[];
  active: TripTab;
  counts: Partial<Record<TripTab, number>>;
  onChange: (tab: TripTab) => void;
}) {
  return <TabBar tabs={TABS.filter((tab) => tabs.includes(tab.key))} active={active} counts={counts} onChange={onChange} />;
}
