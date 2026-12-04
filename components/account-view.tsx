import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, ScrollView, View } from 'react-native';

import { initialOf } from '@/components/ui/avatar-stack';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { renameSelf, useAccountSummary, type CurrencyTotals } from '@/db/queries/account';
import { toISODate } from '@/lib/date';
import { formatMoney } from '@/lib/money';
import { useProfile, type Profile } from '@/lib/profile';
import { cn } from '@/lib/utils';

/**
 * The Account tab on the home screen: who you are, and where you stand across
 * every trip.
 */
export function AccountView() {
  const { profile, saveProfile } = useProfile();
  const { summary } = useAccountSummary(toISODate(new Date()));

  return (
    // Android draws edge-to-edge, so the keyboard covers the screen instead of
    // shrinking it; the padding is what keeps the profile fields reachable.
    <KeyboardAvoidingView className="flex-1" behavior="padding">
      <ScrollView contentContainerClassName="gap-[22px] px-5 pb-7 pt-6" keyboardShouldPersistTaps="handled">
        <Text variant="display">Account</Text>

        {/* Mounted only once the stored profile is in, so the fields start from
            it rather than syncing it in through an effect. */}
        {profile ? <ProfileCard profile={profile} onSave={saveProfile} /> : null}

        <View className="flex-row gap-3">
          <StatTile label="TRIPS" value={summary?.tripCount ?? 0} />
          <StatTile label="UPCOMING" value={summary?.upcomingCount ?? 0} />
        </View>

        <View className="gap-[9px]">
          <Text variant="label">Your money</Text>
          {summary?.money.length ? (
            summary.money.map((totals) => <MoneyCard key={totals.currency} totals={totals} />)
          ) : (
            <View className="bg-paper rounded-xl p-4">
              <Text variant="bodySm" className="text-muted-foreground">
                No expenses yet. Once you log some, what you paid and what you owe shows up here.
              </Text>
            </View>
          )}
        </View>

        <Button variant="outline" size="block" onPress={() => router.replace('/')}>
          <Text>Log out</Text>
        </Button>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function ProfileCard({ profile, onSave }: { profile: Profile; onSave: (next: Profile) => Promise<void> }) {
  const [name, setName] = useState(profile.name);
  const [email, setEmail] = useState(profile.email);
  // What was last saved, so the button only wakes up for a real change.
  const [saved, setSaved] = useState(profile);

  const trimmed = { name: name.trim(), email: email.trim() };
  const dirty = trimmed.name !== saved.name || trimmed.email !== saved.email;

  const save = () => {
    if (!dirty) return;
    onSave(trimmed);
    // An empty name would leave "" on every trip; "Me" is the existing default.
    if (trimmed.name !== saved.name) renameSelf(trimmed.name || 'Me');
    setSaved(trimmed);
  };

  return (
    <View className="bg-card gap-4 rounded-3xl p-[18px]">
      <View className="flex-row items-center gap-4">
        <View className="bg-primary h-[56px] w-[56px] items-center justify-center rounded-full">
          <Text className="font-display text-primary-foreground text-[24px]">
            {initialOf(saved.name || 'Me')}
          </Text>
        </View>
        <View className="flex-1 gap-[3px]">
          <Text variant="h3">{saved.name || 'Add your name'}</Text>
          <Text variant="bodySm" className="text-muted-foreground">
            {saved.email || 'No email yet'}
          </Text>
        </View>
      </View>

      <View className="gap-[7px]">
        <Text variant="label">Name</Text>
        <Input value={name} onChangeText={setName} placeholder="Axel" autoComplete="name" />
        <Text variant="caption">Shown to everyone on your trips.</Text>
      </View>

      <View className="gap-[7px]">
        <Text variant="label">Email</Text>
        <Input
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />
      </View>

      <Button size="block" disabled={!dirty} onPress={save}>
        <Text>Save</Text>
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
  const { currency, paidMinor, shareMinor, netMinor } = totals;
  const headline =
    netMinor > 0
      ? `You're owed ${formatMoney(netMinor, currency)}`
      : netMinor < 0
        ? `You owe ${formatMoney(-netMinor, currency)}`
        : 'All square';

  return (
    <View className="bg-paper gap-3 rounded-xl p-4">
      <Text variant="monoSm" className="text-paper-foreground">
        TRIPS IN {currency}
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
          <Text variant="monoSm">YOU PAID</Text>
          <Text variant="mono" className="text-[14px]">
            {formatMoney(paidMinor, currency)}
          </Text>
        </View>
        <View className="items-end gap-[4px]">
          <Text variant="monoSm">YOUR SHARE</Text>
          <Text variant="mono" className="text-[14px]">
            {formatMoney(shareMinor, currency)}
          </Text>
        </View>
      </View>
    </View>
  );
}
