import { getT } from './i18n';

/** What went wrong, in words for the screen. `fallback` is for something thrown that is not an Error. */
export function messageOf(error: unknown, fallback?: string): string {
  return error instanceof Error ? error.message : (fallback ?? getT()('Something went wrong. Try again.'));
}

/**
 * People should read it, but nobody has to fix it: no internet, or an answer
 * like "this link is not valid any more". logError() leaves it out.
 */
export class ExpectedError extends Error {}

// Each problem once: some calls run every minute, and two places can catch one error.
const logged = new Set<string>();

/**
 * Every error we catch comes here. Only this phone sees it for now.
 *
 * TODO: send it to Sentry, to know what broke on someone else's phone. Free up to 5,000 a month.
 * 1. `pnpm dlx sentry@latest wizard reactNative` adds the package and Sentry.init in app/_layout.tsx.
 *    SENTRY_AUTH_TOKEN is a secret: only in the EAS environment variables, never in git.
 * 2. Here: `Sentry.captureException(error, { tags: { where }, extra: { componentStack } })`.
 * 3. Send no names, emails, places or amounts.
 * 4. Name Sentry in the privacy policy first (lib/privacy.ts). Then make a new build.
 * Guide: https://docs.expo.dev/guides/using-sentry/
 */
export function logError(caught: unknown, where: string, componentStack?: string | null) {
  if (caught instanceof ExpectedError) return;
  const error = caught instanceof Error ? caught : new Error(String(caught));
  const key = error.stack ?? error.message;
  if (logged.has(key)) return;
  logged.add(key);
  console.error(`[${where}]`, ...[error, error.cause, componentStack].filter(Boolean));
}
