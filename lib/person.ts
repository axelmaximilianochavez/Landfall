import type { Person } from '@/db/schema';

import { nameKey } from './expense-name';
import { getT, type T } from './i18n';

/**
 * Invite state, derived rather than stored.
 *
 * `userId` is only ever set by someone accepting an invite, so it already
 * answers "is this a real account?". A status column alongside it would be a
 * second source of truth that can disagree with the first.
 *
 * Note a declined invite is indistinguishable from a pending one here. That is
 * fine until there is a server that can tell us; a status column earns its
 * place the day we want to show "declined".
 */
export type InviteStatus = 'accepted' | 'pending' | 'none';

export function inviteStatusOf(person: Person): InviteStatus {
  if (person.userId) return 'accepted';
  if (person.invitedAt) return 'pending';
  return 'none';
}

/**
 * People arrive from either end: a name (added under "Who's coming") or an
 * email (invited directly, before we know what they are called).
 */
export function displayNameOf(person: Person): string {
  return person.displayName.trim() || person.email?.trim() || getT()('Someone');
}

/** 'You' for yourself, else the name. Someone who is no longer on the event has no row. */
export function nameOrYou(t: T, person: Person | undefined): string {
  if (!person) return t('Someone');
  return person.isSelf ? t('You') : displayNameOf(person);
}

export function initialOf(name: string): string {
  return (name.trim()[0] ?? '?').toUpperCase();
}

/** The words of a name, without accents: 'José Pérez' -> ['jose', 'perez']. */
const wordsOf = (name: string) =>
  nameKey(name)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(' ')
    .filter(Boolean);

/** Every word of one name starts, or is the start of, a word of the other. */
const fits = (some: string[], all: string[]) =>
  some.every((word) => all.some((other) => other.startsWith(word) || word.startsWith(other)));

/** Someone who may be the same person: 'Dani' for 'Daniel Pérez'. Only good for asking. */
export function similarName<T extends { name: string }>(people: T[], name: string): T | undefined {
  const mine = wordsOf(name);
  if (!mine.length) return undefined;
  return people.find((person) => {
    const theirs = wordsOf(person.name);
    return theirs.length > 0 && (fits(mine, theirs) || fits(theirs, mine));
  });
}
