import { useState } from 'react';
import { Keyboard, Pressable, View } from 'react-native';

import { SearchList } from '@/components/ui/search-list';
import { Text } from '@/components/ui/text';
import { useT } from '@/lib/i18n';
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
  const t = useT();
  const codes = [...recent, ...CURRENCIES.map((c) => c.code).filter((code) => !recent.includes(code))];
  return (
    <SearchList
      items={codes.map((code) => ({
        key: code,
        lead: code,
        label: currencyName(t, code),
        trail: currencySymbol(code),
        // The English name too, whatever the language.
        terms: `${code} ${CURRENCIES.find((c) => c.code === code)?.name ?? ''}`,
      }))}
      selected={value}
      onPick={onPick}
      placeholder={t('Search: euro, CHF, Singapore…')}
      noMatch={(query) => t('No currency matches “{query}”.', { query })}
    />
  );
}

/** The currency row on the expense and trip forms. Tap it to open the list. */
export function CurrencyPicker({
  label,
  value,
  onChange,
  recent,
}: {
  label?: string;
  value: string;
  onChange: (code: string) => void;
  recent: string[];
}) {
  const t = useT();
  const title = label ?? t('Currency');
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
        accessibilityLabel={`${title}, ${currencyName(t, value)}`}
        className="bg-well flex-row items-center justify-between rounded-md px-4 py-[14px] active:opacity-80"
      >
        <Text variant="body">{title}</Text>
        <Text variant="body" className="text-muted-foreground">
          {value} · {currencyName(t, value)}
        </Text>
      </Pressable>

      {open ? <CurrencyList value={value} onPick={pick} recent={recent} /> : null}
    </View>
  );
}
