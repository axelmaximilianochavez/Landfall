import { AntDesign } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { SearchList } from '@/components/ui/search-list';
import { Text } from '@/components/ui/text';
import { COUNTRIES } from '@/lib/countries';
import { useT } from '@/lib/i18n';
import {
  countryName,
  dialCode,
  flagOf,
  formatTyping,
  guessCountry,
  phonePlaceholder,
  type CountryCode,
} from '@/lib/phone';
import { useColors } from '@/lib/theme';
import { cn } from '@/lib/utils';

/**
 * Country first, then the number. The country button opens a list you can
 * search; where the phone is goes on top.
 */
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
  const colors = useColors();
  const [open, setOpen] = useState(false);

  const here = guessCountry();
  const top = [...new Set([country, here])];
  const english = new Map(COUNTRIES.map((c) => [c.code, c.name]));
  const rest = COUNTRIES.filter((c) => !top.includes(c.code))
    .map(({ code }) => ({ code, name: countryName(t, code) }))
    .sort((a, b) => a.name.localeCompare(b.name, t.language));
  const ordered = [...top.map((code) => ({ code, name: countryName(t, code) })), ...rest];

  const pick = (code: string) => {
    const next = code as CountryCode;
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
            'border-input bg-card flex-row items-center gap-[6px] rounded-md border px-3 active:opacity-80',
            open && 'border-foreground'
          )}
        >
          <Text className="text-[20px] leading-[24px]">{flagOf(country)}</Text>
          <Text variant="body" className="text-[15px]">
            {dialCode(country)}
          </Text>
          <AntDesign name={open ? 'up' : 'down'} size={11} color={colors.subtle} />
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

      {open ? (
        <SearchList
          items={ordered.map((c) => ({
            key: c.code,
            lead: flagOf(c.code),
            label: c.name,
            trail: dialCode(c.code),
            // The English name too, whatever the language.
            terms: `${c.code} ${dialCode(c.code)} ${english.get(c.code) ?? ''}`,
          }))}
          selected={country}
          onPick={pick}
          placeholder={t('Search: Japan, Mexico, +82…')}
          noMatch={(query) => t('No country matches “{query}”.', { query })}
          leadClassName="w-[28px] text-[20px] leading-[24px]"
        />
      ) : null}
    </View>
  );
}

function digitCount(text: string): number {
  return text.replace(/\D/g, '').length;
}
