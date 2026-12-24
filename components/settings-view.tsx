import * as WebBrowser from 'expo-web-browser';
import { useEffect, useState, type ReactNode } from 'react';
import { AppState, KeyboardAvoidingView, Linking, ScrollView, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import { CurrencyList } from '@/components/currency-picker';
import { FeedbackSheet } from '@/components/feedback-sheet';
import { Postcard } from '@/components/postcard';
import { Row, Rows, Toggle } from '@/components/ui/rows';
import { iconStroke } from '@/components/ui/tab-bar';
import { Text } from '@/components/ui/text';
import { TilePicker, type Tile } from '@/components/ui/tile-picker';
import { useSyncStatus } from '@/db/sync';
import { usePhotoSpace } from '@/db/sync/photo-space';
import { appVersion } from '@/lib/app-version';
import { formatRelativeTime } from '@/lib/date';
import { notificationsSupported, setFriendAlerts } from '@/lib/friend-alerts';
import { plural, setLanguage, useT, type Label, type Language } from '@/lib/i18n';
import { currencyName } from '@/lib/money';
import { formatSpace } from '@/lib/photo-limit';
import { privacyUrl } from '@/lib/privacy';
import { useProfile } from '@/lib/profile';
import { setTheme, useTheme, type Theme } from '@/lib/theme';

const GREETING: Record<Language, { hello: string; line: string }> = {
  en: { hello: 'Hello', line: 'Where to next?' },
  ja: { hello: 'こんにちは', line: '次はどこへ行く？' },
  es: { hello: '¡Hola!', line: '¿A dónde vamos?' },
};

/** How far into the night the postcard is. Auto is dusk: both at once. */
const NIGHT: Record<Theme, number> = { light: 0, auto: 0.5, dark: 1 };

const letter = (text: string) => {
  const Letter = (color: string) => (
    <Text className="font-display text-[15px] leading-[20px]" style={{ color }}>
      {text}
    </Text>
  );
  return Letter;
};

const LANGUAGES: Tile<Language>[] = [
  { value: 'en', label: 'English', art: letter('Aa') },
  { value: 'ja', label: '日本語', art: letter('あ') },
  { value: 'es', label: 'Español', art: letter('Ñ') },
];

const THEMES: (Tile<Theme> & { label: Label })[] = [
  {
    value: 'light',
    label: 'Light',
    art: (color) => (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={4} {...iconStroke(color)} />
        <Path
          d="M12 3v1.6M12 19.4V21M3 12h1.6M19.4 12H21M5.6 5.6l1.2 1.2M17.2 17.2l1.2 1.2M5.6 18.4l1.2-1.2M17.2 6.8l1.2-1.2"
          {...iconStroke(color)}
        />
      </Svg>
    ),
  },
  {
    value: 'dark',
    label: 'Dark',
    art: (color) => (
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Path d="M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z" strokeLinejoin="round" {...iconStroke(color)} />
      </Svg>
    ),
  },
  {
    value: 'auto',
    label: 'Auto',
    art: (color) => (
      // Half day, half night.
      <Svg width={18} height={18} viewBox="0 0 24 24">
        <Circle cx={12} cy={12} r={8} {...iconStroke(color)} />
        <Path d="M12 4a8 8 0 0 1 0 16z" fill={color} />
      </Svg>
    ),
  },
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
    // The padding keeps the currency list above the keyboard, as on Account.
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView contentContainerClassName="gap-[22px] px-5 pb-7 pt-6" keyboardShouldPersistTaps="handled">
        <Text variant="display">{t('Settings')}</Text>

        <Postcard night={NIGHT[theme]} greeting={GREETING[t.language].hello} line={GREETING[t.language].line} />

        <Section title={t('Language')}>
          <TilePicker tiles={LANGUAGES} value={t.language} onChange={setLanguage} />
        </Section>

        <Section title={t('Theme')}>
          <TilePicker
            tiles={THEMES.map((tile) => ({ ...tile, label: t(tile.label) }))}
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
              onPress={() => WebBrowser.openBrowserAsync(privacyUrl(t.language)).catch(() => {})}
            />
            <Row icon="information-outline" tint="place" label={t('Version')} value={appVersion()} />
          </Rows>
        </Section>
      </ScrollView>
      <FeedbackSheet visible={writing} onClose={() => setWriting(false)} />
    </KeyboardAvoidingView>
  );
}

/** The switch for "Ana updated Lisbon". Tap the row when Android blocks it. */
function FriendAlertsRow({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  const t = useT();
  const [blocked, setBlocked] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  // Also when coming back from Android's settings.
  useEffect(() => {
    if (!notificationsSupported) return;
    const check = () =>
      import('@/lib/notify')
        .then((notify) => notify.notificationsBlocked())
        .then(setBlocked)
        .catch(() => {});
    check();
    const listener = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => listener.remove();
  }, []);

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
      right={<Toggle on={on && !blocked} disabled={busy} onChange={change} />}
    />
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-[9px]">
      <Text variant="label">{title}</Text>
      {children}
    </View>
  );
}
