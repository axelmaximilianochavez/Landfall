import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Icon } from '@/components/atoms/icon';
import { StopNumber, StopText } from '@/components/organisms/trip/stop-row';
import { haptics } from '@/lib/haptics';
import { useT } from '@/lib/i18n';
import type { Stop } from '@/lib/stops';
import { useColors } from '@/theme';
import { RADIUS, SHADOW } from '@/theme/tokens';

/** Every row is this tall, with its space, so a position is also a number in the list. */
const ROW = 78;
const SPACE = 8;
const SPRING = { damping: 22, stiffness: 260 };

/** The stops as cards. Drag one by its lines to move it; tap it to edit. */
export function SortableStops({
  stops,
  onMove,
  onPress,
}: {
  stops: Stop[];
  onMove: (id: string, index: number) => void;
  onPress: (stop: Stop) => void;
}) {
  // Drawn in a fixed order and placed by number: a move never rebuilds a row.
  const rows = stops.map((stop, index) => ({ stop, index })).sort((a, b) => a.stop.id.localeCompare(b.stop.id));
  return (
    <View style={{ height: stops.length * ROW - SPACE }}>
      {rows.map(({ stop, index }) => (
        <SortableStop
          key={stop.id}
          stop={stop}
          index={index}
          count={stops.length}
          onMove={onMove}
          onPress={() => onPress(stop)}
        />
      ))}
    </View>
  );
}

function SortableStop({
  stop,
  index,
  count,
  onMove,
  onPress,
}: {
  stop: Stop;
  index: number;
  count: number;
  onMove: (id: string, index: number) => void;
  onPress: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const reduceMotion = useReducedMotion();
  const top = useSharedValue(index * ROW);
  const slot = useSharedValue(index);
  const from = useSharedValue(0);
  const held = useSharedValue(false);
  const lift = useSharedValue(0);

  useEffect(() => {
    if (held.get()) return;
    slot.set(index);
    top.set(reduceMotion ? index * ROW : withSpring(index * ROW, SPRING));
  }, [index, reduceMotion, held, slot, top]);

  const { id } = stop;
  const moved = (to: number) => {
    haptics.pick();
    onMove(id, to);
  };

  const drag = Gesture.Pan()
    // At once, before the page starts to scroll.
    .minDistance(1)
    .onStart(() => {
      held.set(true);
      from.set(top.get());
      lift.set(withTiming(1, { duration: 120 }));
    })
    .onUpdate(({ translationY }) => {
      const y = Math.min((count - 1) * ROW, Math.max(0, from.get() + translationY));
      top.set(y);
      const to = Math.round(y / ROW);
      if (to === slot.get()) return;
      slot.set(to);
      scheduleOnRN(moved, to);
    })
    .onFinalize(() => {
      if (!held.get()) return;
      held.set(false);
      lift.set(withTiming(0, { duration: 160 }));
      top.set(withSpring(slot.get() * ROW, SPRING));
    });

  const place = useAnimatedStyle(() => ({
    zIndex: lift.get() > 0 ? 1 : 0,
    transform: [{ translateY: top.get() }, { scale: 1 + 0.03 * lift.get() }],
    shadowOpacity: SHADOW.float.shadowOpacity * lift.get(),
    elevation: SHADOW.float.elevation * lift.get(),
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          left: 0,
          right: 0,
          height: ROW - SPACE,
          borderRadius: RADIUS.xl,
          backgroundColor: colors.card,
          shadowColor: colors.scrim,
          shadowRadius: SHADOW.float.shadowRadius,
          shadowOffset: SHADOW.float.shadowOffset,
        },
        place,
      ]}
    >
      <View className="h-full flex-row items-center">
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          className="h-full flex-1 flex-row items-center gap-4 pl-4 active:opacity-70"
        >
          <StopNumber index={index} last={index === count - 1} />
          <StopText stop={stop} numberOfLines={1} />
        </Pressable>
        <GestureDetector gesture={drag}>
          <View
            accessible
            accessibilityRole="adjustable"
            accessibilityLabel={t('Move {name}', { name: stop.name })}
            accessibilityValue={{ text: `${index + 1} / ${count}` }}
            accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
            onAccessibilityAction={({ nativeEvent }) => {
              const to = index + (nativeEvent.actionName === 'increment' ? 1 : -1);
              if (to >= 0 && to < count) onMove(id, to);
            }}
            className="h-full w-13 items-center justify-center"
          >
            <Icon name="menu" size="2xl" color="subtle" />
          </View>
        </GestureDetector>
      </View>
    </Animated.View>
  );
}
