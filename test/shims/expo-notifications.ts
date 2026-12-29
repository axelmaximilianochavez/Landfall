// Stands in for expo-notifications. Tests change `phone` and call `tap`.
type Channel = { sound?: string; importance: number };
export const phone = {
  granted: true,
  canAskAgain: true,
  token: 'ExponentPushToken[me]',
  channels: new Map<string, Channel>(),
};

/** Reminders waiting for their time. */
type Scheduled = { identifier: string; content: { sound?: string; data?: unknown }; trigger: { channelId?: string } };
export const scheduled = new Map<string, Scheduled>();
export const getAllScheduledNotificationsAsync = async () => [...scheduled.values()];
export const scheduleNotificationAsync = async (request: Scheduled) =>
  void scheduled.set(request.identifier, request);
export const cancelScheduledNotificationAsync = async (id: string) => void scheduled.delete(id);
export const SchedulableTriggerInputTypes = { DATE: 'date' };

/** Messages in the phone's list. */
export const shown = new Map<string, unknown>();
export const getPresentedNotificationsAsync = async () =>
  [...shown].map(([identifier, data]) => ({ request: { identifier, content: { data } } }));
export const dismissNotificationAsync = async (id: string) => void shown.delete(id);

let onResponse: (response: unknown) => void = () => {};
export const tap = (data: unknown) =>
  onResponse({ actionIdentifier: 'default', notification: { request: { content: { data } } } });

export const DEFAULT_ACTION_IDENTIFIER = 'default';
export const AndroidImportance = { NONE: 2, HIGH: 6 };
export const setNotificationHandler = () => {};
// Like Android: a channel that exists keeps its sound and importance.
export const setNotificationChannelAsync = async (id: string, channel: Channel) =>
  void phone.channels.set(id, phone.channels.get(id) ?? channel);
export const getNotificationChannelAsync = async (id: string) => phone.channels.get(id) ?? null;
export const deleteNotificationChannelAsync = async (id: string) => void phone.channels.delete(id);
export const getPermissionsAsync = async () => phone;
export const requestPermissionsAsync = async () => phone;
export const getExpoPushTokenAsync = async () => ({ data: phone.token });
export const getLastNotificationResponse = () => null;
export const addNotificationResponseReceivedListener = (listener: typeof onResponse) => {
  onResponse = listener;
  return { remove() {} };
};
