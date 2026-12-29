import { TabBar, type TabSpec } from '@/components/molecules/tab-bar';

export type TripTab = 'timeline' | 'route' | 'people' | 'money';

const TABS: TabSpec<TripTab>[] = [
  { key: 'timeline', label: 'Timeline', icon: 'list' },
  { key: 'route', label: 'Route', icon: 'globe' },
  { key: 'people', label: 'People', icon: 'people' },
  { key: 'money', label: 'Money', icon: 'card' },
];

/** Bottom tabs for a single event (design canvas 1c). */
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
