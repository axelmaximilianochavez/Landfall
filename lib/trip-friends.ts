import type { Person } from '@/db/schema';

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
  return t('This affects everyone on the trip. {who} will see it too.', { who });
}
