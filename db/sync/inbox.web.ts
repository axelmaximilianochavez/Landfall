// Web does not sync (see index.web.ts), so nothing arrives.
import type { Notice } from '@/lib/notices';

const NONE: Notice[] = [];

export const useInbox = (): Notice[] => NONE;
export function useInboxSeen(_tripId: string): void {}
export async function loadInbox(): Promise<void> {}
export async function seeInbox(_tripId?: string): Promise<void> {}
