import type { ReminderSource } from '@/lib/reminders';

/** No database on web (see db/client.web.ts), so nothing to remind about. */
export function useReminderSources(): ReminderSource[] | undefined {
  return [];
}
