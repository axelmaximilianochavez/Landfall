import DateTimePicker from '@react-native-community/datetimepicker';
import { useState } from 'react';
import { Platform, Pressable } from 'react-native';

import { Text } from '@/components/atoms/text';
import { Field } from '@/components/molecules/field';
import { atClock, formatClock, formatDayMonth, fromISODate, initialPickerDate, toISODate } from '@/lib/date';
import { useT } from '@/lib/i18n';
import { cn } from '@/lib/utils';

/**
 * Label + tappable field that opens the native date picker.
 * Value is a 'YYYY-MM-DD' calendar string, matching db/schema/trips.ts.
 *
 * `min`/`max` bound the selectable days and, just as usefully, decide which
 * month opens first: with no value yet the picker starts on `min` rather than
 * today, so adding something to a trip in November does not open on this month.
 */
export function DateField({
  label,
  value,
  onChange,
  placeholder,
  mode = 'date',
  min = null,
  max = null,
  hint,
}: {
  label: string;
  /** 'YYYY-MM-DD' in date mode, 'HH:MM' in time mode. */
  value: string | null;
  onChange: (value: string | null) => void;
  placeholder?: string;
  mode?: 'date' | 'time';
  /** 'YYYY-MM-DD' bounds. Ignored in time mode. */
  min?: string | null;
  max?: string | null;
  hint?: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const bounded = mode === 'date';

  return (
    <Field label={label} hint={hint} half>
      <Pressable
        onPress={() => setOpen(true)}
        className="border-input bg-card rounded-md border px-4 py-3.75 active:opacity-80"
      >
        <Text variant="monoLg" className={cn(!value && 'text-subtle')}>
          {value ? (mode === 'time' ? value : formatDayMonth(t, value)) : (placeholder ?? t('Pick a date'))}
        </Text>
      </Pressable>

      {open ? (
        <DateTimePicker
          value={pickerValue(value, mode, min, max)}
          mode={mode}
          minimumDate={bounded && min ? fromISODate(min) : undefined}
          maximumDate={bounded && max ? fromISODate(max) : undefined}
          onChange={(event, picked) => {
            // Android dismisses itself; iOS keeps the picker mounted.
            setOpen(Platform.OS === 'ios' && event.type !== 'dismissed');
            if (event.type !== 'set' || !picked) return;
            onChange(mode === 'time' ? formatClock(picked) : toISODate(picked));
          }}
        />
      ) : null}
    </Field>
  );
}

function pickerValue(value: string | null, mode: 'date' | 'time', min: string | null, max: string | null): Date {
  if (mode === 'date') return initialPickerDate(value, min, max);
  return value ? atClock(toISODate(new Date()), value) : new Date();
}
