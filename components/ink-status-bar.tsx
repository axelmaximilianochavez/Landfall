import { useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

/** Light clock and icons, while a screen with a dark top is in front. */
export function InkStatusBar() {
  return useIsFocused() ? <StatusBar style="light" /> : null;
}
