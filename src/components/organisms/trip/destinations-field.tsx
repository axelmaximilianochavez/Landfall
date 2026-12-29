import { View } from 'react-native';

import { DashedButton } from '@/components/atoms/dashed-button';
import { Icon } from '@/components/atoms/icon';
import { IconButton } from '@/components/atoms/icon-button';
import { Input } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';
import { DateField } from '@/components/molecules/date-field';
import { FieldRow } from '@/components/molecules/field';
import { Section } from '@/components/molecules/section';
import type { NewDestination } from '@/db/queries/trips';
import { useT } from '@/lib/i18n';

/** The destinations of a new event, in order. Each one is a card you fill in. */
export function DestinationsField({
  destinations,
  tripStart,
  tripEnd,
  onChange,
}: {
  destinations: NewDestination[];
  tripStart: string | null;
  tripEnd: string | null;
  onChange: (destinations: NewDestination[]) => void;
}) {
  const t = useT();
  const patch = (index: number, changes: Partial<NewDestination>) =>
    onChange(destinations.map((destination, i) => (i === index ? { ...destination, ...changes } : destination)));

  return (
    <Section title={t('Destinations · in order')} caption={t('A country, a city, or a single neighbourhood.')}>
      {destinations.map(({ name, startDate = null, endDate = null }, index) => (
        <View key={index} className="bg-card gap-3 rounded-lg p-4">
          <View className="flex-row items-center gap-3">
            <Text variant="monoSm" className="text-subtle">
              {String(index + 1).padStart(2, '0')}
            </Text>
            <Input
              value={name}
              onChangeText={(next) => patch(index, { name: next })}
              placeholder={t('Tokyo')}
              className="flex-1 border-0 bg-transparent px-0 py-0"
            />
            <IconButton
              label={name ? t('Remove {name}', { name }) : t('Remove destination')}
              onPress={() => onChange(destinations.filter((_, i) => i !== index))}
              hitSlop={8}
              className="h-5 w-5 bg-transparent"
            >
              <Icon name="close" size="md" color="subtle" />
            </IconButton>
          </View>
          <FieldRow>
            <DateField
              label={t('From (date)')}
              value={startDate}
              onChange={(next) => patch(index, { startDate: next })}
              min={tripStart}
              max={tripEnd}
            />
            <DateField
              label={t('To (date)')}
              value={endDate}
              onChange={(next) => patch(index, { endDate: next })}
              min={startDate ?? tripStart}
              max={tripEnd}
            />
          </FieldRow>
        </View>
      ))}
      <DashedButton label={t('+ Add destination')} onPress={() => onChange([...destinations, { name: '' }])} />
    </Section>
  );
}
