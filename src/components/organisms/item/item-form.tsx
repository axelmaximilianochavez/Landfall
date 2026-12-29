import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { TextField } from '@/components/molecules/field';
import { FormHeader } from '@/components/molecules/page-header';
import { PersonChip } from '@/components/molecules/person-avatar';
import { Section } from '@/components/molecules/section';
import { SegmentedControl } from '@/components/molecules/segmented-control';
import { SubmitButton } from '@/components/molecules/submit-button';
import { DestinationChips } from '@/components/organisms/item/destination-chips';
import { ITEM_FIELDS } from '@/components/organisms/item/item-fields';
import { SaveChangesDialog, TripConfirm } from '@/components/organisms/trip/trip-confirm';
import { FormScreen } from '@/components/templates/form-screen';
import { deleteItem, type FullTrip, type TimelineItem } from '@/db/queries/trip';
import { useItemForm } from '@/hooks/use-item-form';
import { useT, type Label } from '@/lib/i18n';
import type { FormKind } from '@/lib/item-form';
import { trySave } from '@/lib/save';
import { friendsOn } from '@/lib/trip-friends';

const KINDS: Record<FormKind, { label: Label; add: Label; edit: Label }> = {
  flight: { label: 'Flight', add: 'Add flight', edit: 'Edit flight' },
  train: { label: 'Train', add: 'Add train', edit: 'Edit train' },
  stay: { label: 'Stay', add: 'Add stay', edit: 'Edit stay' },
  place: { label: 'Place', add: 'Add place', edit: 'Edit place' },
};

const KIND_OPTIONS = (Object.keys(KINDS) as FormKind[]).map((value) => ({ value, label: KINDS[value].label }));

/**
 * Adds or changes something on the timeline. Both screens use this one form,
 * so an edit always shows the same fields that created it.
 */
export function ItemForm({ trip, item }: { trip: FullTrip; item?: TimelineItem }) {
  const t = useT();
  const form = useItemForm(trip, item);
  // The pop-up that is open, if any.
  const [asking, setAsking] = useState<'save' | 'delete' | null>(null);
  const { kind } = form.state;
  const { people } = trip;
  const Fields = ITEM_FIELDS[kind];

  const save = () => {
    setAsking(null);
    if (form.save()) router.back();
  };

  // An edit reaches every friend on the event, so it asks first.
  const pressSave = () => {
    if (item && !form.changed) router.back();
    else if (item && friendsOn(people).length) setAsking('save');
    else save();
  };

  return (
    <>
      <FormScreen
        contentClassName="gap-4.5"
        footer={
          <>
            {item ? (
              <Button variant="destructive" size="block" onPress={() => setAsking('delete')}>
                <Text>{t('Remove from event')}</Text>
              </Button>
            ) : null}
            <SubmitButton
              label={item ? t('Save changes') : t('Add to event')}
              missing={form.missing}
              onPress={pressSave}
            />
          </>
        }
      >
        <FormHeader title={t(item ? KINDS[kind].edit : KINDS[kind].add)} leave={t('Cancel')} />
        <SegmentedControl options={KIND_OPTIONS} value={kind} onChange={(next) => form.patch({ kind: next })} />

        <Fields trip={trip} form={form}>
          {/* Also on a trip with no destinations yet, to add the first one. A
              day plan or a hangout has none. */}
          {trip.kind === 'trip' || trip.segments.length ? <DestinationChips trip={trip} form={form} /> : null}
        </Fields>

        <TextField
          label={t('Notes')}
          {...form.text('note')}
          placeholder={t('Terminal 2 is the far one — leave the hotel by 07:30')}
          multiline
        />

        {people.length > 1 ? (
          <Section title={kind === 'flight' ? t("Who's on this flight") : t("Who's this for")}>
            <View className="flex-row flex-wrap gap-2">
              {people.map((person, index) => (
                <PersonChip
                  key={person.id}
                  person={person}
                  index={index}
                  selected={form.personIds.includes(person.id)}
                  onPress={() => form.togglePerson(person.id)}
                />
              ))}
            </View>
          </Section>
        ) : null}
      </FormScreen>

      {item ? (
        <>
          <SaveChangesDialog
            visible={asking === 'save'}
            name={item.title}
            people={people}
            onConfirm={save}
            onCancel={() => setAsking(null)}
          />
          <TripConfirm
            visible={asking === 'delete'}
            title={t('Remove {name}?', { name: item.title })}
            message={
              item.kind === 'flight' || item.kind === 'transport'
                ? t('It leaves the timeline. This cannot be undone.')
                : t('It leaves the timeline, with its photos. This cannot be undone.')
            }
            confirmLabel={t('Remove from event')}
            people={people}
            onConfirm={() => {
              setAsking(null);
              if (trySave(() => deleteItem(item.id))) router.back();
            }}
            onCancel={() => setAsking(null)}
          />
        </>
      ) : null}
    </>
  );
}
