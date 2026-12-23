import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { DateField } from '@/components/ui/date-field';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/text';
import type { NewDestination } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';

/**
 * Adds a destination to a trip that already exists — the same fields as a row
 * on the New trip screen, for when the plan grows after it was made.
 *
 * `suggestedStart` is the date of whatever is being added, so a place on the
 * 18th opens a destination starting on the 18th rather than a blank one.
 */
export function DestinationSheet({
  visible,
  tripStart,
  tripEnd,
  suggestedStart,
  onSubmit,
  onCancel,
}: {
  visible: boolean;
  tripStart: string | null;
  tripEnd: string | null;
  suggestedStart?: string | null;
  onSubmit: (destination: NewDestination) => void;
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
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
      // Reset on open rather than in an effect, as PersonSheet does.
      onShow={() => {
        setName('');
        setStartDate(suggestedStart ?? null);
        setEndDate(null);
      }}
      statusBarTranslucent
    >
      <Pressable onPress={onCancel} className="flex-1 justify-end">
        <View style={StyleSheet.absoluteFill} className="bg-foreground/40" />
        <KeyboardAvoidingView behavior="padding">
          <Pressable onPress={() => {}} className="bg-background gap-4 rounded-t-4xl px-5 pb-8 pt-3">
            <View className="bg-input h-1 w-[38px] self-center rounded-full" />

            <View className="gap-[4px]">
              <Text variant="h2" className="text-[22px]">
                {t('New destination')}
              </Text>
              <Text variant="bodySm" className="text-muted-foreground">
                {t('A country, a city, or a single neighbourhood. It goes after the others.')}
              </Text>
            </View>

            <View className="gap-[7px]">
              <Text variant="label">{t('Name')}</Text>
              <Input
                value={name}
                onChangeText={setName}
                placeholder={t('Kyoto')}
                autoFocus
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
              <Text>{t('Add destination')}</Text>
            </Button>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}
