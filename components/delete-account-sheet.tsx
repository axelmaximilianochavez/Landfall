import { useState } from 'react';
import { Pressable } from 'react-native';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Row, Rows } from '@/components/ui/rows';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import { useTrips } from '@/db/queries/trips';
import { deleteAccount, restartApp } from '@/lib/delete-account';
import { plural, useT } from '@/lib/i18n';
import { friendsOn } from '@/lib/trip-friends';

/** Says what goes and what stays, then deletes the account. */
export function DeleteAccountSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const t = useT();
  const trips = useTrips().data;
  const shared = trips.filter((trip) => friendsOn(trip.people).length > 0).length;
  const alone = trips.length - shared;
  const [sure, setSure] = useState(false);
  const [step, setStep] = useState<'ask' | 'deleting' | 'deleted'>('ask');
  const [problem, setProblem] = useState<string | null>(null);

  const confirm = async () => {
    setStep('deleting');
    setProblem(null);
    try {
      await deleteAccount();
      setStep('deleted');
    } catch (error) {
      setProblem((error as Error).message);
      setStep('ask');
    }
  };

  if (step === 'deleted') {
    return (
      <Sheet visible={visible} onClose={restartApp}>
        <Text variant="h2" className="text-[22px]">
          {t('Your account is deleted')}
        </Text>
        <Text variant="bodySm" className="text-muted-foreground">
          {t('Thank you for using Landfall. You can come back any time.')}
        </Text>
        <Button size="block" onPress={restartApp}>
          <Text>{t('Done')}</Text>
        </Button>
      </Sheet>
    );
  }

  const deleting = step === 'deleting';
  return (
    <Sheet
      visible={visible}
      // Too late to stop it.
      locked={deleting}
      onClose={onClose}
      onShow={() => {
        setSure(false);
        setProblem(null);
      }}
    >
      <Text variant="h2" className="text-[22px]">
        {t('Delete your account?')}
      </Text>
      <Rows>
        <Row
          icon="trash-can-outline"
          tint="owed"
          label={t('Goes away')}
          caption={
            alone
              ? plural(
                  t,
                  alone,
                  'Your account, and 1 event that nobody else joined.',
                  'Your account, and {n} events that nobody else joined.'
                )
              : t('Your account and your details.')
          }
        />
        {shared ? (
          <Row
            icon="account-group-outline"
            tint="transit"
            label={t('Stays for your friends')}
            caption={plural(
              t,
              shared,
              '1 event you share, with your name and costs. If you created it, the friend who joined first takes over.',
              '{n} events you share, with your name and costs. The friend who joined first takes over the ones you created.'
            )}
          />
        ) : null}
        <Row
          icon="cellphone"
          tint="stay"
          label={t('On this phone')}
          caption={t('Everything in Landfall is removed. Pictures in your gallery stay.')}
        />
      </Rows>

      <Pressable
        onPress={() => setSure(!sure)}
        disabled={deleting}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: sure }}
        className="flex-row items-center gap-3 py-1 active:opacity-70"
      >
        <Checkbox checked={sure} />
        <Text variant="body" className="flex-1">
          {t('I understand that this cannot be undone')}
        </Text>
      </Pressable>

      {problem ? (
        <Text variant="caption" className="text-owed-strong">
          {problem}
        </Text>
      ) : null}
      <Button variant="destructive" size="block" disabled={!sure || deleting} onPress={confirm}>
        <Text>{deleting ? t('Deleting…') : t('Delete my account')}</Text>
      </Button>
    </Sheet>
  );
}
