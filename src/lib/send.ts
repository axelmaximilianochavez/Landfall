import { Linking } from 'react-native';

import type { T } from './i18n';

/** Opens another app with the message ready. Landfall itself sends nothing. Throws words for the screen. */
async function openWith(url: string, problem: string): Promise<void> {
  try {
    await Linking.openURL(url);
  } catch {
    throw new Error(problem);
  }
}

/** No phone numbers yet, so WhatsApp asks which chat to send it to. */
export const openWhatsApp = (t: T, message: string) =>
  openWith(
    `https://wa.me/?text=${encodeURIComponent(message)}`,
    t("Couldn't open WhatsApp. Check that it's installed.")
  );

export const openEmail = (t: T, to: string, subject: string, message: string) =>
  openWith(
    `mailto:${to}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(message)}`,
    t("Couldn't open an email app.")
  );
