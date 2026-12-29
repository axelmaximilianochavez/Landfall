import * as Haptics from 'expo-haptics';

/** Not every phone can vibrate, and that is fine. */
const quietly = (buzz: Promise<void>) => void buzz.catch(() => {});

/** Small vibrations. The same feeling always means the same thing. */
export const haptics = {
  /** Picked one of a few, or moved something. */
  pick: () => quietly(Haptics.selectionAsync()),
  /** A long press or a swipe was felt. */
  press: () => quietly(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  /** It worked. */
  done: () => quietly(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
};
