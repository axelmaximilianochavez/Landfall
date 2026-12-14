import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { SearchList } from '@/components/ui/search-list';
import { Text } from '@/components/ui/text';
import { CURRENCIES, currencyName, currencySymbol } from '@/lib/money';

/**
 * The currency row on the expense form. Tap it to open a list you can search.
 * `recent` goes on top: the trip's own currency and the ones used on it.
 */
export function CurrencyPicker({
  value,
  onChange,
  recent,
}: {
  value: string;
  onChange: (code: string) => void;
  recent: string[];
}) {
  const [open, setOpen] = useState(false);

  const ordered = [
    ...recent.map((code) => ({ code, name: currencyName(code) })),
    ...CURRENCIES.filter((c) => !recent.includes(c.code)),
  ];

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
  };

  return (
    <View className="gap-2">
      <Pressable
        onPress={() => setOpen((isOpen) => !isOpen)}
        accessibilityRole="button"
        accessibilityLabel={`Currency, ${currencyName(value)}`}
        className="bg-well flex-row items-center justify-between rounded-md px-4 py-[14px] active:opacity-80"
      >
        <Text variant="body">Currency</Text>
        <Text variant="body" className="text-muted-foreground">
          {value} · {currencyName(value)}
        </Text>
      </Pressable>

      {open ? (
        <SearchList
          items={ordered.map((currency) => ({
            key: currency.code,
            lead: currency.code,
            label: currency.name,
            trail: currencySymbol(currency.code),
            terms: currency.code,
          }))}
          selected={value}
          onPick={pick}
          placeholder="Search: euro, CHF, Singapore…"
          noun="currency"
        />
      ) : null}
    </View>
  );
}
