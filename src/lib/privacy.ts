import type { Language } from './i18n';

/**
 * The privacy policy, a page on axelchavez.com (portfolio repo,
 * public/landfall/privacy*.html). When the app starts to save or send
 * something new, change it there too, in every language.
 */
export function privacyUrl(language: Language): string {
  return `https://axelchavez.com/landfall/privacy${language === 'en' ? '' : `-${language}`}`;
}
