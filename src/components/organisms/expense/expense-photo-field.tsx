import { View } from 'react-native';

import { PhotoFrame } from '@/components/atoms/photo-frame';
import { Text } from '@/components/atoms/text';
import { Section } from '@/components/molecules/section';
import { AddPhoto, PhotoButton, PhotoProblemNote } from '@/components/organisms/photo/add-photo';
import type { TripExpense } from '@/db/queries/trip';
import type { ExpenseFormModel } from '@/hooks/use-expense-form';
import { useT } from '@/lib/i18n';
import { usePhotoSource } from '@/lib/photo-source';

/** The one photo of an expense. To change it, remove it first, so nobody loses one by accident. */
export function ExpensePhotoField({
  expense,
  form,
  onRemoveSaved,
}: {
  expense?: TripExpense;
  form: ExpenseFormModel;
  /** Friends see a saved photo, so removing that one asks first. */
  onRemoveSaved: () => void;
}) {
  const t = useT();
  const { newPhoto } = form.state;
  const saved = newPhoto === undefined ? expense : undefined;
  const photo = { uri: newPhoto ?? saved?.photoUri ?? null, storagePath: saved?.storagePath ?? null };
  const source = usePhotoSource(photo);

  return (
    <Section title={t('Photo · optional')}>
      {photo.uri || photo.storagePath ? (
        <>
          <PhotoFrame source={source} ratio={4 / 3} />
          <View className="flex-row">
            <PhotoButton
              icon="trash-can-outline"
              label={t('Remove photo')}
              destructive
              onPress={() => (newPhoto ? form.changePhoto(null) : onRemoveSaved())}
            />
          </View>
        </>
      ) : (
        <>
          <Text variant="caption">{t('A receipt, the meal, the ticket. Shown when you open the expense.')}</Text>
          <AddPhoto onAdd={(added) => form.changePhoto(added.uri)} locate={false} />
        </>
      )}
      <PhotoProblemNote problem={form.photoFailed ? 'failed' : null} />
    </Section>
  );
}
