import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { SendOption, WHATSAPP_GREEN } from '@/components/ui/send-option';
import { Text } from '@/components/ui/text';
import type { Person } from '@/db/schema';
import { getInvite } from '@/db/sync/invites';
import { savedInvite } from '@/db/sync/saved-invites';
import { useT } from '@/lib/i18n';
import { inviteMessage, inviteTitle } from '@/lib/invite';
import { displayNameOf } from '@/lib/person';
import { useColors } from '@/lib/theme';

type Via = 'whatsapp' | 'email';

/**
 * Sends someone already on the trip (by name) the invite link, on WhatsApp
 * or by email. Both open the other app with the message ready; nothing is
 * sent by Landfall itself. `onSent` gets the email, or null for WhatsApp.
 */
export function PersonSheet({
  visible,
  person,
  tripId,
  tripTitle,
  onSent,
  onCancel,
}: {
  visible: boolean;
  person?: Person;
  tripId: string;
  tripTitle: string;
  onSent: (email: string | null) => void;
  onCancel: () => void;
}) {
  const t = useT();
  const colors = useColors();
  const [via, setVia] = useState<Via>('whatsapp');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const name = person ? displayNameOf(person) : '';
  const trimmedEmail = email.trim();
  // A crude check on purpose: rejecting valid-but-unusual addresses is worse
  // than letting a typo through.
  const canSend = !busy && (via === 'whatsapp' || /\S+@\S+\.\S+/.test(trimmedEmail));

  const send = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const token = savedInvite(tripId) ?? (await getInvite(tripId));
      const message = `${t('Hi {name}!', { name })} ${inviteMessage(t, tripTitle, token)}`;
      const subject = inviteTitle(t, tripTitle);
      const url =
        via === 'whatsapp'
          ? `https://wa.me/?text=${encodeURIComponent(message)}`
          : `mailto:${trimmedEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`;
      try {
        await Linking.openURL(url);
      } catch {
        throw new Error(
          via === 'whatsapp'
            ? t("Couldn't open WhatsApp. Check that it's installed.")
            : t("Couldn't open an email app.")
        );
      }
      onSent(via === 'email' ? trimmedEmail : null);
    } catch (e) {
      setProblem(e instanceof Error ? e.message : t('Could not get the link.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      // Reset on open rather than in an effect, so the previous person's
      // details never flash and the React Compiler stays happy.
      onShow={() => {
        setVia(person?.email ? 'email' : 'whatsapp');
        setEmail(person?.email ?? '');
        setBusy(false);
        setProblem(null);
      }}
      statusBarTranslucent
    >
      <Pressable onPress={onCancel} className="flex-1 justify-end">
        <View style={StyleSheet.absoluteFill} className="bg-scrim/40" />
        <KeyboardAvoidingView behavior="padding">
          <Pressable onPress={() => {}} className="bg-background gap-4 rounded-t-4xl px-5 pb-8 pt-3">
            <View className="bg-input h-1 w-[38px] self-center rounded-full" />

            <View className="gap-[4px]">
              <Text variant="h2" className="text-[22px]">
                {t('Invite {name}', { name })}
              </Text>
              <Text variant="bodySm" className="text-muted-foreground">
                {t('They get a link to join this event.')}
              </Text>
            </View>

            <View className="gap-[7px]">
              <Text variant="label">{t('Send with')}</Text>
              <View className="bg-card overflow-hidden rounded-lg">
                <SendOption
                  icon={<MaterialCommunityIcons name="whatsapp" size={21} color={WHATSAPP_GREEN} />}
                  iconClassName="bg-settled-muted"
                  title="WhatsApp"
                  caption={t('Opens WhatsApp with the link. You pick the chat.')}
                  checked={via === 'whatsapp'}
                  radio
                  onPress={() => setVia('whatsapp')}
                />
                <SendOption
                  icon={<MaterialCommunityIcons name="email-outline" size={20} color={colors.foreground} />}
                  iconClassName="bg-well"
                  title={t('Email')}
                  caption={t('Opens your email app with the link.')}
                  checked={via === 'email'}
                  radio
                  onPress={() => setVia('email')}
                  divider
                />
              </View>
            </View>

            {via === 'email' ? (
              <View className="gap-[7px]">
                <Text variant="label">{t('Email')}</Text>
                <Input
                  value={email}
                  onChangeText={setEmail}
                  placeholder="yuki@example.com"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoComplete="email"
                  returnKeyType="done"
                  onSubmitEditing={() => canSend && send()}
                />
              </View>
            ) : null}

            {problem ? (
              <Text variant="caption" className="text-owed-strong">
                {problem}
              </Text>
            ) : null}

            <Button size="block" disabled={!canSend} onPress={send}>
              <Text>
                {busy ? t('Getting the link…') : via === 'whatsapp' ? t('Open WhatsApp') : t('Open email')}
              </Text>
            </Button>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
