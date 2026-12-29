import { useState } from 'react';
import { Keyboard, View } from 'react-native';

import { SearchList } from '@/components/molecules/search-list';
import { ValueButton } from '@/components/molecules/value-button';
import { CURRENCIES, currencyName, currencySymbol } from '@/lib/currencies';
import { useT } from '@/lib/i18n';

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

/** The currency on the expense and new event forms. Tap it to open the list. */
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
  const [open, setOpen] = useState(false);

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
  };

  return (
    <View className="gap-2">
      <ValueButton
        label={label ?? t('Currency')}
        value={`${value} · ${currencyName(t, value)}`}
        onPress={() => {
          // The keyboard would cover the list.
          Keyboard.dismiss();
          setOpen((isOpen) => !isOpen);
        }}
      />

      {open ? <CurrencyList value={value} onPick={pick} recent={recent} /> : null}
    </View>
  );
}
