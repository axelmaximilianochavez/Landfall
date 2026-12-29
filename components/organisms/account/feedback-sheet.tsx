import { useState } from 'react';

import { Button } from '@/components/atoms/button';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { Sheet, SheetTitle } from '@/components/molecules/sheet';
import { messageOf } from '@/lib/error';
import { FEEDBACK_MAX, sendFeedback } from '@/lib/feedback';
import { useT } from '@/lib/i18n';

/** Write to the people who make Landfall. A text you did not send yet stays. */
export function FeedbackSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const text = message.trim();

  const send = async () => {
    setSending(true);
    setProblem(null);
    try {
      await sendFeedback(text);
      setMessage('');
      setSent(true);
    } catch (error) {
      setProblem(messageOf(error));
    } finally {
      setSending(false);
    }
  };

  return (
    <Sheet
      visible={visible}
      onClose={onClose}
      onShow={() => {
        setSent(false);
        setProblem(null);
      }}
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
          {problem ? <Text variant="error">{problem}</Text> : null}
          <Button size="block" disabled={!text || sending} onPress={send}>
            <Text>{sending ? t('Sending…') : t('Send')}</Text>
          </Button>
        </>
      )}
    </Sheet>
  );
}
