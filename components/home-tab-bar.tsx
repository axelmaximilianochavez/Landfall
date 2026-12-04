import Svg, { Circle, Path } from 'react-native-svg';

import { iconStroke, TabBar, type TabSpec } from '@/components/ui/tab-bar';

export type HomeTab = 'trips' | 'account';

const TABS: TabSpec<HomeTab>[] = [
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
];

/** Bottom tabs on the home screen: your trips, and you. */
export function HomeTabBar({
  active,
  onChange,
}: {
  active: HomeTab;
  onChange: (tab: HomeTab) => void;
}) {
  return <TabBar tabs={TABS} active={active} onChange={onChange} />;
}
