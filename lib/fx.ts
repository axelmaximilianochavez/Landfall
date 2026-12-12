/**
 * Exchange rates. Both sources are free and need no key.
 *
 * - Frankfurter (frankfurter.dev): European Central Bank rates, ~30
 *   currencies, any past day. A future day or today before the ECB publishes
 *   (~16:00 CET) gets the latest rate.
 * - Backup: fawazahmed0/currency-api on jsDelivr, 200+ currencies. Used when
 *   Frankfurter does not have the currency (TWD, VND…) or is down.
 *
 * Both are mid-market rates. A card usually charges 1.6–3% more.
 */

import { toISODate } from './date';

const FRANKFURTER = 'https://api.frankfurter.dev/v1';
const BACKUP = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api';

// One answer per pair and day for the life of the app run. A past day's
// rate never changes.
const cache = new Map<string, Promise<number | null>>();

/** 1 `from` in `to` on `date` ('YYYY-MM-DD'). Null when no source answers. */
export function getRate(from: string, to: string, date: string): Promise<number | null> {
  if (from === to) return Promise.resolve(1);

  const key = `${from}-${to}-${date}`;
  const hit = cache.get(key);
  if (hit) return hit;

  const request = fetchFrankfurter(from, to, date).then(
    (rate) => rate ?? fetchBackup(from, to, date)
  );
  cache.set(key, request);
  // A failure (offline, say) should be retried next time, not remembered.
  request.then((rate) => {
    if (rate === null) cache.delete(key);
  });
  return request;
}

async function fetchFrankfurter(from: string, to: string, date: string): Promise<number | null> {
  try {
    const response = await fetch(`${FRANKFURTER}/${date}?from=${from}&to=${to}`);
    if (!response.ok) return null;
    const data = (await response.json()) as { rates?: Record<string, number> };
    return validRate(data.rates?.[to]);
  } catch {
    return null;
  }
}

async function fetchBackup(from: string, to: string, date: string): Promise<number | null> {
  // Each day is an npm version. Today's may not be out yet, so use latest.
  const version = date >= toISODate(new Date()) ? 'latest' : date;
  const base = from.toLowerCase();
  try {
    const response = await fetch(`${BACKUP}@${version}/v1/currencies/${base}.json`);
    if (!response.ok) return null;
    const data = (await response.json()) as Record<string, Record<string, number> | undefined>;
    return validRate(data[base]?.[to.toLowerCase()]);
  } catch {
    return null;
  }
}

function validRate(rate: unknown): number | null {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0 ? rate : null;
}
