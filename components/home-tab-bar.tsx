import { router } from 'expo-router';
import Svg, { Circle, Path } from 'react-native-svg';

import { iconStroke, TabBar, type TabSpec } from '@/components/ui/tab-bar';

export type HomeTab = 'trips' | 'account' | 'settings';

const TABS: TabSpec<HomeTab | 'join'>[] = [
  {
    key: 'trips',
    label: 'Trips',
    icon: (color) => (
      // A suitcase: body, handle, and the strap across.
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M4 8h16v11H4zM9 8V5.5h6V8M4 13h16" {...iconStroke(color)} />
      </Svg>
    ),
  },
  {
    key: 'join',
    label: 'Join',
    icon: (color) => (
      // A scan frame: four corners and the line across.
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path
          d="M4 8.5V4h4.5M15.5 4H20v4.5M20 15.5V20h-4.5M8.5 20H4v-4.5M7 12h10"
          strokeLinejoin="round"
          {...iconStroke(color)}
        />
      </Svg>
    ),
  },
  {
    key: 'account',
    label: 'Account',
    icon: (color) => (
      // One person — the trip's People tab is the same figure with company.
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Circle cx={12} cy={8.5} r={3.6} {...iconStroke(color)} />
        <Path d="M5 20c0-3.6 3.1-5.6 7-5.6s7 2 7 5.6" {...iconStroke(color)} />
      </Svg>
    ),
  },
  {
    key: 'settings',
    label: 'Settings',
    icon: (color) => (
      // Two sliders, each with its knob.
      <Svg width={22} height={22} viewBox="0 0 24 24">
        <Path d="M4 8h8.4M17.6 8H20M4 16h2.4M11.6 16H20" {...iconStroke(color)} />
        <Circle cx={15} cy={8} r={2.6} {...iconStroke(color)} />
        <Circle cx={9} cy={16} r={2.6} {...iconStroke(color)} />
      </Svg>
    ),
  },
];

/** Bottom tabs on the home screen: your trips, join one (opens the camera), you, and settings. */
export function HomeTabBar({
  active,
  onChange,
}: {
  active: HomeTab;
  onChange: (tab: HomeTab) => void;
}) {
  return (
    <TabBar
      tabs={TABS}
      active={active}
      onChange={(tab) => (tab === 'join' ? router.push('/join') : onChange(tab))}
    />
  );
}
