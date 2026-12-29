import { ItemForm } from '@/components/organisms/item/item-form';
import { ItemScreen } from '@/components/templates/trip-screen';

export default function EditItem() {
  // Keyed, so the form starts fresh if the route is used again for another item.
  return <ItemScreen editsPlan>{(trip, item) => <ItemForm key={item.id} trip={trip} item={item} />}</ItemScreen>;
}
