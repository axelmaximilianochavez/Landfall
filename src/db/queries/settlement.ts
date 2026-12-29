import { eq } from 'drizzle-orm';

import { newId } from '@/lib/id';

import { db } from '../client';
import { settlements } from '../schema';

export type NewSettlementInput = {
  tripId: string;
  fromPersonId: string;
  toPersonId: string;
  /** Minor units, in the trip's base currency. */
  amountMinor: number;
  currency: string;
};

/** Records that one person paid another back. */
export function recordSettlement(input: NewSettlementInput): string {
  const id = newId();
  db.insert(settlements)
    .values({ id, ...input, paidAt: new Date() })
    .run();
  return id;
}

/** Undoes a recorded payment. Soft delete, so a future sync sees it. */
export function deleteSettlement(settlementId: string): void {
  db.update(settlements)
    .set({ deletedAt: new Date() })
    .where(eq(settlements.id, settlementId))
    .run();
}
