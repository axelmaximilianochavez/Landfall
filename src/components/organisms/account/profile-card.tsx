import { useState } from 'react';
import { View } from 'react-native';

import { Avatar } from '@/components/atoms/avatar';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { Field, TextField } from '@/components/molecules/field';
import { PhoneField } from '@/components/molecules/phone-field';
import { renameSelf } from '@/db/queries/account';
import { useT } from '@/lib/i18n';
import { countryName, guessCountry, splitE164, toE164, type CountryCode } from '@/lib/phone';
import type { Profile } from '@/lib/profile';
import { trySave } from '@/lib/save';

/** Who you are, with a name and a phone number you can change. */
export function ProfileCard({ profile, onSave }: { profile: Profile; onSave: (next: Profile) => Promise<void> }) {
  const t = useT();
  const [saved] = useState(() => (profile.phone ? splitE164(profile.phone) : null));
  const [name, setName] = useState(profile.name);
  const [country, setCountry] = useState<CountryCode>(() => saved?.country ?? guessCountry());
  const [phoneText, setPhoneText] = useState(saved?.national ?? '');

  // An empty field removes the number; a half-typed one can't be saved.
  const phone = phoneText.trim() ? toE164(phoneText, country) : null;
  const phoneUnfinished = phoneText.trim() !== '' && phone === null;

  // The email comes from Google sign-in, so only the name and phone are editable.
  const next = { ...profile, name: name.trim(), phone };
  // The button only wakes up for a real change.
  const changed = !phoneUnfinished && (next.name !== profile.name || next.phone !== profile.phone);

  const save = () => {
    // An empty name would leave "" on every event; "Me" is the existing default.
    if (next.name === profile.name || trySave(() => renameSelf(next.name || t('Me')))) onSave(next);
  };

  return (
    <View className="bg-card gap-4 rounded-3xl p-4.5">
      <View className="flex-row items-center gap-4">
        <Avatar index={0} name={profile.name || t('Me')} photo={profile.photo} size="xl" textClassName="font-display" />
        <View className="flex-1 gap-0.75">
          <Text variant="h3">{profile.name || t('Add your name')}</Text>
          <Text variant="muted" numberOfLines={1}>
            {profile.email || t('No email yet')}
          </Text>
          <Text variant="caption">
            {profile.email ? t('Signed in with Google') : t('Not signed in with Google')}
          </Text>
        </View>
      </View>

      <TextField
        label={t('Name')}
        hint={t('Shown to everyone in your events.')}
        value={name}
        onChangeText={setName}
        placeholder="Axel"
        autoComplete="name"
      />
      <Field
        label={t('Phone number')}
        hint={
          phoneUnfinished
            ? t('Not a full {country} number yet.', { country: countryName(t, country) })
            : t('Saved on this phone only. Later, people in your events can reach you on WhatsApp.')
        }
      >
        <PhoneField country={country} onCountry={setCountry} text={phoneText} onText={setPhoneText} />
      </Field>

      <Button size="block" disabled={!changed} onPress={save}>
        <Text>{t('Save')}</Text>
      </Button>
    </View>
  );
}
