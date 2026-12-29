import { useState } from 'react';

import { getInvite } from '@/api/invites/invites';
import { Text } from '@/components/atoms/text';
import { Field, TextField } from '@/components/molecules/field';
import { ListCard } from '@/components/molecules/list-card';
import { SendOption } from '@/components/molecules/send-option';
import { Sheet, SheetTitle } from '@/components/molecules/sheet';
import { SubmitButton } from '@/components/molecules/submit-button';
import type { Person } from '@/db/schema';
import { savedInvite } from '@/db/sync/saved-invites';
import { messageOf } from '@/lib/error';
import { useT } from '@/lib/i18n';
import { inviteMessage, inviteTitle } from '@/lib/invite';
import { displayNameOf } from '@/lib/person';
import { openEmail, openWhatsApp } from '@/lib/send';

/**
 * Sends someone already on the event (by name) the invite link, on WhatsApp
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
  const [via, setVia] = useState<'whatsapp' | 'email'>('whatsapp');
  const [typedEmail, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const name = person ? displayNameOf(person) : '';
  const byEmail = via === 'email';
  const email = typedEmail.trim();
  // A crude check on purpose: rejecting valid-but-unusual addresses is worse
  // than letting a typo through.
  const missing = byEmail && !/\S+@\S+\.\S+/.test(email) ? t('Add a full email address.') : null;

  const send = async () => {
    setBusy(true);
    setProblem(null);
    try {
      const token = savedInvite(tripId) ?? (await getInvite(tripId));
      const message = `${t('Hi {name}!', { name })} ${inviteMessage(t, tripTitle, token)}`;
      if (byEmail) await openEmail(t, email, inviteTitle(t, tripTitle), message);
      else await openWhatsApp(t, message);
      onSent(byEmail ? email : null);
    } catch (error) {
      setProblem(messageOf(error, t('Could not get the link.')));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onCancel}
      // Reset on open rather than in an effect, so the previous person's
      // details never flash and the React Compiler stays happy.
      onShow={() => {
        setVia(person?.email ? 'email' : 'whatsapp');
        setEmail(person?.email ?? '');
        setBusy(false);
        setProblem(null);
      }}
    >
      <SheetTitle title={t('Invite {name}', { name })} message={t('They get a link to join this event.')} />

      <Field label={t('Send with')}>
        <ListCard>
          <SendOption
            via="whatsapp"
            caption={t('Opens WhatsApp with the link. You pick the chat.')}
            checked={!byEmail}
            radio
            onPress={() => setVia('whatsapp')}
          />
          <SendOption
            via="email"
            caption={t('Opens your email app with the link.')}
            checked={byEmail}
            radio
            onPress={() => setVia('email')}
          />
        </ListCard>
      </Field>

      {byEmail ? (
        <TextField
          label={t('Email')}
          value={typedEmail}
          onChangeText={setEmail}
          placeholder="yuki@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          returnKeyType="done"
          onSubmitEditing={() => !missing && !busy && send()}
        />
      ) : null}

      {problem ? <Text variant="error">{problem}</Text> : null}

      <SubmitButton
        label={busy ? t('Getting the link…') : byEmail ? t('Open email') : t('Open WhatsApp')}
        missing={missing}
        busy={busy}
        onPress={send}
      />
    </Sheet>
  );
}
