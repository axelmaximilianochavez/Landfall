import type AntDesign from '@expo/vector-icons/AntDesign';
import type { ComponentProps } from 'react';

import type { ItemKind } from '@/db/schema';
import type { Label } from '@/lib/i18n';
import type { ExpenseCategory } from '@/lib/money';
import type { StopKind } from '@/lib/route';

import { light } from './palette';

/**
 * Colour carries meaning (design canvas 1a): blue is something you catch,
 * amber is somewhere you sleep, orange is somewhere you chose to go.
 * One accent per row, never two. The accents are the same in both themes.
 */
type ItemLook = { label: Label; timelineLabel: Label; text: string; dot: string; card: string };

export const ITEM_LOOK: Record<ItemKind, ItemLook> = {
  flight: { label: 'FLIGHT', timelineLabel: 'FLIGHT', text: 'text-transit', dot: 'bg-transit', card: 'bg-card' },
  transport: { label: 'TRAIN', timelineLabel: 'TRANSPORT', text: 'text-transit', dot: 'bg-transit', card: 'bg-card' },
  lodging: { label: 'STAY', timelineLabel: 'CHECK IN', text: 'text-stay', dot: 'bg-stay', card: 'bg-card' },
  activity: { label: 'PLACE', timelineLabel: 'PLACE', text: 'text-place', dot: 'bg-place', card: 'bg-paper' },
};

type CategoryLook = { label: Label; icon: ComponentProps<typeof AntDesign>['name']; tile: string; color: string };

export const CATEGORY_LOOK: Record<ExpenseCategory, CategoryLook> = {
  food: { label: 'Food', icon: 'rest', tile: 'bg-place-muted', color: light.place },
  transit: { label: 'Transit', icon: 'right', tile: 'bg-transit-muted', color: light.transit },
  stay: { label: 'Stay', icon: 'home', tile: 'bg-stay-muted', color: light.stay },
  other: { label: 'Other', icon: 'tag', tile: 'bg-well', color: light.subtle },
};

/** The stops on the route map. */
export const STOP_COLOR: Record<StopKind | 'offRoute', string> = {
  airport: light.transit,
  stay: light.stay,
  place: light.place,
  offRoute: light.subtle,
};
