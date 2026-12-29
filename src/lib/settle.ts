/**
 * Who pays whom to settle a trip.
 *
 * Greedy: the person who owes the most pays the person owed the most, as much
 * as one of them needs, then repeat. Everyone ends at zero in at most
 * (people − 1) payments. Works because the balances from personBalances in
 * lib/money.ts always add up to zero.
 *
 * "The most" is measured on the expenses only (paid − share), not on what is
 * left after payments. So marking one payment as paid does not shuffle the
 * others: the rest of the plan stays the same.
 */

import type { PersonBalance } from './money';

export type Transfer = { fromPersonId: string; toPersonId: string; amountMinor: number };

export function settleUp(balances: PersonBalance[]): Transfer[] {
  // Array sort is stable, so ties keep the people order.
  const bySpend = (a: PersonBalance, b: PersonBalance) =>
    Math.abs(b.paidMinor - b.shareMinor) - Math.abs(a.paidMinor - a.shareMinor);
  const owes = balances
    .filter((b) => b.netMinor < 0)
    .sort(bySpend)
    .map((b) => ({ personId: b.personId, left: -b.netMinor }));
  const owed = balances
    .filter((b) => b.netMinor > 0)
    .sort(bySpend)
    .map((b) => ({ personId: b.personId, left: b.netMinor }));

  const transfers: Transfer[] = [];
  let i = 0;
  let j = 0;
  while (i < owes.length && j < owed.length) {
    const amountMinor = Math.min(owes[i].left, owed[j].left);
    transfers.push({ fromPersonId: owes[i].personId, toPersonId: owed[j].personId, amountMinor });
    owes[i].left -= amountMinor;
    owed[j].left -= amountMinor;
    if (owes[i].left === 0) i++;
    if (owed[j].left === 0) j++;
  }
  return transfers;
}
