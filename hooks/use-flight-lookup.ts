import { useState } from 'react';

import { lookupFlight, type FlightInfo } from '@/lib/flight-lookup';

/** Asks for a flight by its number and day, and keeps if it is busy and what went wrong. */
export function useFlightLookup() {
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  /** Every leg with that number. Empty when it did not work: `problem` says why. */
  const find = async (code: string, date: string): Promise<FlightInfo[]> => {
    setBusy(true);
    setProblem(null);
    const result = await lookupFlight(code, date);
    setBusy(false);
    if (result.ok) return result.flights;
    setProblem(result.message);
    return [];
  };

  return { busy, problem, find, clearProblem: () => setProblem(null) };
}
