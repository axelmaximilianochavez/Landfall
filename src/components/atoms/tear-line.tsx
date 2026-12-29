import { View } from 'react-native';
import Svg, { Line } from 'react-native-svg';

import { cn } from '@/lib/utils';
import { useColors } from '@/theme';

/** Where the stub of a ticket tears off, with a half circle cut out at each end. For ink cards. */
export function TearLine({ vertical }: { vertical?: boolean }) {
  const colors = useColors();
  const hole = 'bg-background';
  const end = vertical ? { x2: 1, y1: 0, y2: '100%' } : { x2: '100%', y1: 1, y2: 1 };
  return (
    <View className={cn('items-center', vertical ? 'w-4.5' : 'my-3 h-5 flex-row')}>
      <View className={cn(hole, vertical ? 'h-2.25 w-4.5 rounded-b-full' : 'h-5 w-2.5 rounded-r-full')} />
      <View className={cn('flex-1', vertical ? 'py-1.5' : 'px-2')}>
        <Svg width={vertical ? 2 : '100%'} height={vertical ? '100%' : 2}>
          <Line x1={vertical ? 1 : 0} {...end} stroke={colors.inkLine} strokeWidth={2} strokeDasharray="5 4" />
        </Svg>
      </View>
      <View className={cn(hole, vertical ? 'h-2.25 w-4.5 rounded-t-full' : 'h-5 w-2.5 rounded-l-full')} />
    </View>
  );
}
