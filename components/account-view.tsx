import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { PhoneField } from '@/components/phone-field';
import { initialOf, PersonAvatar } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { renameSelf, useAccountSummary, type CurrencyTotals } from '@/db/queries/account';
import { describeSync, requestSync, useSyncStatus } from '@/db/sync';
import { toISODate } from '@/lib/date';
import { signOut } from '@/lib/auth';
import { useT } from '@/lib/i18n';
import { formatMoney } from '@/lib/money';
import { countryName, guessCountry, splitE164, toE164, type CountryCode } from '@/lib/phone';
import { useProfile, type Profile } from '@/lib/profile';
import { cn } from '@/lib/utils';

/**
 * The Account tab on the home screen: who you are, and where you stand across
 * every trip.
 */
export function AccountView() {
  const t = useT();
  const { profile, saveProfile } = useProfile();
  const { summary } = useAccountSummary(toISODate(new Date()));

  return (
    // Android draws edge-to-edge, so the keyboard covers the screen instead of
    // shrinking it; the padding is what keeps the profile fields reachable.
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView contentContainerClassName="gap-[22px] px-5 pb-7 pt-6" keyboardShouldPersistTaps="handled">
        <Text variant="display">{t('Account')}</Text>

        {/* Mounted only once the stored profile is in, so the fields start from
            it rather than syncing it in through an effect. */}
        {profile ? <ProfileCard profile={profile} onSave={saveProfile} /> : null}

        <View className="flex-row gap-3">
          <StatTile label={t('EVENTS')} value={summary?.tripCount ?? 0} />
          <StatTile label={t('UPCOMING')} value={summary?.upcomingCount ?? 0} />
        </View>

        <View className="gap-[9px]">
          <Text variant="label">{t('Your money')}</Text>
          {summary?.money.length ? (
            summary.money.map((totals) => <MoneyCard key={totals.currency} totals={totals} />)
          ) : (
            <View className="bg-paper rounded-xl p-4">
              <Text variant="bodySm" className="text-muted-foreground">
                {t('No expenses yet. Once you log some, what you paid and what you owe shows up here.')}
              </Text>
            </View>
          )}
        </View>

        <SyncCard />

        <Button
          variant="outline"
          size="block"
          onPress={async () => {
            await signOut();
            router.replace('/');
          }}
        >
          <Text>{t('Log out')}</Text>
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

/** Whether your trips are shared with the server, with a button to sync now. */
function SyncCard() {
  const t = useT();
  const status = useSyncStatus();
  return (
    <View className="gap-[9px]">
      <Text variant="label">{t('Sync')}</Text>
      <View className="bg-paper flex-row items-center gap-3 rounded-xl p-4">
        <Text variant="bodySm" className="text-muted-foreground flex-1">
          {describeSync(t, status)}
        </Text>
        {status.state !== 'signed-out' ? (
          <Button variant="outline" size="sm" disabled={status.state === 'syncing'} onPress={() => requestSync()}>
            <Text>{t('Sync now')}</Text>
          </Button>
        ) : null}
      </View>
    </View>
  );
}

function ProfileCard({ profile, onSave }: { profile: Profile; onSave: (next: Profile) => Promise<void> }) {
  const t = useT();
  const [name, setName] = useState(profile.name);
  const [country, setCountry] = useState<CountryCode>(
    () => (profile.phone && splitE164(profile.phone)?.country) || guessCountry()
  );
  const [phoneText, setPhoneText] = useState(
    () => (profile.phone && splitE164(profile.phone)?.national) || ''
  );
  // What was last saved, so the button only wakes up for a real change.
  const [saved, setSaved] = useState(profile);

  // An empty field removes the number; a half-typed one can't be saved.
  const phone = phoneText.trim() ? toE164(phoneText, country) : null;
  const phoneUnfinished = phoneText.trim() !== '' && phone === null;

  // The email comes from Google sign-in, so only the name and phone are editable.
  const trimmed = { ...saved, name: name.trim(), phone };
  const dirty = !phoneUnfinished && (trimmed.name !== saved.name || trimmed.phone !== saved.phone);

  const save = () => {
    if (!dirty) return;
    onSave(trimmed);
    // An empty name would leave "" on every trip; "Me" is the existing default.
    if (trimmed.name !== saved.name) renameSelf(trimmed.name || t('Me'));
    setSaved(trimmed);
  };

  return (
    <View className="bg-card gap-4 rounded-3xl p-[18px]">
      <View className="flex-row items-center gap-4">
        <PersonAvatar
          index={0}
          initial={initialOf(saved.name || t('Me'))}
          photo={saved.photo}
          size={56}
          fontSize={24}
          textClassName="font-display"
        />
        <View className="flex-1 gap-[3px]">
          <Text variant="h3">{saved.name || t('Add your name')}</Text>
          <Text variant="bodySm" className="text-muted-foreground" numberOfLines={1}>
            {saved.email || t('No email yet')}
          </Text>
          <Text variant="caption">
            {saved.email ? t('Signed in with Google') : t('Not signed in with Google')}
          </Text>
        </View>
      </View>

      <View className="gap-[7px]">
        <Text variant="label">{t('Name')}</Text>
        <Input value={name} onChangeText={setName} placeholder="Axel" autoComplete="name" />
        <Text variant="caption">{t('Shown to everyone in your events.')}</Text>
      </View>

      <View className="gap-[7px]">
        <Text variant="label">{t('Phone number')}</Text>
        <PhoneField
          country={country}
          onCountry={setCountry}
          text={phoneText}
          onText={setPhoneText}
        />
        <Text variant="caption">
          {phoneUnfinished
            ? t('Not a full {country} number yet.', { country: countryName(t, country) })
            : t('Saved on this phone only. Later, people in your events can reach you on WhatsApp.')}
        </Text>
      </View>

      <Button size="block" disabled={!dirty} onPress={save}>
        <Text>{t('Save')}</Text>
      </Button>
    </View>
  );
}

function StatTile({ label, value }: { label: string; value: number }) {
  return (
    <View className="bg-card flex-1 gap-[6px] rounded-xl p-4">
      <Text variant="monoSm">{label}</Text>
      <Text variant="metric">{value}</Text>
    </View>
  );
}

/** One currency's totals. Positive net means the others owe you. */
function MoneyCard({ totals }: { totals: CurrencyTotals }) {
  const t = useT();
  const { currency, paidMinor, shareMinor, netMinor } = totals;
  const headline =
    netMinor > 0
      ? t("You're owed {amount}", { amount: formatMoney(netMinor, currency) })
      : netMinor < 0
        ? t('You owe {amount}', { amount: formatMoney(-netMinor, currency) })
        : t('All square');

  return (
    <View className="bg-paper gap-3 rounded-xl p-4">
      <Text variant="monoSm" className="text-paper-foreground">
        {t('EVENTS IN {currency}', { currency })}
      </Text>
      <Text
        variant="metricSm"
        className={cn(
          netMinor > 0 ? 'text-settled-strong' : netMinor < 0 ? 'text-owed-strong' : 'text-foreground'
        )}
      >
        {headline}
      </Text>
      <View className="border-border flex-row justify-between border-t pt-3">
        <View className="gap-[4px]">
          <Text variant="monoSm">{t('YOU PAID')}</Text>
          <Text variant="mono" className="text-[14px]">
            {formatMoney(paidMinor, currency)}
          </Text>
        </View>
        <View className="items-end gap-[4px]">
          <Text variant="monoSm">{t('YOUR SHARE')}</Text>
          <Text variant="mono" className="text-[14px]">
            {formatMoney(shareMinor, currency)}
          </Text>
        </View>
      </View>
    </View>
  );
}
