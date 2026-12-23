// Stands in for expo-notifications. Tests change `phone` and call `tap`.
export const phone = { granted: true, canAskAgain: true, token: 'ExponentPushToken[me]', channels: [] as string[] };

let onResponse: (response: unknown) => void = () => {};
export const tap = (data: unknown) =>
  onResponse({ actionIdentifier: 'default', notification: { request: { content: { data } } } });

export const DEFAULT_ACTION_IDENTIFIER = 'default';
export const AndroidImportance = { HIGH: 4 };
export const setNotificationHandler = () => {};
export const setNotificationChannelAsync = async (id: string) => void phone.channels.push(id);
export const getPermissionsAsync = async () => phone;
export const requestPermissionsAsync = async () => phone;
export const getExpoPushTokenAsync = async () => ({ data: phone.token });
export const getLastNotificationResponse = () => null;
export const addNotificationResponseReceivedListener = (listener: typeof onResponse) => {
  onResponse = listener;
  return { remove() {} };
};
