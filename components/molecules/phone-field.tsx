import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Icon } from '@/components/atoms/icon';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { SearchList } from '@/components/molecules/search-list';
import { COUNTRIES } from '@/lib/countries';
import { flagOf } from '@/lib/flag';
import { useT } from '@/lib/i18n';
import {
  countriesByName,
  countryName,
  dialCode,
  formatTyping,
  guessCountry,
  phonePlaceholder,
  type CountryCode,
} from '@/lib/phone';
import { cn } from '@/lib/utils';

/** Every country, in a list you can search. Where the phone is goes on top. */
function CountryList({ value, onPick }: { value: CountryCode; onPick: (code: CountryCode) => void }) {
  const t = useT();
  const english = new Map(COUNTRIES.map((c) => [c.code, c.name]));
  const codes = [...new Set([value, guessCountry(), ...countriesByName(t)])];
  return (
    <SearchList
      items={codes.map((code) => ({
        key: code,
        lead: flagOf(code),
        label: countryName(t, code),
        trail: dialCode(code),
        // The English name too, whatever the language.
        terms: `${code} ${dialCode(code)} ${english.get(code) ?? ''}`,
      }))}
      selected={value}
      onPick={(code) => onPick(code as CountryCode)}
      placeholder={t('Search: Japan, Mexico, +82…')}
      noMatch={(query) => t('No country matches “{query}”.', { query })}
      leadClassName="w-7 text-emoji"
    />
  );
}

/** Country first, then the number. The country button opens the list. */
export function PhoneField({
  country,
  onCountry,
  text,
  onText,
}: {
  country: CountryCode;
  onCountry: (country: CountryCode) => void;
  text: string;
  onText: (text: string) => void;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);

  const pick = (next: CountryCode) => {
    onCountry(next);
    onText(formatTyping(text, next));
    setOpen(false);
  };

  return (
    <View className="gap-2">
      <View className="flex-row gap-2">
        <Pressable
          onPress={() => setOpen((isOpen) => !isOpen)}
          accessibilityRole="button"
          accessibilityLabel={`${t('Country')}, ${countryName(t, country)} ${dialCode(country)}`}
          className={cn(
            'border-input bg-card flex-row items-center gap-1.5 rounded-md border px-3 active:opacity-80',
            open && 'border-foreground'
          )}
        >
          <Text className="text-emoji">{flagOf(country)}</Text>
          <Text variant="body">{dialCode(country)}</Text>
          <Icon name={open ? 'ant:up' : 'ant:down'} size="xs" color="subtle" />
        </Pressable>
        <Input
          className="flex-1"
          value={text}
          // Format only when a digit is added, so backspace can remove a dash.
          onChangeText={(next) =>
            onText(digitCount(next) > digitCount(text) ? formatTyping(next, country) : next)
          }
          placeholder={phonePlaceholder(t, country)}
          keyboardType="phone-pad"
          autoComplete="tel"
          textContentType="telephoneNumber"
        />
      </View>

      {open ? <CountryList value={country} onPick={pick} /> : null}
    </View>
  );
}

function digitCount(text: string): number {
  return text.replace(/\D/g, '').length;
}
