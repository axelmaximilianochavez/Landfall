import { useState } from 'react';
import { View } from 'react-native';

import { useAskToPay } from '@/api/ask-to-pay/ask-to-pay';
import type { AskResult } from '@/api/ask-to-pay/ask-to-pay-types';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { Field, TextField } from '@/components/molecules/field';
import { ListCard } from '@/components/molecules/list-card';
import { PersonAvatar } from '@/components/molecules/person-avatar';
import { SendOption } from '@/components/molecules/send-option';
import { Sheet, SheetTitle } from '@/components/molecules/sheet';
import { SubmitButton } from '@/components/molecules/submit-button';
import type { FullTrip } from '@/db/queries/trip';
import { messageOf } from '@/lib/error';
import { useT } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { nameOrYou } from '@/lib/person';
import { openWhatsApp } from '@/lib/send';
import type { Transfer } from '@/lib/settle';

/** Why the notification did not go out. */
const NOT_SENT = {
  no_phone: '{name} has notifications turned off. You can send it with WhatsApp.',
  too_soon: 'You already asked {name} in the last 24 hours. You can still use WhatsApp.',
} as const satisfies Record<Exclude<AskResult, 'sent'>, string>;

/**
 * Asks someone on the event to pay you back, with your own message.
 * As a notification on their phone when they have joined, or with WhatsApp,
 * where you pick the chat.
 */
export function RequestSheet({
  trip,
  transfer,
  onClose,
}: {
  trip: FullTrip;
  /** The payment to ask for. null: closed. */
  transfer: Transfer | null;
  onClose: () => void;
}) {
  const t = useT();
  const index = trip.people.findIndex((other) => other.id === transfer?.fromPersonId);
  const person = trip.people[index];
  const name = transfer ? nameOrYou(t, person) : '';
  const amount = transfer ? formatMoney(transfer.amountMinor, trip.baseCurrency) : '';
  const joined = !!person?.userId;
  const draft = t('Hi {name}, for {trip} you owe me {amount}. Can you send it when you have a moment? Thanks!', {
    name,
    trip: trip.title,
    amount,
  });

  const [message, setMessage] = useState(draft);
  const [notify, setNotify] = useState(joined);
  const [whatsApp, setWhatsApp] = useState(!joined);
  const [problem, setProblem] = useState<string | null>(null);
  const { mutateAsync: askToPay, isPending: sending } = useAskToPay();
  // The notification is out. WhatsApp may still come after it.
  const [sent, setSent] = useState(false);
  const text = message.trim();
  let missing: string | null = null;
  if (!text) missing = t('Write a message.');
  else if (!notify && !whatsApp) missing = t('Pick how to send it.');

  const sendNotification = async (payerId: string) => {
    try {
      const result = await askToPay({ tripId: trip.id, payerId, message: text });
      if (result === 'sent') {
        setSent(true);
        return true;
      }
      setProblem(t(NOT_SENT[result], { name }));
      setNotify(false);
      setWhatsApp(true);
    } catch (error) {
      setProblem(messageOf(error));
    }
    return false;
  };

  const send = async () => {
    setProblem(null);
    if (notify && !sent && person && !(await sendNotification(person.id))) return;
    if (!whatsApp) return;
    try {
      await openWhatsApp(t, text);
      onClose();
    } catch (error) {
      setProblem(messageOf(error));
    }
  };

  return (
    <Sheet
      visible={transfer !== null}
      onClose={onClose}
      // Reset on open, so the last person's message never shows.
      onShow={() => {
        setMessage(draft);
        setNotify(joined);
        setWhatsApp(!joined);
        setProblem(null);
        setSent(false);
      }}
    >
      <View className="flex-row items-center gap-3">
        <PersonAvatar person={person} index={index} size="lg" />
        <View className="flex-1">
          <SheetTitle title={t('Ask {name} for {amount}', { name, amount })} message={trip.title} />
        </View>
      </View>

      <TextField
        label={t('Message')}
        value={message}
        onChangeText={setMessage}
        multiline
        className="min-h-24"
        maxLength={300}
        editable={!sent}
      />

      <Field label={t('Send with')}>
        <ListCard>
          <SendOption
            via="notification"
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
            via="whatsapp"
            caption={t('Opens WhatsApp with this message. You pick the chat.')}
            checked={whatsApp}
            onPress={() => setWhatsApp((on) => !on)}
          />
        </ListCard>
        {problem ? <Text variant="error">{problem}</Text> : null}
      </Field>

      {sent && !whatsApp ? (
        <Button size="block" onPress={onClose}>
          <Text>{t('Done')}</Text>
        </Button>
      ) : (
        <SubmitButton
          label={sending ? t('Sending…') : t('Send request')}
          missing={missing}
          busy={sending}
          onPress={send}
        />
      )}
    </Sheet>
  );
}
