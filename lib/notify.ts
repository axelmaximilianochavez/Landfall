import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { REMINDER_PREFIX, type Reminder } from '@/lib/reminders';

/**
 * Everything that touches expo-notifications, in one file that is only ever
 * loaded on demand (components/reminders.tsx).
 *
 * Expo Go on Android throws the moment expo-notifications is imported, local
 * notifications or not, so a static import anywhere in the tree would take the
 * whole app down there.
 */

const CHANNEL = 'trip-reminders';

// A reminder that comes due while the app is open still shows as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Changes whenever anything the user would see changes, so an edited time or title reschedules. */
function fingerprint(reminder: Reminder): string {
  return `${reminder.fireAt.getTime()}|${reminder.title}|${reminder.body}`;
}

let channelReady = false;

async function ensureChannel() {
  if (Platform.OS !== 'android' || channelReady) return;
  await Notifications.setNotificationChannelAsync(CHANNEL, {
    name: 'Trip reminders',
    description: 'Before a flight, a train, a check-in or a planned place.',
    importance: Notifications.AndroidImportance.HIGH,
  });
  channelReady = true;
}

/** Asks once, and only when there is actually something to remind about. */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/**
 * Brings the phone's scheduled reminders in line with the plan.
 *
 * A reconcile rather than cancel-all-and-reschedule: an untouched reminder is
 * left exactly as it is, and only what changed is cancelled or added.
 */
async function reconcile(plan: Reminder[]) {
  await ensureChannel();
  const wanted = new Map(plan.map((reminder) => [reminder.identifier, reminder]));
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).filter((n) =>
    n.identifier.startsWith(REMINDER_PREFIX)
  );

  const upToDate = new Set<string>();
  for (const notification of scheduled) {
    const reminder = wanted.get(notification.identifier);
    if (reminder && notification.content.data?.fingerprint === fingerprint(reminder)) {
      upToDate.add(notification.identifier);
    } else {
      await Notifications.cancelScheduledNotificationAsync(notification.identifier);
    }
  }

  const missing = plan.filter((reminder) => !upToDate.has(reminder.identifier));
  if (!missing.length || !(await ensurePermission())) return;

  for (const reminder of missing) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.identifier,
      content: {
        title: reminder.title,
        body: reminder.body,
        data: { tripId: reminder.tripId, itemId: reminder.itemId, fingerprint: fingerprint(reminder) },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
        channelId: CHANNEL,
      },
    });
  }
}

// One reconcile at a time: two overlapping runs could each see a reminder as
// missing and schedule it twice.
let queue: Promise<void> = Promise.resolve();
export function syncReminders(plan: Reminder[]) {
  queue = queue.then(() => reconcile(plan)).catch(() => {});
}


export type ReminderTap = { tripId: string; itemId: string };

function tapOf(response: Notifications.NotificationResponse | null): ReminderTap | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const { tripId, itemId } = response.notification.request.content.data ?? {};
  return typeof tripId === 'string' && typeof itemId === 'string' ? { tripId, itemId } : null;
}

/**
 * Calls `onTap` for the tap that launched the app, then for every tap after.
 * Returns the unsubscribe.
 */
export function listenForTaps(onTap: (tap: ReminderTap) => void): () => void {
  const launch = Notifications.getLastNotificationResponse();
  const first = tapOf(launch);
  if (first) {
    onTap(first);
    Notifications.clearLastNotificationResponseAsync().catch(() => {});
  }
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const tap = tapOf(response);
    if (tap) onTap(tap);
  });
  return () => subscription.remove();
}
