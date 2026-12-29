import * as WebBrowser from 'expo-web-browser';
import { Linking, Platform } from 'react-native';

import { mapsUrlFor } from './places';

const openOutside = (url: string) => void Linking.openURL(url).catch(() => {});

/**
 * Web pages open inside the app, so Back returns here. Anything else (a maps
 * or tel: link someone pasted) goes to the app that owns it.
 */
export function openLink(url: string): void {
  if (/^https?:/i.test(url)) WebBrowser.openBrowserAsync(url).catch(() => {});
  else openOutside(url);
}

/** Opens the exact place in Maps, by its coordinates and place id. */
export function openPlace(place: Parameters<typeof mapsUrlFor>[0]): void {
  openOutside(mapsUrlFor(place));
}

/** Looks for an address or a name in the phone's maps app. */
export function searchMaps(text: string): void {
  const query = encodeURIComponent(text);
  openOutside(
    Platform.select({
      ios: `maps://?q=${query}`,
      android: `geo:0,0?q=${query}`,
      default: `https://www.google.com/maps/search/?api=1&query=${query}`,
    })
  );
}
