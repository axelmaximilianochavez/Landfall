import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { Text } from '@/components/atoms/text';
import { cn } from '@/lib/utils';

/** The part of the card you can pull: the bar and the title. */
const GRAB_HEIGHT = 64;
/** A pull this long always closes the card, however tall it is. */
const LONG_PULL = 160;

type CardProps = {
  onClose: () => void;
  /** It cannot be closed now, for example while it is working. */
  locked?: boolean;
  /** How dark the screen behind gets. */
  scrimClassName?: string;
  children: ReactNode;
};

/**
 * A card that comes up from the bottom, above the keyboard. Pull it down by
 * its bar, or tap outside, to close it. Every sheet in the app uses this one.
 */
export function Sheet({
  visible,
  onShow,
  onBack,
  over,
  ...card
}: CardProps & {
  visible: boolean;
  /** Reset the fields here rather than in an effect, so old text never flashes. */
  onShow?: () => void;
  /** Android's back button. Same as `onClose` if left out. */
  onBack?: () => void;
  /** Drawn on top of the sheet, for example a photo in full screen. */
  over?: ReactNode;
}) {
  const back = onBack ?? card.onClose;
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={() => {
        if (!card.locked) back();
      }}
      onShow={onShow}
      statusBarTranslucent
    >
      <Card {...card} />
      {over}
    </Modal>
  );
}

/** The first thing in a sheet. */
export function SheetTitle({ title, message }: { title: string; message?: string }) {
  return (
    <View className="gap-1">
      <Text variant="sheet" numberOfLines={2}>
        {title}
      </Text>
      {message ? <Text variant="muted">{message}</Text> : null}
    </View>
  );
}

/** Inside the modal, so it starts in its place each time the sheet opens. */
function Card({ onClose, locked = false, scrimClassName, children }: CardProps) {
  const down = useSharedValue(0);
  const height = useSharedValue(1);

  const pull = Gesture.Pan()
    .enabled(!locked)
    .hitSlop({ top: 0, height: GRAB_HEIGHT })
    // Only a pull down, so taps still work.
    .activeOffsetY(8)
    .failOffsetY(-8)
    .onUpdate(({ translationY }) => down.set(Math.max(0, translationY)))
    .onEnd(({ translationY, velocityY }, finished) => {
      // A short, fast flick counts as a long pull.
      const reach = translationY + velocityY * 0.2;
      if (!finished || reach < Math.min(height.get() / 3, LONG_PULL)) {
        down.set(withTiming(0, { duration: 180 }));
        return;
      }
      down.set(
        withTiming(height.get(), { duration: 180 }, (done) => {
          if (done) scheduleOnRN(onClose);
        })
      );
    });

  const place = useAnimatedStyle(() => ({ transform: [{ translateY: down.get() }] }));
  const fade = useAnimatedStyle(() => ({ opacity: Math.max(0, 1 - down.get() / height.get()) }));

  return (
    // A modal is its own window on Android, so gestures need their own root.
    <GestureHandlerRootView style={{ flex: 1 }}>
      <Pressable onPress={locked ? undefined : onClose} className="flex-1 justify-end">
        <Animated.View style={[StyleSheet.absoluteFill, fade]}>
          <View className={cn('bg-scrim/40 flex-1', scrimClassName)} />
        </Animated.View>
        <KeyboardAvoidingView behavior="padding">
          <GestureDetector gesture={pull}>
            <Animated.View
              style={place}
              onLayout={({ nativeEvent }) => height.set(nativeEvent.layout.height)}
            >
              <Pressable
                onPress={() => {}}
                className="bg-background gap-4 rounded-t-4xl px-5 pb-8 pt-3"
              >
                <View className="bg-input h-1 w-9.5 self-center rounded-full" />
                {children}
              </Pressable>
            </Animated.View>
          </GestureDetector>
        </KeyboardAvoidingView>
      </Pressable>
    </GestureHandlerRootView>
  );
}
