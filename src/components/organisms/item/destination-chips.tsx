import { useState } from 'react';
import { View } from 'react-native';

import { Chip } from '@/components/atoms/chip';
import { Icon } from '@/components/atoms/icon';
import { IconButton } from '@/components/atoms/icon-button';
import { Section } from '@/components/molecules/section';
import { DestinationSheet } from '@/components/organisms/trip/destination-sheet';
import { addSegment, type FullTrip } from '@/db/queries/trip';
import type { ItemFormModel } from '@/hooks/use-item-form';
import { useT } from '@/lib/i18n';
import { trySave } from '@/lib/save';

/** Which destination the item belongs to, with a + for a new one. */
export function DestinationChips({ trip, form }: { trip: FullTrip; form: ItemFormModel }) {
  const t = useT();
  const [adding, setAdding] = useState(false);
  const { segments } = trip;

  let help = t('Tap to change. Leave it off and the date decides.');
  if (!segments.length) help = t('None yet — tap + to add one.');
  else if (form.segmentFromDate) help = t('Chosen from the date — tap to override.');

  return (
    <Section title={t('Destination')} caption={help}>
      <View className="flex-row flex-wrap gap-2">
        {segments.map((segment) => {
          const selected = segment.id === form.segmentId;
          return (
            <Chip
              key={segment.id}
              size="lg"
              label={segment.name}
              selected={selected}
              onPress={() => form.pickSegment(selected ? null : segment.id)}
            />
          );
        })}
        <IconButton
          label={t('Add a destination')}
          onPress={() => setAdding(true)}
          className="border-input h-9.5 w-9.5 border border-dashed bg-transparent"
        >
          <Icon name="ant:plus" size="md" color="mutedForeground" />
        </IconButton>
      </View>

      <DestinationSheet
        visible={adding}
        tripStart={trip.startDate}
        tripEnd={trip.endDate}
        suggestedStart={form.state.date}
        onSubmit={(destination) => {
          // The new chip shows up by itself. Picking it makes + mean "add and use this".
          trySave(() => form.pickSegment(addSegment({ tripId: trip.id, ...destination })));
          setAdding(false);
        }}
        onCancel={() => setAdding(false)}
      />
    </Section>
  );
}
