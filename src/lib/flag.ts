/** 'JP' → '🇯🇵', built from the two letters, so no images are needed. '' for anything else. */
export function flagOf(country?: string | null): string {
  if (country?.length !== 2) return '';
  return String.fromCodePoint(...[...country.toUpperCase()].map((letter) => 0x1f1e6 + letter.charCodeAt(0) - 65));
}
