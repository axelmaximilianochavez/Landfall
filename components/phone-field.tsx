import { AntDesign } from '@expo/vector-icons';
import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { SearchList } from '@/components/ui/search-list';
import { Text } from '@/components/ui/text';
import { COUNTRIES } from '@/lib/countries';
import {
  countryName,
  dialCode,
  flagOf,
  formatTyping,
  guessCountry,
  phonePlaceholder,
  type CountryCode,
} from '@/lib/phone';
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
  const [open, setOpen] = useState(false);

  const here = guessCountry();
  const top = [...new Set([country, here])];
  const ordered = [
    ...top.map((code) => ({ code, name: countryName(code) })),
    ...COUNTRIES.filter((c) => !top.includes(c.code)),
  ];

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
          accessibilityLabel={`Country, ${countryName(country)} ${dialCode(country)}`}
          className={cn(
            'border-input bg-card flex-row items-center gap-[6px] rounded-md border px-3 active:opacity-80',
            open && 'border-foreground'
          )}
        >
          <Text className="text-[20px] leading-[24px]">{flagOf(country)}</Text>
          <Text variant="body" className="text-[15px]">
            {dialCode(country)}
          </Text>
          <AntDesign name={open ? 'up' : 'down'} size={11} color="#8A8D95" />
        </Pressable>
        <Input
          className="flex-1"
          value={text}
          // Format only when a digit is added, so backspace can remove a dash.
          onChangeText={(next) =>
            onText(digitCount(next) > digitCount(text) ? formatTyping(next, country) : next)
          }
          placeholder={phonePlaceholder(country)}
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
            terms: `${c.code} ${dialCode(c.code)}`,
          }))}
          selected={country}
          onPick={pick}
          placeholder="Search: Japan, Mexico, +82…"
          noun="country"
          leadClassName="w-[28px] text-[20px] leading-[24px]"
        />
      ) : null}
    </View>
  );
}

function digitCount(text: string): number {
  return text.replace(/\D/g, '').length;
}
