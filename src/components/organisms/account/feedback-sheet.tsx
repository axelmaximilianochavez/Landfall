import { useState } from 'react';

import { FEEDBACK_MAX, useSendFeedback } from '@/api/feedback/feedback';
import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { Sheet, SheetTitle } from '@/components/molecules/sheet';
import { SubmitButton } from '@/components/molecules/submit-button';
import { messageOf } from '@/lib/error';
import { useT } from '@/lib/i18n';

/** Write to the people who make Landfall. A text you did not send yet stays. */
export function FeedbackSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const [message, setMessage] = useState('');
  const { mutate, reset, isPending: sending, isSuccess: sent, error } = useSendFeedback();
  const text = message.trim();

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      // Still sending from before: wait, so it cannot go out twice.
      onShow={() => sending || reset()}
    >
      <SheetTitle
        title={t('Send feedback')}
        message={
          sent
            ? t('Thank you! We got your message.')
            : t('Your email, phone model and app version go with it, so we can help and reply.')
        }
      />

      {sent ? (
        <Button size="block" onPress={onClose}>
          <Text>{t('Done')}</Text>
        </Button>
      ) : (
        <>
          <Input
            value={message}
            onChangeText={setMessage}
            placeholder={t('What happened, or what would you like?')}
            accessibilityLabel={t('Message')}
            multiline
            maxLength={FEEDBACK_MAX}
            editable={!sending}
            className="max-h-56 min-h-32"
          />
          {error ? <Text variant="error">{messageOf(error)}</Text> : null}
          <SubmitButton
            label={sending ? t('Sending…') : t('Send')}
            missing={text ? null : t('Write a message.')}
            busy={sending}
            onPress={() => mutate(text, { onSuccess: () => setMessage('') })}
          />
        </>
      )}
    </Sheet>
  );
}
