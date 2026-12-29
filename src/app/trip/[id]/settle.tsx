import { SettleUp } from '@/components/organisms/expense/settle-up';
import { TripScreen } from '@/components/templates/trip-screen';

export default function SettleUpScreen() {
  // The list of payments is here too.
  return <TripScreen shows="settlement">{(trip) => <SettleUp trip={trip} />}</TripScreen>;
}
