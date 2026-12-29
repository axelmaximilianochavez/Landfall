import { db } from '../client';
import { getState, setState } from './engine';

// Keep using a link while it has at least this long left (links last 14 days).
export const KEEP_IF_LEFT_MS = 3 * 24 * 60 * 60 * 1000;

/**
 * The trip's invite link saved on this phone, if it still has 3+ days left.
 * No network, so the card can show it at once (see api/invites/invites.ts).
 */
export function savedInvite(tripId: string): string | null {
  const value = getState(db, `invite:${tripId}`);
  if (!value) return null;
  const saved = JSON.parse(value) as { token: string; expiresAt: number };
  return saved.expiresAt - Date.now() > KEEP_IF_LEFT_MS ? saved.token : null;
}

/** Saves the trip's link and when it stops working. Returns the token. */
export function saveInvite(tripId: string, token: string, expiresAt: number): string {
  setState(db, `invite:${tripId}`, JSON.stringify({ token, expiresAt }));
  return token;
}
