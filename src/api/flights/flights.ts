/**
 * Flight lookup with AeroDataBox, through our own server
 * (supabase/functions/flights). The key is there, not in the app.
 */

import { useMutation } from '@tanstack/react-query';

import { ExpectedError, messageOf } from '@/lib/error';
import { getT } from '@/lib/i18n';
import { readAnswer } from '@/lib/online';
import { callFunction, RefusedError } from '@/lib/supabase';

import { flightsAnswer, type FlightAnswer, type FlightEnd, type FlightInfo } from './flights-types';

/** '2026-09-10 08:20+09:00' -> { date: '2026-09-10', time: '08:20' } */
function splitLocal(value?: string | null): { date: string | null; time: string | null } {
  if (!value) return { date: null, time: null };
  const match = value.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/);
  return match ? { date: match[1], time: match[2] } : { date: null, time: null };
}

/** '2026-09-09 23:20Z' -> epoch ms, or null. */
function utcMs(value?: string | null): number | null {
  if (!value) return null;
  const iso = value.trim().replace(' ', 'T').replace(/Z$/, 'Z');
  const ms = Date.parse(iso.endsWith('Z') ? iso : `${iso}Z`);
  return Number.isNaN(ms) ? null : ms;
}

/** The most current time the API has, when one differs from the schedule. */
function revisedTime(end: FlightEnd) {
  return end.revisedTime ?? end.predictedTime;
}

function toFlightInfo(flight: FlightAnswer, now: Date = new Date()): FlightInfo {
  const dep = flight.departure;
  const arr = flight.arrival;
  const depLocal = splitLocal(dep.scheduledTime?.local);
  const arrLocal = splitLocal(arr.scheduledTime?.local);

  // Duration is the scheduled block time, not today's delay.
  const depMs = utcMs(dep.scheduledTime?.utc);
  const arrMs = utcMs(arr.scheduledTime?.utc);

  const depRevised = splitLocal(revisedTime(dep)?.local);
  const arrRevised = splitLocal(revisedTime(arr)?.local);

  return {
    number: flight.number.replace(/\s+/g, ' ').trim(),
    airline: flight.airline?.name ?? null,
    aircraft: flight.aircraft?.model ?? null,
    distanceKm: flight.greatCircleDistance?.km ?? null,
    status: flight.status ?? null,

    fromIata: dep.airport.iata ?? null,
    fromName: dep.airport.name ?? null,
    fromCity: dep.airport.municipalityName ?? null,
    fromCountry: dep.airport.countryCode ?? null,
    fromTerminal: dep.terminal ?? null,
    fromGate: dep.gate ?? null,
    fromLat: dep.airport.location?.lat ?? null,
    fromLon: dep.airport.location?.lon ?? null,
    departDate: depLocal.date,
    departTime: depLocal.time,

    toIata: arr.airport.iata ?? null,
    toName: arr.airport.name ?? null,
    toCity: arr.airport.municipalityName ?? null,
    toCountry: arr.airport.countryCode ?? null,
    toTerminal: arr.terminal ?? null,
    toGate: arr.gate ?? null,
    toLat: arr.airport.location?.lat ?? null,
    toLon: arr.airport.location?.lon ?? null,
    arriveDate: arrLocal.date,
    arriveTime: arrLocal.time,

    // Only report a revision when it actually differs from the schedule.
    departRevisedTime: depRevised.time && depRevised.time !== depLocal.time ? depRevised.time : null,
    arriveRevisedTime: arrRevised.time && arrRevised.time !== arrLocal.time ? arrRevised.time : null,

    durationMinutes: depMs !== null && arrMs !== null && arrMs > depMs
      ? Math.round((arrMs - depMs) / 60_000)
      : null,
    checkedAt: now.toISOString(),
  };
}

/** '2026-09-10' — the API wants a plain local date. */
function isValidDate(date: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(date);
}

/**
 * Looks up every leg published under a flight number on a date.
 *
 * A number can return more than one leg (a tag flight, or the return), so this
 * hands back all of them and lets the caller choose rather than guessing.
 * Throws with a text to show when it did not work.
 */
export async function lookupFlight(flightNumber: string, date: string): Promise<FlightInfo[]> {
  const t = getT();
  const number = flightNumber.replace(/\s+/g, '').toUpperCase();
  if (!number || !isValidDate(date)) throw new ExpectedError(t('Enter a flight number and a date first.'));

  const answer = await callFunction('flights', { number, date }).catch((error) => {
    const reason = error instanceof RefusedError ? error.reason : null;
    // The free plan limits per second as well as per month.
    if (reason === 'busy') throw new ExpectedError(t('Too many lookups just now — try again in a moment.'));
    if (reason === 'too_many') {
      throw new ExpectedError(t('You used all your flight lookups for this month. You can still type it in.'));
    }
    // Not something a flight number can look like.
    if (reason === 'bad_request') return [];
    const text = t('Could not reach the flight service.');
    throw reason ? new Error(text, { cause: error }) : new ExpectedError(text);
  });

  const legs = readAnswer(flightsAnswer, [answer].flat(), t('Could not reach the flight service.'));
  if (!legs.length) throw new ExpectedError(t('No {number} found on that date.', { number }));
  return legs.map((leg) => toFlightInfo(leg));
}

/** Asks for a flight by its number and day, only when you press the button: the free plan is limited. */
export function useFlightLookup() {
  const lookup = useMutation({
    mutationFn: ({ code, date }: { code: string; date: string }) => lookupFlight(code, date),
  });
  return {
    busy: lookup.isPending,
    problem: lookup.error ? messageOf(lookup.error) : null,
    /** Every leg with that number. Empty when it did not work: `problem` says why. */
    find: (code: string, date: string) => lookup.mutateAsync({ code, date }).catch((): FlightInfo[] => []),
    clearProblem: lookup.reset,
  };
}
