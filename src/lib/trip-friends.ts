import type { Person, Trip } from '@/db/schema';

import type { T } from './i18n';
import { displayNameOf } from './person';

/** Friends who joined the trip with their own account. They get every change. */
export const friendsOn = (people: Person[]): Person[] =>
  people.filter((person) => person.userId && !person.isSelf && !person.deletedAt);

/** Who else a change reaches. null: nobody joined yet, so it is only you. */
export function everyoneNote(t: T, people: Person[]): string | null {
  const names = friendsOn(people).map(displayNameOf);
  if (!names.length) return null;
  const shown = names.length > 3 ? [...names.slice(0, 2), t('{n} more', { n: names.length - 2 })] : names;
  const before = shown.slice(0, -1).join(t.language === 'ja' ? '、' : ', ');
  const who = shown.length === 1 ? shown[0] : t('{names} and {last}', { names: before, last: shown.at(-1)! });
  return t('This affects everyone in the event. {who} will see it too.', { who });
}

/** Did this person create the trip? Before the first sync a trip has no owner yet: it is yours. */
export const isCreator = (trip: Trip, person: Person): boolean =>
  trip.ownerUserId ? person.userId === trip.ownerUserId : person.isSelf;

/** You created this trip, so you may delete it and lock its plan. The server checks this too. */
export const isMyTrip = (trip: Trip & { people: Person[] }): boolean =>
  trip.people.some((person) => person.isSelf && isCreator(trip, person));
