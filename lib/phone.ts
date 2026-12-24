import {
  AsYouType,
  getCountryCallingCode,
  getExampleNumber,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';
import examples from 'libphonenumber-js/mobile/examples';

import { COUNTRIES, ZONE_COUNTRY } from '@/lib/countries';
import type { T } from '@/lib/i18n';
import { COUNTRY_NAMES } from '@/lib/i18n/countries';

export type { CountryCode };

/** Japan → '+81'. */
export function dialCode(country: CountryCode): string {
  return `+${getCountryCallingCode(country)}`;
}

/** Japan → '🇯🇵', built from the two letters, so no images are needed. */
export function flagOf(country: CountryCode): string {
  return String.fromCodePoint(...[...country].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

export function countryName(t: T, country: CountryCode): string {
  if (t.language !== 'en') return COUNTRY_NAMES[t.language][country] ?? country;
  return COUNTRIES.find((c) => c.code === country)?.name ?? country;
}

/** Every country, A to Z in the app's language. The lists are already in order. */
export function countriesByName(t: T): CountryCode[] {
  if (t.language === 'en') return COUNTRIES.map((c) => c.code);
  return Object.keys(COUNTRY_NAMES[t.language]) as CountryCode[];
}

/**
 * Where the phone probably is. The time zone follows the network, so it moves
 * with you without asking for location. Then the language region, then US.
 */
export function guessCountry(): CountryCode {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone && ZONE_COUNTRY[zone]) return ZONE_COUNTRY[zone];
  } catch {
    // No Intl time zone on this engine: try the region next.
  }
  try {
    const region = Intl.NumberFormat()
      .resolvedOptions()
      .locale.match(/-([A-Z]{2})\b/)?.[1];
    const known = COUNTRIES.find((c) => c.code === region);
    if (known) return known.code;
  } catch {
    // Fall through to the default.
  }
  return 'US';
}

/** Formats while typing, like '090-1234-5678' for Japan. */
export function formatTyping(text: string, country: CountryCode): string {
  // Old dashes confuse the formatter when many digits arrive at once (paste).
  return new AsYouType(country).input(text.replace(/[^\d+]/g, ''));
}

/** A full, valid number as '+819012345678', or null. */
export function toE164(text: string, country: CountryCode): string | null {
  const parsed = parsePhoneNumberFromString(text, country);
  return parsed?.isValid() ? parsed.number : null;
}

/** '+819012345678' → Japan and '090-1234-5678', to fill the field again. */
export function splitE164(e164: string): { country: CountryCode; national: string } | null {
  const parsed = parsePhoneNumberFromString(e164);
  if (!parsed?.country) return null;
  return { country: parsed.country, national: parsed.formatNational() };
}

/** A sample number for the field, like '090-1234-5678'. */
export function phonePlaceholder(t: T, country: CountryCode): string {
  return getExampleNumber(country, examples)?.formatNational() ?? t('Phone number');
}
