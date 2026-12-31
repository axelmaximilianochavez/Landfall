import { useRef } from 'react';
import { Pressable, StyleSheet, TextInput, type TextInputInstance, View } from 'react-native';

import { Skeleton, TextBone } from '@/components/atoms/skeleton';
import { Text } from '@/components/atoms/text';
import { currencySymbol, decimalsFor } from '@/lib/currencies';
import { useT } from '@/lib/i18n';
import { groupDigits } from '@/lib/money';
import { cn } from '@/lib/utils';

/** The amount, big. It is the point of the expense form, so it gets the whole card. */
export function AmountCard({
  text,
  currency,
  note,
  noteLoading,
  autoFocus,
  onChange,
}: {
  text: string;
  currency: string;
  /** Under the amount: what it is in the event's own currency. */
  note: string | null;
  noteLoading: boolean;
  autoFocus: boolean;
  onChange: (text: string) => void;
}) {
  const t = useT();
  const input = useRef<TextInputInstance>(null);
  return (
    <Pressable
      onPress={() => input.current?.focus()}
      accessibilityRole="none"
      className="bg-card items-center gap-1 overflow-hidden rounded-2xl px-5 py-6"
    >
      <Text variant="eyebrow">
        {t('AMOUNT')} · {currency.toUpperCase()}
      </Text>
      {/* Drawn as text, with the real input invisible on top. An input that
          sizes itself cuts the first digit and cannot group thousands. */}
      <View className="w-full flex-row items-baseline justify-center">
        <Text className="font-display-medium text-subtle mr-1.75 text-amount-lg">{currencySymbol(currency)}</Text>
        <Text className={cn('font-display-medium text-amount-xl', text ? 'text-foreground' : 'text-subtle')}>
          {text ? groupDigits(text) : zeroIn(currency)}
        </Text>
      </View>
      {note ? (
        <Text variant="monoMd" className="text-muted-foreground">
          {note}
        </Text>
      ) : noteLoading ? (
        <Skeleton label={t('Getting the rate…')}>
          <TextBone variant="monoMd" chars={9} />
        </Skeleton>
      ) : null}
      <TextInput
        ref={input}
        value={text}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        inputMode="decimal"
        autoFocus={autoFocus}
        caretHidden
        accessibilityLabel={t('Amount in {currency}', { currency })}
        style={StyleSheet.absoluteFill}
        className="opacity-0"
      />
    </Pressable>
  );
}

/** '0' for yen, '0.00' for euro. */
export const zeroIn = (currency: string) => (decimalsFor(currency) === 0 ? '0' : '0.00');
