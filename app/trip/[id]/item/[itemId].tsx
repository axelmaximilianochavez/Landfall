import { useLocalSearchParams } from 'expo-router';

import { ItemDetail } from '@/components/item-detail';
import { FormFallback } from '@/components/item-form-fallback';
import { useTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';
import { useT } from '@/lib/i18n';

export default function ItemDetailScreen() {
  const t = useT();
  const { id, itemId } = useLocalSearchParams<{ id: string; itemId: string }>();
  const { trip, error } = useTrip(id);
  useSeen(useUnread(id).filter((row) => row.id === itemId));
  const item = trip?.items.find((candidate) => candidate.id === itemId);

  if (!trip) return <FormFallback error={error} />;
  if (!item) return <FormFallback message={t('This item is no longer in the event.')} />;
  return <ItemDetail trip={trip} item={item} />;
}
