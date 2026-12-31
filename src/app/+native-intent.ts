import { clearInitialURL, getLinkingURL } from 'expo-linking';

/**
 * expo-router calls this for every link that opens the app.
 *
 * On Android the router waits only 150 ms for the first link, then opens the
 * home screen, so a slow start can lose an invite. expo-linking has the link
 * at once. It is cleared after use, so an old invite never opens again.
 *
 * Anyone can send a link. One with broken % codes can keep the router busy for
 * minutes (decode-uri-component), so it opens the home screen instead.
 */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string {
  const link = initial ? getLinkingURL() : null;
  clearInitialURL();
  const opened = link ?? path;
  try {
    decodeURIComponent(opened);
    return opened;
  } catch {
    return '/';
  }
}
