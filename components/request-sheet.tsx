import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useState } from 'react';
import { KeyboardAvoidingView, Linking, Modal, Pressable, StyleSheet, View } from 'react-native';

import { PersonAvatar } from '@/components/ui/avatar-stack';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import type { Person } from '@/db/schema';
import { initialOfPerson } from '@/lib/person';
import { cn } from '@/lib/utils';

const WHATSAPP_GREEN = '#25D366';

/**
 * Asks someone on the trip to pay you back.
 *
 * WhatsApp works now: it opens WhatsApp with the message and you pick the
 * chat. The app notification needs accounts and a server, so it is only
 * shown for now. See docs/backend-todo.md.
 */
export function RequestSheet({
  visible,
  person,
  personIndex,
  name,
  amount,
  tripTitle,
  onClose,
}: {
  visible: boolean;
  person?: Person;
  personIndex: number;
  name: string;
  /** Already formatted, like '¥59,280'. */
  amount: string;
  tripTitle: string;
  onClose: () => void;
}) {
  const draft = `Hi ${name}, for ${tripTitle} you owe me ${amount}. Can you send it when you have a moment? Thanks!`;
  const [message, setMessage] = useState(draft);
  const [whatsApp, setWhatsApp] = useState(true);
  const [problem, setProblem] = useState<string | null>(null);

  const text = message.trim();
  const canSend = whatsApp && text.length > 0;

  const send = async () => {
    try {
      // No phone numbers yet, so WhatsApp asks which chat to send it to.
      await Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`);
      onClose();
    } catch {
      setProblem("Couldn't open WhatsApp. Check that it's installed.");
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
        setWhatsApp(true);
        setProblem(null);
      }}
      statusBarTranslucent
    >
      <Pressable onPress={onClose} className="flex-1 justify-end">
        <View style={StyleSheet.absoluteFill} className="bg-foreground/40" />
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
                  Ask {name} for {amount}
                </Text>
                <Text variant="bodySm" className="text-muted-foreground" numberOfLines={1}>
                  {tripTitle}
                </Text>
              </View>
            </View>

            <View className="gap-[7px]">
              <Text variant="label">Message</Text>
              <Input
                value={message}
                onChangeText={setMessage}
                multiline
                className="min-h-[88px] py-3"
                textAlignVertical="top"
              />
            </View>

            <View className="gap-[7px]">
              <Text variant="label">Send with</Text>
              <View className="bg-card overflow-hidden rounded-lg">
                <Option
                  icon={
                    <MaterialCommunityIcons name="bell-ring-outline" size={19} color="#14161A" />
                  }
                  iconClassName="bg-well"
                  title="Landfall notification"
                  caption={`${name} gets it on their phone.`}
                  badge="Soon"
                  checked
                  locked
                />
                <Option
                  icon={<MaterialCommunityIcons name="whatsapp" size={21} color={WHATSAPP_GREEN} />}
                  iconClassName="bg-settled-muted"
                  title="WhatsApp"
                  caption="Opens WhatsApp with this message. You pick the chat."
                  checked={whatsApp}
                  onPress={() => setWhatsApp((on) => !on)}
                  divider
                />
              </View>
              {!whatsApp ? (
                <Text variant="caption">
                  Notifications come when Landfall has accounts. Turn on WhatsApp to send it now.
                </Text>
              ) : null}
              {problem ? (
                <Text variant="caption" className="text-owed-strong">
                  {problem}
                </Text>
              ) : null}
            </View>

            <Button size="block" disabled={!canSend} onPress={send}>
              <Text>Send request</Text>
            </Button>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

/** One way to send: icon, title, caption and a tick box. `locked` can't be changed. */
function Option({
  icon,
  iconClassName,
  title,
  caption,
  badge,
  checked,
  locked,
  onPress,
  divider,
}: {
  icon: React.ReactNode;
  iconClassName: string;
  title: string;
  caption: string;
  badge?: string;
  checked: boolean;
  locked?: boolean;
  onPress?: () => void;
  divider?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={locked}
      accessibilityRole="checkbox"
      accessibilityState={{ checked, disabled: locked }}
      className={cn(
        'flex-row items-center gap-3 px-4 py-[12px] active:opacity-70',
        divider && 'border-border border-t'
      )}
    >
      <View
        className={cn(
          'h-[38px] w-[38px] items-center justify-center rounded-[11px]',
          iconClassName
        )}
      >
        {icon}
      </View>
      <View className="flex-1 gap-[2px]">
        <View className="flex-row items-center gap-2">
          <Text variant="body" className="text-[15px]">
            {title}
          </Text>
          {badge ? <Badge label={badge} variant="transit" className="px-[8px] py-[3px]" /> : null}
        </View>
        <Text variant="caption">{caption}</Text>
      </View>
      <Checkbox checked={checked} className={cn(locked && 'opacity-40')} />
    </Pressable>
  );
}
