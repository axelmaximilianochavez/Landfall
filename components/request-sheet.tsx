import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';

import { PersonAvatar } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SendOption, WHATSAPP_GREEN } from '@/components/ui/send-option';
import { Text } from '@/components/ui/text';
import type { Person } from '@/db/schema';
import { askToPay, type AskResult } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';
import { initialOfPerson } from '@/lib/person';
import { useColors } from '@/lib/theme';

/** Why the notification did not go out. */
const NOT_SENT = {
  no_phone: '{name} has notifications turned off. You can send it with WhatsApp.',
  too_soon: 'You already asked {name} in the last 24 hours. You can still use WhatsApp.',
} as const satisfies Record<Exclude<AskResult, 'sent'>, string>;

/**
 * Asks someone on the trip to pay you back, with your own message.
 * As a notification on their phone when they have joined the trip, or with
 * WhatsApp, where you pick the chat.
 */
export function RequestSheet({
  tripId,
  visible,
  person,
  personIndex,
  name,
  amount,
  tripTitle,
  onClose,
}: {
  tripId: string;
  visible: boolean;
  person?: Person;
  personIndex: number;
  name: string;
  /** Already formatted, like '¥59,280'. */
  amount: string;
  tripTitle: string;
  onClose: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const draft = t(
    'Hi {name}, for {trip} you owe me {amount}. Can you send it when you have a moment? Thanks!',
    { name, trip: tripTitle, amount }
  );
  const [message, setMessage] = useState(draft);
  const joined = !!person?.userId;
  const [notify, setNotify] = useState(joined);
  const [whatsApp, setWhatsApp] = useState(!joined);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  // The notification is out. WhatsApp may still come after it.
  const [sent, setSent] = useState(false);

  const text = message.trim();
  const canSend = (notify || whatsApp) && text.length > 0 && !sending;

  const sendNotification = async (payerId: string) => {
    setSending(true);
    try {
      const result = await askToPay(tripId, payerId, text);
      if (result === 'sent') {
        setSent(true);
        return true;
      }
      setProblem(t(NOT_SENT[result], { name }));
      setNotify(false);
      setWhatsApp(true);
    } catch (error) {
      setProblem((error as Error).message);
    } finally {
      setSending(false);
    }
    return false;
  };

  const send = async () => {
    setProblem(null);
    if (notify && !sent && person && !(await sendNotification(person.id))) return;
    if (!whatsApp) return;
    try {
      // No phone numbers yet, so WhatsApp asks which chat to send it to.
      await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
      onClose();
    } catch {
      setProblem(t("Couldn't open WhatsApp. Check that it's installed."));
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      // Reset on open, so the last person's message never shows.
      onShow={() => {
        setMessage(draft);
        setNotify(joined);
        setWhatsApp(!joined);
        setProblem(null);
        setSent(false);
      }}
      statusBarTranslucent
    >
      <Pressable onPress={onClose} className="flex-1 justify-end">
        <View style={StyleSheet.absoluteFill} className="bg-scrim/40" />
        <KeyboardAvoidingView behavior="padding">
          <Pressable
            onPress={() => {}}
            className="bg-background gap-4 rounded-t-4xl px-5 pb-8 pt-3"
          >
            <View className="bg-input h-1 w-[38px] self-center rounded-full" />

            <View className="flex-row items-center gap-3">
              <PersonAvatar
                index={personIndex}
                initial={person ? initialOfPerson(person) : '?'}
                photo={person?.avatarUri}
                size={44}
                fontSize={17}
              />
              <View className="flex-1 gap-[2px]">
                <Text variant="h2" className="text-[21px]" numberOfLines={1}>
                  {t('Ask {name} for {amount}', { name, amount })}
                </Text>
                <Text variant="bodySm" className="text-muted-foreground" numberOfLines={1}>
                  {tripTitle}
                </Text>
              </View>
            </View>

            <View className="gap-[7px]">
              <Text variant="label">{t('Message')}</Text>
              <Input
                value={message}
                onChangeText={setMessage}
                multiline
                maxLength={300}
                editable={!sent}
                className="min-h-[88px] py-3"
                textAlignVertical="top"
              />
            </View>

            <View className="gap-[7px]">
              <Text variant="label">{t('Send with')}</Text>
              <View className="bg-card overflow-hidden rounded-lg">
                <SendOption
                  icon={
                    <MaterialCommunityIcons name="bell-ring-outline" size={19} color={colors.foreground} />
                  }
                  iconClassName="bg-well"
                  title={t('Landfall notification')}
                  caption={
                    sent
                      ? t('Sent to {name}.', { name })
                      : joined
                        ? t('{name} gets it on their phone.', { name })
                        : t('{name} has not joined with the app yet.', { name })
                  }
                  checked={notify}
                  locked={!joined || sent}
                  onPress={() => setNotify((on) => !on)}
                />
                <SendOption
                  icon={<MaterialCommunityIcons name="whatsapp" size={21} color={WHATSAPP_GREEN} />}
                  iconClassName="bg-settled-muted"
                  title="WhatsApp"
                  caption={t('Opens WhatsApp with this message. You pick the chat.')}
                  checked={whatsApp}
                  onPress={() => setWhatsApp((on) => !on)}
                  divider
                />
              </View>
              {problem ? (
                <Text variant="caption" className="text-owed-strong">
                  {problem}
                </Text>
              ) : null}
            </View>

            {sent && !whatsApp ? (
              <Button size="block" onPress={onClose}>
                <Text>{t('Done')}</Text>
              </Button>
            ) : (
              <Button size="block" disabled={!canSend} onPress={send}>
                <Text>{sending ? t('Sending…') : t('Send request')}</Text>
              </Button>
            )}
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
