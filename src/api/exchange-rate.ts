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

import { queryOptions, useQuery } from '@tanstack/react-query';

import { toISODate } from '@/lib/date';
import { fetchInTime } from '@/lib/online';

import { MINUTE, queryClient, retryOnce } from './query-client';

const FRANKFURTER = 'https://api.frankfurter.dev/v1';
const BACKUP = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api';

/** 1 `from` in `to` on `date` ('YYYY-MM-DD'). Throws when no source answers. */
async function fetchRate(from: string, to: string, date: string): Promise<number> {
  if (from === to) return 1;
  const rate = (await fetchFrankfurter(from, to, date)) ?? (await fetchBackup(from, to, date));
  if (rate === null) throw new Error(`No rate from ${from} to ${to}`);
  return rate;
}

async function fetchFrankfurter(from: string, to: string, date: string): Promise<number | null> {
  try {
    const response = await fetchInTime(`${FRANKFURTER}/${date}?from=${from}&to=${to}`);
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
  // The last source, so its error is the one to throw.
  const response = await fetchInTime(`${BACKUP}@${version}/v1/currencies/${base}.json`);
  if (!response.ok) return null;
  const data = (await response.json()) as Record<string, Record<string, number> | undefined>;
  return validRate(data[base]?.[to.toLowerCase()]);
}

function validRate(rate: unknown): number | null {
  return typeof rate === 'number' && Number.isFinite(rate) && rate > 0 ? rate : null;
}

const rateQuery = (from: string, to: string, date: string) =>
  queryOptions({
    queryKey: ['rate', from, to, date],
    queryFn: () => fetchRate(from, to, date),
    // A past day's rate never changes.
    staleTime: date < toISODate(new Date()) ? Infinity : 60 * MINUTE,
    retry: retryOnce,
  });

/** The rate, outside a component. Throws when no source answers. */
export const getRate = (from: string, to: string, date: string) => queryClient.fetchQuery(rateQuery(from, to, date));

/**
 * How much 1 `from` was in `to` on that day. undefined: still loading, or not
 * needed. null: nobody could say, for example offline.
 */
export function useExchangeRate(from: string, to: string, day: string, needed: boolean): number | null | undefined {
  const { data, isError } = useQuery({ ...rateQuery(from, to, day), enabled: needed });
  return data ?? (isError ? null : undefined);
}
