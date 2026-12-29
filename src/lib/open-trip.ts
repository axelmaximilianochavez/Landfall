import { router } from 'expo-router';

/** What a tap opens: an item, an expense, a page of the event, or the event. */
export type TripTarget = {
  tripId: string;
  itemId?: string;
  expenseId?: string;
  screen?: 'settle' | 'details';
};

/** Opens it from a notification, or from the inbox. */
export function openTrip({ tripId, itemId, expenseId, screen }: TripTarget): void {
  if (itemId) {
    router.push({ pathname: '/trip/[id]/item/[itemId]', params: { id: tripId, itemId } });
    return;
  }
  if (expenseId) {
    router.push({ pathname: '/trip/[id]/expense/[expenseId]', params: { id: tripId, expenseId } });
    return;
  }
  router.push({ pathname: '/trip/[id]', params: { id: tripId } });
  // On top of the event, so Done or Back goes to it.
  if (screen) router.push({ pathname: `/trip/[id]/${screen}`, params: { id: tripId } });
}
