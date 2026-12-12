import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import { CURRENCIES, currencyName, currencySymbol } from '@/lib/money';
import { cn } from '@/lib/utils';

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
  const [query, setQuery] = useState('');

  const ordered = [
    ...recent.map((code) => ({ code, name: currencyName(code) })),
    ...CURRENCIES.filter((c) => !recent.includes(c.code)),
  ];
  const q = query.trim().toLowerCase();
  const shown = q
    ? ordered.filter((c) => c.code.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
    : ordered;

  const pick = (code: string) => {
    onChange(code);
    setOpen(false);
    setQuery('');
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
        <View className="bg-card gap-2 overflow-hidden rounded-lg p-3">
          <Input
            value={query}
            onChangeText={setQuery}
            placeholder="Search: euro, CHF, Singapore…"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ScrollView className="max-h-[264px]" nestedScrollEnabled keyboardShouldPersistTaps="handled">
            {shown.map((currency, index) => {
              const on = currency.code === value;
              return (
                <Pressable
                  key={currency.code}
                  onPress={() => pick(currency.code)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  className={cn(
                    'flex-row items-center gap-3 px-2 py-[11px] active:opacity-70',
                    index > 0 && 'border-border border-t',
                    on && 'bg-well'
                  )}
                >
                  <Text variant="mono" className="w-[38px] text-[13px]">
                    {currency.code}
                  </Text>
                  <Text variant="body" className="flex-1" numberOfLines={1}>
                    {currency.name}
                  </Text>
                  <Text variant="body" className="text-subtle">
                    {currencySymbol(currency.code)}
                  </Text>
                </Pressable>
              );
            })}
            {shown.length === 0 ? (
              <Text variant="caption" className="py-3 text-center">
                No currency matches “{query.trim()}”.
              </Text>
            ) : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}
