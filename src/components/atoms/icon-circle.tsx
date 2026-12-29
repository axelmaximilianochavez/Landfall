import { View } from 'react-native';

import { Icon, type IconName } from '@/components/atoms/icon';
import { cn } from '@/lib/utils';

const TINT = {
  settled: { box: 'bg-settled-muted', icon: 'settledStrong' },
  transit: { box: 'bg-transit-muted', icon: 'transitStrong' },
  stay: { box: 'bg-stay-muted', icon: 'stay' },
  place: { box: 'bg-place-muted', icon: 'placeStrong' },
  owed: { box: 'bg-owed-muted', icon: 'owedStrong' },
  plain: { box: 'bg-well', icon: 'foreground' },
} as const;
export type Tint = keyof typeof TINT;

/** An icon in a soft circle of its colour. */
export function IconCircle({ icon, tint, large }: { icon: IconName; tint: Tint; large?: boolean }) {
  return (
    <View
      className={cn(
        'items-center justify-center rounded-full',
        large ? 'h-15.5 w-15.5' : 'h-10 w-10',
        TINT[tint].box
      )}
    >
      <Icon name={icon} size={large ? '3xl' : 'xl'} color={TINT[tint].icon} />
    </View>
  );
}
