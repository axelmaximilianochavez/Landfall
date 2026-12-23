import { useLocalSearchParams } from 'expo-router';

import { FormFallback } from '@/components/item-form-fallback';
import { SettleUp } from '@/components/settle-up';
import { useTrip } from '@/db/queries/trip';
import { useSeen, useUnread } from '@/db/queries/unread';

export default function SettleUpScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { trip, error } = useTrip(id);
  // The list of payments is here too.
  useSeen(useUnread(id).filter((row) => row.kind === 'settlement'));

  if (!trip) return <FormFallback error={error} />;
  return <SettleUp trip={trip} />;
}
