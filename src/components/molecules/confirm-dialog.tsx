import { BlurView } from 'expo-blur';
import { Keyboard, Modal, Platform, Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from '@/components/atoms/icon';
import { IconCircle } from '@/components/atoms/icon-circle';
import { Text } from '@/components/atoms/text';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';
import { useColors } from '@/theme';
import { SHADOW } from '@/theme/tokens';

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
  icon = action === 'delete' ? 'ant:delete' : 'ant:edit',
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
  icon?: IconName;
  title: string;
  message?: string;
  /** Who else this affects, in its own box. See TripConfirm. */
  note?: string | null;
  /** Leave it out for a message with only a button to close it. */
  confirmLabel?: string;
  cancelLabel?: string;
  onConfirm?: () => void;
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
          className="bg-background w-full max-w-dialog overflow-hidden rounded-4xl"
          style={{ shadowColor: colors.scrim, ...SHADOW.dialog }}
        >
          <View className="items-center gap-3 px-6 pb-5 pt-7">
            <IconCircle large icon={icon} tint={deleting ? 'owed' : 'transit'} />
            <Text variant="dialog" className="text-center">
              {title}
            </Text>
            {message ? (
              <Text variant="body" className="text-muted-foreground text-center">
                {message}
              </Text>
            ) : null}
            {note ? (
              <View className="bg-well w-full flex-row items-center gap-3 rounded-lg px-4 py-3">
                <Icon name="account-group-outline" />
                <Text variant="bodySm" className="flex-1">
                  {note}
                </Text>
              </View>
            ) : null}
          </View>

          {confirmLabel && onConfirm ? (
            <DialogButton
              label={confirmLabel}
              className={deleting ? 'text-owed-strong' : 'text-transit-strong'}
              onPress={onConfirm}
            />
          ) : null}
          <DialogButton label={cancelLabel ?? t('Keep it')} onPress={onCancel} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function DialogButton({ label, className, onPress }: { label: string; className?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="border-border items-center border-t py-3.75 active:opacity-60"
    >
      <Text className={cn('font-body-semibold text-lg', className)}>{label}</Text>
    </Pressable>
  );
}
