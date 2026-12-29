// One save writes many rows. This short wait sends them in one upload.
export const PUSH_AFTER_MS = 300;

/**
 * Uploads shortly after an edit. Android stops timers while the app is in the
 * background, so there, and when you leave the app, it uploads right away.
 */
export function pushSoon(push: () => void, inBackground: () => boolean) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const stop = () => {
    clearTimeout(timer);
    timer = undefined;
  };
  const pushNow = () => {
    stop();
    push();
  };
  return {
    edited() {
      stop();
      if (inBackground()) push();
      else timer = setTimeout(pushNow, PUSH_AFTER_MS);
    },
    /** You left the app: an edit that still waits goes now. */
    left() {
      if (timer) pushNow();
    },
    stop,
  };
}
