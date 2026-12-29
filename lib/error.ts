import { getT } from './i18n';

/** What went wrong, in words for the screen. `fallback` is for something thrown that is not an Error. */
export function messageOf(error: unknown, fallback?: string): string {
  return error instanceof Error ? error.message : (fallback ?? getT()('Something went wrong. Try again.'));
}
