import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { TextButton } from '@/components/atoms/text-button';
import { DateField } from '@/components/molecules/date-field';
import { FieldRow, TextField } from '@/components/molecules/field';
import { Sheet, SheetTitle } from '@/components/molecules/sheet';
import type { NewDestination } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';

/**
 * Adds a destination to an event that already exists, or edits the `initial` one
 * — the same fields as a row on the New event screen, for when the plan changes.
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
      <SheetTitle
        title={initial ? t('Edit destination') : t('New destination')}
        message={
          initial
            ? t('A country, a city, or a single neighbourhood.')
            : t('A country, a city, or a single neighbourhood. It goes after the others.')
        }
      />

      <TextField
        label={t('Name')}
        value={name}
        onChangeText={setName}
        placeholder={t('Kyoto')}
        autoFocus={!initial}
        returnKeyType="done"
        onSubmitEditing={submit}
      />

      <FieldRow>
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
      </FieldRow>

      <Button size="block" disabled={!trimmedName} onPress={submit}>
        <Text>{initial ? t('Done') : t('Add destination')}</Text>
      </Button>
      {initial && onRemove ? (
        <View className="items-center">
          <TextButton className="font-body-semibold text-owed-strong" onPress={onRemove}>
            {t('Remove destination')}
          </TextButton>
        </View>
      ) : null}
    </Sheet>
  );
}
