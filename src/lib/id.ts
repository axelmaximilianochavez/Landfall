import { randomUUID } from 'expo-crypto';
import { v5 } from 'uuid';

/**
 * Row ids are client-generated UUIDs, never autoincrement — see db/schema/_base.ts.
 * That way a device can create rows offline without colliding with the server.
 */
export function newId(): string {
  return randomUUID();
}

// Never change this: ids already saved were made with it.
const PAIR_NAMESPACE = 'ea1bb38c-2e41-4909-bfb8-34d5185516b0';

/**
 * The same id for the same pair on every phone, e.g. (expense, person).
 * If two phones add the same person offline, they write the same row,
 * not two rows that clash on the server.
 */
export function pairId(parentId: string, personId: string): string {
  return v5(`${parentId}:${personId}`, PAIR_NAMESPACE);
}
