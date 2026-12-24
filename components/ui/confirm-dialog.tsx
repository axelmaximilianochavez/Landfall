import { AntDesign, MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { useT } from '@/lib/i18n';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** 'delete' takes something away (red). 'change' saves an edit (blue). */
export type ConfirmAction = 'delete' | 'change';

/**
 * In-app confirmation, in place of the system Alert so it carries the app's
 * own type and colour.
 *
 * The action sits above the safe choice and is the only coloured thing on the
 * card, so the eye lands on what the button will actually do.
 */
export function ConfirmDialog({
  visible,
  action = 'delete',
  icon = action === 'delete' ? 'delete' : 'edit',
  title,
  message,
  note,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  onDismiss = onCancel,
}: {
  visible: boolean;
  action?: ConfirmAction;
  icon?: React.ComponentProps<typeof AntDesign>['name'];
  title: string;
  message?: string;
  /** Who else this affects, in its own box. See TripConfirm. */
  note?: string | null;
  confirmLabel: string;
  cancelLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Tapping outside, or Android's back. Same as `onCancel` if left out. */
  onDismiss?: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const deleting = action === 'delete';
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      // Else the keyboard comes back when this closes, and moves the buttons.
      onShow={() => Keyboard.dismiss()}
      // Android's hardware back must dismiss, not fall through to the screen.
      onRequestClose={onDismiss}
      statusBarTranslucent
    >
      {/* Tapping outside is always the safe outcome. */}
      <Pressable onPress={onDismiss} className="flex-1 items-center justify-center px-6">
        <BlurView
          intensity={18}
          tint="dark"
          // Android only does a real blur behind this flag; without it the
          // view falls back to a flat tint, which the dim below covers.
          experimentalBlurMethod={Platform.OS === 'android' ? 'dimezisBlurView' : undefined}
          style={StyleSheet.absoluteFill}
        />
        <View style={StyleSheet.absoluteFill} className="bg-scrim/35" />

        {/* Swallow presses on the card so it does not dismiss itself. */}
        <Pressable
          onPress={() => {}}
          className="bg-background w-full max-w-[360px] overflow-hidden rounded-4xl"
          style={{
            shadowColor: colors.scrim,
            shadowOpacity: 0.25,
            shadowRadius: 30,
            shadowOffset: { width: 0, height: 16 },
            elevation: 12,
          }}
        >
          <View className="items-center gap-3 px-6 pb-5 pt-7">
            <View
              className={cn(
                'h-[62px] w-[62px] items-center justify-center rounded-full',
                deleting ? 'bg-owed-muted' : 'bg-transit-muted'
              )}
            >
              <AntDesign
                name={icon}
                size={26}
                color={deleting ? colors.owedStrong : colors.transitStrong}
              />
            </View>
            <Text variant="h2" className="text-center text-[23px] leading-[27px]">
              {title}
            </Text>
            {message ? (
              <Text variant="body" className="text-muted-foreground text-center leading-[21px]">
                {message}
              </Text>
            ) : null}
            {note ? (
              <View className="bg-well w-full flex-row items-center gap-3 rounded-lg px-4 py-3">
                <MaterialCommunityIcons name="account-group-outline" size={20} color={colors.foreground} />
                <Text variant="bodySm" className="flex-1">
                  {note}
                </Text>
              </View>
            ) : null}
          </View>

          <View className="border-border border-t" />
          <Pressable onPress={onConfirm} accessibilityRole="button" className="items-center py-[15px] active:opacity-60">
            <Text
              className={cn(
                'font-body-semibold text-[17px]',
                deleting ? 'text-owed-strong' : 'text-transit-strong'
              )}
            >
              {confirmLabel}
            </Text>
          </Pressable>

          <View className="border-border border-t" />
          <Pressable onPress={onCancel} accessibilityRole="button" className="items-center py-[15px] active:opacity-60">
            <Text className="font-body-semibold text-foreground text-[17px]">{cancelLabel ?? t('Keep it')}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
