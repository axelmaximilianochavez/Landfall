import { dark } from '@/theme/palette';

type Style = { featureType?: string; elementType: string; stylers: { color?: string; visibility?: string }[] };

/** Google's map in the app's dark colours. In light it keeps Google's own. */
export const DARK_MAP: Style[] = [
  { elementType: 'geometry', stylers: [{ color: dark.card }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: dark.mutedForeground }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: dark.background }] },
  { featureType: 'administrative', elementType: 'geometry.stroke', stylers: [{ color: dark.inkLine }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: dark.settledMuted }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: dark.border }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: dark.input }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: dark.transitMuted }] },
];

/** The same for a map picture, as `style=` parts of its link. */
export const DARK_MAP_QUERY = DARK_MAP.map(({ featureType = 'all', elementType, stylers }) => {
  const rules = stylers.flatMap(Object.entries).map(([name, value]) => `${name}:${value.replace('#', '0x')}`);
  return `&style=${encodeURIComponent([`feature:${featureType}`, `element:${elementType}`, ...rules].join('|'))}`;
}).join('');
