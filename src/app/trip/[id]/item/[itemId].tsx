import { ItemDetail } from '@/components/organisms/item/item-detail';
import { ItemScreen } from '@/components/templates/trip-screen';

export default function ItemDetailScreen() {
  return <ItemScreen>{(trip, item) => <ItemDetail trip={trip} item={item} />}</ItemScreen>;
}
