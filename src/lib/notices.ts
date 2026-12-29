import type { T } from './i18n';
import type { TripTarget } from './open-trip';

/** One line of the inbox, as the server gives it (my_inbox in *_inbox.sql). */
export type Notice = {
  id: number;
  at: string;
  seen: boolean;
  /** What happened, like 'expense_added'. */
  what: string;
  /** Who did it. */
  who: string | null;
  event: string;
  /** Null when the event is deleted. */
  event_id: string | null;
  /** How many things it is about, and the names of the first ones. */
  count: number;
  names: string[];
  /** The expense or item a tap opens, when there is just one. */
  thing: string | null;
  /** The friend's own words, when they ask you to pay. */
  message: string | null;
};

/** "Ana added 2 expenses". */
export function noticeTitle(t: T, { what, who: name, count: n }: Notice): string {
  const who = name || t('Someone');
  const one = n <= 1;
  switch (what) {
    case 'expense_added':
      return one ? t('{who} added an expense', { who }) : t('{who} added {n} expenses', { who, n });
    case 'expense_changed':
      return one ? t('{who} changed an expense', { who }) : t('{who} changed {n} expenses', { who, n });
    case 'expense_deleted':
      return one ? t('{who} deleted an expense', { who }) : t('{who} deleted {n} expenses', { who, n });
    case 'photo_added':
      return one ? t('{who} added a photo', { who }) : t('{who} added {n} photos', { who, n });
    case 'photo_changed':
      return one ? t('{who} changed a photo', { who }) : t('{who} changed {n} photos', { who, n });
    case 'photo_deleted':
      return one ? t('{who} removed a photo', { who }) : t('{who} removed {n} photos', { who, n });
    case 'person_added':
      return one ? t('{who} added a person', { who }) : t('{who} added {n} people', { who, n });
    case 'plan_added':
      return t('{who} added to the plan', { who });
    case 'plan_changed':
      return t('{who} changed the plan', { who });
    case 'plan_deleted':
      return t('{who} removed from the plan', { who });
    case 'stops_changed':
      return t('{who} changed the destinations', { who });
    case 'payment_added':
      return t('{who} recorded a payment', { who });
    case 'payment_changed':
      return t('{who} changed a payment', { who });
    case 'album':
      return t('{who} added a photo album', { who });
    case 'joined':
      return t('{who} joined the event', { who });
    case 'deleted':
      return t('{who} deleted the event', { who });
    case 'paid_you':
      return t('{who} paid you', { who });
    case 'got_payment':
      return t('{who} got your payment', { who });
    case 'asks':
      return t('{who} asks you to pay', { who });
    // Also a kind that a newer server knows and this app does not.
    default:
      return t('{who} updated the event', { who });
  }
}

/** "Taxi, Tea, Lunch +2", or the friend's own words. Empty when there is nothing to add. */
export function noticeDetail({ message, names, count }: Notice): string {
  if (message) return message;
  if (!names.length) return '';
  const more = count - names.length;
  return names.join(', ') + (more > 0 ? ` +${more}` : '');
}

/** What a tap opens. Null when the event is gone. */
export function noticeTarget({ what, event_id: tripId, thing, count }: Notice): TripTarget | null {
  if (!tripId) return null;
  const kind = what.split('_')[0];
  if (thing) return kind === 'expense' ? { tripId, expenseId: thing } : { tripId, itemId: thing };
  if (['paid', 'got', 'asks', 'payment'].includes(kind)) return { tripId, screen: 'settle' };
  // The album, the destinations and the event's own photos are there.
  if (kind === 'album' || kind === 'stops' || (kind === 'photo' && count === 1)) return { tripId, screen: 'details' };
  return { tripId };
}
