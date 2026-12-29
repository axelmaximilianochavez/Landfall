import type { Person } from '@/db/schema';

import type { T } from './i18n';
import { nameOrYou } from './person';

type Payment = { fromPersonId: string; toPersonId: string };

/** The two names, and which of them is you. */
function sidesOf(t: T, people: Person[], { fromPersonId, toPersonId }: Payment) {
  const from = people.find((person) => person.id === fromPersonId);
  const to = people.find((person) => person.id === toPersonId);
  return { from: nameOrYou(t, from), to: nameOrYou(t, to), fromYou: from?.isSelf, toYou: to?.isSelf };
}

/** 'You pay Ana', 'Ana pays you' or 'Ana pays Ben'. */
export function payText(t: T, people: Person[], payment: Payment): string {
  const { from, to, fromYou, toYou } = sidesOf(t, people, payment);
  if (fromYou) return t('You pay {name}', { name: to });
  if (toYou) return t('{name} pays you', { name: from });
  return t('{from} pays {to}', { from, to });
}

/** The same, once it is paid. */
export function paidText(t: T, people: Person[], payment: Payment): string {
  const { from, to, fromYou, toYou } = sidesOf(t, people, payment);
  if (fromYou) return t('You paid {name}', { name: to });
  if (toYou) return t('{name} paid you', { name: from });
  return t('{from} paid {to}', { from, to });
}
