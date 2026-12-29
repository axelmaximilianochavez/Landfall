import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getT, type Label } from '@/lib/i18n';
import type { TripTarget } from '@/lib/open-trip';
import { REMINDER_PREFIX, type Reminder } from '@/lib/reminders';

/**
 * Everything that touches expo-notifications, in one file that is only ever
 * loaded on demand (components/organisms/account/reminders.tsx, lib/friend-alerts.ts).
 *
 * Expo Go on Android throws the moment expo-notifications is imported, local
 * notifications or not, so a static import anywhere in the tree would take the
 * whole app down there.
 */

/**
 * The two kinds in Android's own settings, where each can be silenced.
 *
 * Android never changes the sound of a channel. For another sound, give the
 * channel a new name and put the last one in `before`.
 */
const CHANNELS = {
  'reminders-takeoff': {
    name: 'Event reminders',
    description: 'Before a flight, a train, a check-in or a planned place.',
    sound: 'landfall_takeoff.wav',
    before: 'trip-reminders',
  },
  'friends-landing': {
    name: "Friends' changes",
    description: 'When someone joins or changes an event you share, pays you, or asks you to pay.',
    sound: 'landfall_landing.wav',
    before: 'friend-alerts',
  },
} satisfies Record<string, { name: Label; description: Label; sound: string; before: string }>;
type Channel = keyof typeof CHANNELS;
const REMINDERS: Channel = 'reminders-takeoff';
const FRIENDS: Channel = 'friends-landing';

// A reminder that comes due while the app is open still shows as a banner.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

/** Changes whenever anything the user would see or hear changes, so an edited time or title reschedules. */
function fingerprint(reminder: Reminder): string {
  return `${REMINDERS}|${reminder.fireAt.getTime()}|${reminder.title}|${reminder.body}`;
}

const channelsReady = new Set<string>();

async function ensureChannel(channel: Channel) {
  const t = getT();
  // Again after a new language: the names show in Android's settings.
  const ready = `${channel}:${t.language}`;
  if (Platform.OS !== 'android' || channelsReady.has(ready)) return;
  const { name, description, sound, before } = CHANNELS[channel];
  // Someone who silenced the last one does not want to hear this one.
  const last = await Notifications.getNotificationChannelAsync(before);
  await Notifications.setNotificationChannelAsync(channel, {
    name: t(name),
    description: t(description),
    sound,
    importance: last?.importance ?? Notifications.AndroidImportance.HIGH,
  });
  channelsReady.add(ready);
}

/** Takes the last channel out of Android's settings. Only when nothing is sent to it any more. */
async function dropLastChannel(channel: Channel) {
  if (Platform.OS === 'android') await Notifications.deleteNotificationChannelAsync(CHANNELS[channel].before);
}

/** Asks once, and only when there is actually something to remind about. */
async function ensurePermission(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** True when the user said no, so only Android's settings can turn them on. */
export async function notificationsBlocked(): Promise<boolean> {
  const current = await Notifications.getPermissionsAsync();
  return !current.granted && !current.canAskAgain;
}

/** Where the server sends messages for this phone. Null when not allowed. */
export async function pushAddress(): Promise<{ token: string; channel: string } | null> {
  await ensureChannel(FRIENDS);
  if (!(await ensurePermission())) return null;
  const projectId = Constants.expoConfig?.extra?.eas?.projectId;
  return { token: (await Notifications.getExpoPushTokenAsync({ projectId })).data, channel: FRIENDS };
}

/** Call it once the server has the address from `pushAddress`. */
export const pushAddressSaved = () => dropLastChannel(FRIENDS);

/**
 * Brings the phone's scheduled reminders in line with the plan.
 *
 * A reconcile rather than cancel-all-and-reschedule: an untouched reminder is
 * left exactly as it is, and only what changed is cancelled or added.
 */
async function reconcile(plan: Reminder[]) {
  await ensureChannel(REMINDERS);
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
  await dropLastChannel(REMINDERS);

  const missing = plan.filter((reminder) => !upToDate.has(reminder.identifier));
  if (!missing.length || !(await ensurePermission())) return;

  for (const reminder of missing) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.identifier,
      content: {
        title: reminder.title,
        body: reminder.body,
        sound: CHANNELS[REMINDERS].sound, // Android before 8 and iPhone have no channels
        data: { tripId: reminder.tripId, itemId: reminder.itemId, fingerprint: fingerprint(reminder) },
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.fireAt,
        channelId: REMINDERS,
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

/** Takes back every reminder, and every message still on the phone's list. */
export async function clearNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await Notifications.dismissAllNotificationsAsync();
}

/** A reminder opens its item, a payment Settle up, an album the details, any other change the trip. */
function tapOf(response: Notifications.NotificationResponse | null): TripTarget | null {
  if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return null;
  const { tripId, itemId, screen } = response.notification.request.content.data ?? {};
  if (typeof tripId !== 'string') return null;
  if (typeof itemId === 'string') return { tripId, itemId };
  return screen === 'settle' || screen === 'details' ? { tripId, screen } : { tripId };
}

/** Removes the messages about this trip, or about all, from the phone's list. */
export async function dismissFriendAlerts(tripId?: string): Promise<void> {
  for (const { request } of await Notifications.getPresentedNotificationsAsync()) {
    const data = request.content.data;
    if (data?.type === 'trip-change' && (!tripId || data.tripId === tripId)) {
      await Notifications.dismissNotificationAsync(request.identifier);
    }
  }
}

/** Calls `onAlert` when a friend's change arrives while the app is open. */
export function listenForFriendAlerts(onAlert: () => void): () => void {
  const subscription = Notifications.addNotificationReceivedListener(({ request }) => {
    if (request.content.data?.type === 'trip-change') onAlert();
  });
  return () => subscription.remove();
}

/**
 * Calls `onTap` for the tap that launched the app, then for every tap after.
 * Returns the unsubscribe.
 */
export function listenForTaps(onTap: (tap: TripTarget) => void): () => void {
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
