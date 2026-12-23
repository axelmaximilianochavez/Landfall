import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { SearchList } from '@/components/ui/search-list';
import { Text } from '@/components/ui/text';
import { CURRENCIES, currencyName, currencySymbol } from '@/lib/money';

/** Every currency, in a list you can search. `recent` goes on top. */
export function CurrencyList({
  value,
  onPick,
  recent,
}: {
  value: string;
  onPick: (code: string) => void;
  recent: string[];
}) {
  const ordered = [
    ...recent.map((code) => ({ code, name: currencyName(code) })),
    ...CURRENCIES.filter((c) => !recent.includes(c.code)),
  ];
  return (
    <SearchList
      items={ordered.map((currency) => ({
        key: currency.code,
        lead: currency.code,
        label: currency.name,
        trail: currencySymbol(currency.code),
        terms: currency.code,
      }))}
      selected={value}
      onPick={onPick}
      placeholder="Search: euro, CHF, Singapore…"
      noun="currency"
    />
  );
}

/** The currency row on the expense and trip forms. Tap it to open the list. */
export function CurrencyPicker({
  label = 'Currency',
  value,
  onChange,
  recent,
}: {
  label?: string;
  value: string;
  onChange: (code: string) => void;
  recent: string[];
}) {
  const [open, setOpen] = useState(false);

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
  };

  return (
    <View className="gap-2">
      <Pressable
        onPress={() => {
          // The keyboard would cover the list.
          Keyboard.dismiss();
          setOpen((isOpen) => !isOpen);
        }}
        accessibilityRole="button"
        accessibilityLabel={`${label}, ${currencyName(value)}`}
        className="bg-well flex-row items-center justify-between rounded-md px-4 py-[14px] active:opacity-80"
      >
        <Text variant="body">{label}</Text>
        <Text variant="body" className="text-muted-foreground">
          {value} · {currencyName(value)}
        </Text>
      </Pressable>

      {open ? <CurrencyList value={value} onPick={pick} recent={recent} /> : null}
    </View>
  );
}
