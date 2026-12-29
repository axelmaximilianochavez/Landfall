import { useState } from 'react';

import { LineIcon, type LineIconName } from '@/components/atoms/line-icon';
import { Text } from '@/components/atoms/text';
import { CurrencyList } from '@/components/molecules/currency-picker';
import { Row, Rows } from '@/components/molecules/rows';
import { Section } from '@/components/molecules/section';
import { TilePicker, type Tile } from '@/components/molecules/tile-picker';
import { FeedbackSheet } from '@/components/organisms/account/feedback-sheet';
import { FriendAlertsRow } from '@/components/organisms/account/friend-alerts-row';
import { Postcard } from '@/components/organisms/account/postcard';
import { HomeTabPage } from '@/components/templates/home-tab';
import { useSyncStatus } from '@/db/sync';
import { usePhotoSpace } from '@/db/sync/photo-space';
import { appVersion } from '@/lib/app-version';
import { currencyName } from '@/lib/currencies';
import { formatRelativeTime } from '@/lib/date';
import { plural, setLanguage, useT, type Label, type Language } from '@/lib/i18n';
import { openLink } from '@/lib/open-link';
import { formatSpace } from '@/lib/photo-limit';
import { privacyUrl } from '@/lib/privacy';
import { useProfile } from '@/lib/profile';
import { setTheme, useTheme, type Theme } from '@/theme';
import { ICON } from '@/theme/tokens';

const GREETING: Record<Language, { hello: string; line: string }> = {
  en: { hello: 'Hello', line: 'Where to next?' },
  ja: { hello: 'こんにちは', line: '次はどこへ行く？' },
  es: { hello: '¡Hola!', line: '¿A dónde vamos?' },
};

/** How far into the night the postcard is. Auto is dusk: both at once. */
const NIGHT: Record<Theme, number> = { light: 0, auto: 0.5, dark: 1 };

/** A letter as the picture of a tile. */
const letter = (text: string) =>
  function Letter(color: string) {
    return (
      <Text className="font-display text-base leading-5" style={{ color }}>
        {text}
      </Text>
    );
  };

const LANGUAGES: Tile<Language>[] = [
  { value: 'en', label: 'English', art: letter('Aa') },
  { value: 'ja', label: '日本語', art: letter('あ') },
  { value: 'es', label: 'Español', art: letter('Ñ') },
];

const THEMES: { value: Theme; label: Label; icon: LineIconName }[] = [
  { value: 'light', label: 'Light', icon: 'sun' },
  { value: 'dark', label: 'Dark', icon: 'moon' },
  { value: 'auto', label: 'Auto', icon: 'halfMoon' },
];

/** The Settings tab on the home screen. */
export function SettingsView() {
  const t = useT();
  const { lastSyncedAt } = useSyncStatus();
  const photoSpace = usePhotoSpace();
  const theme = useTheme();
  const { profile, saveProfile } = useProfile();
  const [pickingCurrency, setPickingCurrency] = useState(false);
  const [writing, setWriting] = useState(false);

  return (
    <HomeTabPage title={t('Settings')}>
      <Postcard night={NIGHT[theme]} greeting={GREETING[t.language].hello} line={GREETING[t.language].line} />

      <Section title={t('Language')}>
        <TilePicker tiles={LANGUAGES} value={t.language} onChange={setLanguage} />
      </Section>

      <Section title={t('Theme')}>
        <TilePicker
          tiles={THEMES.map(({ value, label, icon }) => ({
            value,
            label: t(label),
            art: (color) => <LineIcon name={icon} color={color} size={ICON.lg} />,
          }))}
          value={theme}
          onChange={setTheme}
        />
        <Text variant="caption">{t('Auto follows your phone.')}</Text>
      </Section>

      <Section title={t('Money')}>
        <Rows>
          <Row
            icon="cash"
            tint="settled"
            label={t('Default currency')}
            caption={profile ? t('{currency}, for new events', { currency: currencyName(t, profile.currency) }) : t('For new events')}
            value={profile?.currency}
            onPress={() => setPickingCurrency((open) => !open)}
          />
          {profile && pickingCurrency ? (
            <CurrencyList
              value={profile.currency}
              recent={[profile.currency]}
              onPick={(currency) => {
                saveProfile({ ...profile, currency });
                setPickingCurrency(false);
              }}
            />
          ) : null}
        </Rows>
      </Section>

      <Section title={t('Notifications')}>
        <Rows>
          <Row
            icon="bell-outline"
            tint="transit"
            label={t('Event reminders')}
            caption={t('Before a flight, train, stay or place')}
            value={t('On')}
          />
          {profile ? (
            <FriendAlertsRow
              on={profile.friendAlerts}
              onChange={(friendAlerts) => saveProfile({ ...profile, friendAlerts })}
            />
          ) : null}
        </Rows>
      </Section>

      <Section title={t('Sync and storage')}>
        <Rows>
          <Row
            icon="cloud-check-outline"
            tint="stay"
            label={t('Last sync')}
            value={lastSyncedAt ? formatRelativeTime(t, new Date(lastSyncedAt)) : t('Not yet')}
          />
          <Row
            icon="image-outline"
            tint="stay"
            label={t('Photo space used')}
            caption={
              photoSpace
                ? plural(t, photoSpace.photos, '1 photo in your events', '{n} photos in your events')
                : undefined
            }
            value={photoSpace ? formatSpace(photoSpace.bytes) : '–'}
          />
        </Rows>
      </Section>

      <Section title={t('About')}>
        <Rows>
          <Row
            icon="message-outline"
            tint="place"
            label={t('Send feedback')}
            caption={t('A problem, an idea, or something you like')}
            onPress={() => setWriting(true)}
          />
          <Row
            icon="shield-check-outline"
            tint="place"
            label={t('Privacy policy')}
            caption={t('What we save, and who can see it')}
            onPress={() => openLink(privacyUrl(t.language))}
          />
          <Row icon="information-outline" tint="place" label={t('Version')} value={appVersion()} />
        </Rows>
      </Section>
      <FeedbackSheet visible={writing} onClose={() => setWriting(false)} />
    </HomeTabPage>
  );
}
