import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Sheet } from '@/components/ui/sheet';
import { Text } from '@/components/ui/text';
import type { NewDestination } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';

/**
 * Adds a destination to a trip that already exists, or edits the `initial` one
 * — the same fields as a row on the New trip screen, for when the plan changes.
 *
 * `suggestedStart` is the date of whatever is being added, so a place on the
 * 18th opens a destination starting on the 18th rather than a blank one.
 */
export function DestinationSheet({
  visible,
  tripStart,
  tripEnd,
  suggestedStart,
  initial,
  onSubmit,
  onRemove,
  onCancel,
}: {
  visible: boolean;
  initial?: NewDestination | null;
  tripStart: string | null;
  tripEnd: string | null;
  suggestedStart?: string | null;
  onSubmit: (destination: NewDestination) => void;
  /** Shows a remove button for `initial`. */
  onRemove?: () => void;
  onCancel: () => void;
}) {
  const t = useT();
  const [name, setName] = useState('');
  const [startDate, setStartDate] = useState<string | null>(null);
  const [endDate, setEndDate] = useState<string | null>(null);

  const trimmedName = name.trim();
  const submit = () => {
    if (trimmedName) onSubmit({ name: trimmedName, startDate, endDate });
  };

  return (
    <Sheet
      visible={visible}
      onClose={onCancel}
      // Reset on open rather than in an effect, as PersonSheet does.
      onShow={() => {
        setName(initial?.name ?? '');
        setStartDate(initial ? (initial.startDate ?? null) : (suggestedStart ?? null));
        setEndDate(initial?.endDate ?? null);
      }}
    >
      <View className="gap-[4px]">
        <Text variant="h2" className="text-[22px]">
          {initial ? t('Edit destination') : t('New destination')}
        </Text>
        <Text variant="bodySm" className="text-muted-foreground">
          {initial
            ? t('A country, a city, or a single neighbourhood.')
            : t('A country, a city, or a single neighbourhood. It goes after the others.')}
        </Text>
      </View>

      <View className="gap-[7px]">
        <Text variant="label">{t('Name')}</Text>
        <Input
          value={name}
          onChangeText={setName}
          placeholder={t('Kyoto')}
          autoFocus={!initial}
          returnKeyType="done"
          onSubmitEditing={submit}
        />
      </View>

      <View className="flex-row gap-3">
        <DateField
          label={t('From (date)')}
          value={startDate}
          onChange={setStartDate}
          min={tripStart}
          max={endDate ?? tripEnd}
        />
        <DateField
          label={t('To (date)')}
          value={endDate}
          onChange={setEndDate}
          min={startDate ?? tripStart}
          max={tripEnd}
        />
      </View>

      <Button size="block" disabled={!trimmedName} onPress={submit}>
        <Text>{initial ? t('Done') : t('Add destination')}</Text>
      </Button>
      {initial && onRemove ? (
        <Pressable
          onPress={onRemove}
          hitSlop={8}
          accessibilityRole="button"
          className="self-center active:opacity-60"
        >
          <Text className="font-body-semibold text-owed-strong text-[15px]">{t('Remove destination')}</Text>
        </Pressable>
      ) : null}
    </Sheet>
  );
}
