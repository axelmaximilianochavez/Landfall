import { useLocalSearchParams } from 'expo-router';

import { ItemForm } from '@/components/item-form';
import { FormFallback } from '@/components/item-form-fallback';
import { useTrip } from '@/db/queries/trip';

export default function AddItem() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);

  if (!trip) return <FormFallback error={error} />;
  return <ItemForm trip={trip} />;
}
