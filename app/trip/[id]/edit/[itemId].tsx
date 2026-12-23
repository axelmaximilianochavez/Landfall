import { useLocalSearchParams } from 'expo-router';

import { ItemForm } from '@/components/item-form';
import { FormFallback, LockedFallback } from '@/components/item-form-fallback';
import { useTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import { useT } from '@/lib/i18n';

export default function EditItem() {
  const t = useT();
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  const { trip, error } = useTrip(id);
  useSeen(useUnread(id).filter((row) => row.id === itemId));
  const item = trip?.items.find((candidate) => candidate.id === itemId);

  if (!trip) return <FormFallback error={error} />;
  if (trip.lockedAt) return <LockedFallback />;
  // Deleting the item pops this screen, but the live query can re-render once
  // more before that happens — so a missing item is a normal transient state.
  if (!item) return <FormFallback message={t('This item is no longer in the event.')} />;

  // Keyed so the form re-initialises if the route is reused for another item.
  return <ItemForm key={item.id} trip={trip} item={item} />;
}
