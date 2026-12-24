import type { ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

/** A card that comes up from the bottom, above the keyboard. Tap outside to close it. */
export function Sheet({
  visible,
  onClose,
  onShow,
  children,
}: {
  visible: boolean;
  onClose: () => void;
  /** Reset the fields here rather than in an effect, so old text never flashes. */
  onShow?: () => void;
  children: ReactNode;
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={onShow}
      statusBarTranslucent
    >
      <Pressable onPress={onClose} className="flex-1 justify-end">
        <View style={StyleSheet.absoluteFill} className="bg-scrim/40" />
        <KeyboardAvoidingView behavior="padding">
          <Pressable onPress={() => {}} className="bg-background gap-4 rounded-t-4xl px-5 pb-8 pt-3">
            <View className="bg-input h-1 w-[38px] self-center rounded-full" />
            {children}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
