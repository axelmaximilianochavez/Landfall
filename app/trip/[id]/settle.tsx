import { useLocalSearchParams } from 'expo-router';

import { FormFallback } from '@/components/item-form-fallback';
import { SettleUp } from '@/components/settle-up';
import { useTrip } from '@/db/queries/trip';

export default function SettleUpScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);

  if (!trip) return <FormFallback error={error} />;
  return <SettleUp trip={trip} />;
}
