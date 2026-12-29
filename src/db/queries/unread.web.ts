import type { Unread } from '../schema';

/** No database on web (see db/client.web.ts), so nothing is ever new. */
export function useUnread(_tripId?: string): Unread[] {
  return [];
}

export function useSeen(_rows: Unread[]): void {}
