import { useState } from 'react';
import { Linking } from 'react-native';

import { Toggle } from '@/components/atoms/toggle';
import { Row } from '@/components/molecules/rows';
import { useNotificationsBlocked } from '@/hooks/use-notifications-blocked';
import { setFriendAlerts } from '@/lib/friend-alerts';
import { useT } from '@/lib/i18n';

/** The switch for "Ana updated Lisbon". Tap the row when Android blocks it. */
export function FriendAlertsRow({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const t = useT();
  const [blocked, setBlocked] = useNotificationsBlocked();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const change = (next: boolean) => {
    onChange(next);
    setBusy(true);
    setFailed(false);
    setFriendAlerts(next)
      .then((result) => setBlocked(result === 'blocked'))
      .catch(() => setFailed(true))
      .finally(() => setBusy(false));
  };

  let caption = t('New people, changes and payments in shared events');
  if (on && blocked) caption = t('Your phone blocks these. Tap to open its settings');
  else if (failed) {
    caption = on
      ? t('Could not turn this on yet. Landfall will try again')
      : t('Could not turn this off yet. Landfall will try again');
  }

  return (
    <Row
      icon="account-multiple-outline"
      tint="transit"
      label={t("Friends' changes")}
      caption={caption}
      onPress={on && blocked ? () => Linking.openSettings() : undefined}
      right={<Toggle on={on && !blocked} disabled={busy} label={t("Friends' changes")} onChange={change} />}
    />
  );
}
