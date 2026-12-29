import { prettifyError, type ZodType } from 'zod';

import { ExpectedError } from './error';
import { getT } from './i18n';

/** How long one call may take, with its whole answer. */
const LIMIT_MS = 20_000;
/** The same for a photo, which is slow on a bad connection. */
export const FILE_LIMIT_MS = 120_000;

/** Nobody answered: no internet, or too slow. */
export const noAnswer = () => new ExpectedError(getT()('No answer. Check your connection.'));

/**
 * fetch with a time limit: without one, React Native waits for ever. Every call
 * to the internet uses this. Throws noAnswer() when nothing came back.
 */
export async function fetchInTime(
  url: RequestInfo | URL,
  init?: RequestInit,
  limitMs = LIMIT_MS
): Promise<Response> {
  const late = AbortSignal.timeout(limitMs);
  const stopped = init?.signal;
  try {
    return await fetch(url, { ...init, signal: stopped ? AbortSignal.any([stopped, late]) : late });
  } catch (error) {
    // The caller stopped it, for example because you typed on.
    if (stopped?.aborted) throw error;
    const lost = noAnswer();
    // Supabase repeats a failed read 3 times, but not one with this name. See also retryOnce.
    if (late.aborted) lost.name = 'AbortError';
    throw lost;
  }
}

/**
 * Checks an answer from the internet with its Zod schema, so a wrong one stops
 * here. `text` is for people. The log gets the wrong field, never its value.
 */
export function readAnswer<T>(schema: ZodType<T>, answer: unknown, text?: string): T {
  const read = schema.safeParse(answer);
  if (read.success) return read.data;
  throw new Error(text ?? getT()('Something went wrong. Try again.'), { cause: new Error(prettifyError(read.error)) });
}
