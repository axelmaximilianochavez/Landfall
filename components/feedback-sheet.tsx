import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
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
      setProblem((error as Error).message);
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
      <View className="gap-[4px]">
        <Text variant="h2" className="text-[22px]">
          {t('Send feedback')}
        </Text>
        <Text variant="bodySm" className="text-muted-foreground">
          {sent
            ? t('Thank you! We got your message.')
            : t('Your email, phone model and app version go with it, so we can help and reply.')}
        </Text>
      </View>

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
            className="max-h-[220px] min-h-[120px] py-3"
            textAlignVertical="top"
          />
          {problem ? (
            <Text variant="caption" className="text-owed-strong">
              {problem}
            </Text>
          ) : null}
          <Button size="block" disabled={!text || sending} onPress={send}>
            <Text>{sending ? t('Sending…') : t('Send')}</Text>
          </Button>
        </>
      )}
    </Sheet>
  );
}
