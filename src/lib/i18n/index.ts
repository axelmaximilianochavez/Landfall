import { savedChoice } from '../saved-choice';
import { en } from './en';
import { es } from './es';
import { ja } from './ja';

/**
 * The app's language.
 *
 * The English text is the key: `t('Settle up')`. The other languages are in
 * es.ts and ja.ts, and TypeScript fails when one of them misses a text.
 * `{name}` marks a value: `t('Ask {name}', { name })`.
 *
 * On screens use `useT()`. Helpers that make text take `t` as their first
 * argument. `getT()` is for code outside a screen, like an error message.
 */
export type Language = 'en' | 'ja' | 'es';

/** Every text in the app, in English. */
export type Key = keyof typeof es;

type Values<Text extends string> = Text extends `${string}{${infer Name}}${infer Rest}` ? Name | Values<Rest> : never;

/** Texts with no `{value}` in them, for labels kept in a list. */
export type Label = { [K in Key]: [Values<K>] extends [never] ? K : never }[Key];
/** Texts with only `{n}`, for `plural`. */
type Counted = { [K in Key]: [Values<K>] extends ['n'] ? (['n'] extends [Values<K>] ? K : never) : never }[Key];

export type T = {
  <K extends Key>(text: K, ...values: [Values<K>] extends [never] ? [] : [Record<Values<K>, string | number>]): string;
  language: Language;
};

function translator(language: Language, words: Partial<Record<Key, string>>): T {
  const t = (text: Key, values: Record<string, string | number> = {}) =>
    (words[text] ?? text).replace(/\{(\w+)\}/g, (_, name: string) => String(values[name]));
  return Object.assign(t, { language });
}

const TRANSLATORS: Record<Language, T> = {
  en: translator('en', en),
  ja: translator('ja', ja),
  es: translator('es', es),
};

/** '1 person' or '3 people'. */
export function plural(t: T, n: number, one: Label, many: Counted): string {
  return n === 1 ? t(one) : (t as (text: Counted, values: { n: number }) => string)(many, { n });
}

/** The phone's own language when the app has it, else English. */
function phoneLanguage(): Language {
  try {
    const code = Intl.NumberFormat().resolvedOptions().locale.split('-')[0];
    return code in TRANSLATORS ? (code as Language) : 'en';
  } catch {
    return 'en';
  }
}

// Until a language is picked in Settings, the app follows the phone.
const choice = savedChoice('landfall.language.v1', Object.keys(TRANSLATORS) as Language[], phoneLanguage());

export const translatorFor = (language: Language): T => TRANSLATORS[language];
export const getT = (): T => TRANSLATORS[choice.get()];
export const useT = (): T => TRANSLATORS[choice.useChoice()];
export const setLanguage = choice.pick;
export const useSavedLanguage = choice.useSaved;
