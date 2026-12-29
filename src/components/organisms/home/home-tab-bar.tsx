import { router } from 'expo-router';

import { TabBar, type TabSpec } from '@/components/molecules/tab-bar';

export type HomeTab = 'trips' | 'account' | 'settings';

const TABS: TabSpec<HomeTab | 'join'>[] = [
  { key: 'trips', label: 'Events', icon: 'calendar' },
  { key: 'join', label: 'Join', icon: 'scan' },
  { key: 'account', label: 'Account', icon: 'person' },
  { key: 'settings', label: 'Settings', icon: 'sliders' },
];

/** Bottom tabs on the home screen: your events, join one (opens the camera), you, and settings. */
export function HomeTabBar({ active, onChange }: { active: HomeTab; onChange: (tab: HomeTab) => void }) {
  return (
    <TabBar
      tabs={TABS}
      active={active}
      onChange={(tab) => (tab === 'join' ? router.push('/join') : onChange(tab))}
    />
  );
}
