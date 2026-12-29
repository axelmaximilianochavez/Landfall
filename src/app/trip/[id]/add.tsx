import { ItemForm } from '@/components/organisms/item/item-form';
import { TripScreen } from '@/components/templates/trip-screen';

export default function AddItem() {
  return <TripScreen editsPlan>{(trip) => <ItemForm trip={trip} />}</TripScreen>;
}
