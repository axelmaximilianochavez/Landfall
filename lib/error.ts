import { getT } from './i18n';

/** What went wrong, in words for the screen. `fallback` is for something thrown that is not an Error. */
export function messageOf(error: unknown, fallback?: string): string {
  return error instanceof Error ? error.message : (fallback ?? getT()('Something went wrong. Try again.'));
}

/**
 * Every error an ErrorBoundary catches comes here. Only this phone sees it for now.
 *
 * TODO: send it to Sentry, to know what broke on someone else's phone. Free up to 5,000 a month.
 * 1. `pnpm dlx sentry@latest wizard reactNative` adds the package and Sentry.init in app/_layout.tsx.
 *    SENTRY_AUTH_TOKEN is a secret: only in the EAS environment variables, never in git.
 * 2. Here: `Sentry.captureException(error, { tags: { where }, extra: { componentStack } })`.
 * 3. Leave out errors from having no internet, and send no names, emails, places or amounts.
 * 4. Name Sentry in the privacy policy first (lib/privacy.ts). Then make a new build.
 * Guide: https://docs.expo.dev/guides/using-sentry/
 */
export function logError(error: Error, where: string, componentStack?: string | null) {
  console.error(`[${where}]`, error, componentStack);
}
