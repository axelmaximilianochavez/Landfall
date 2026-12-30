import { useFlightLookup } from '@/api/flights/flights';
import { updateItemDetails, type TimelineItem } from '@/db/queries/trip';
import { toISODate } from '@/lib/date';
import type { RefreshedFields } from '@/lib/flight';
import { trySave } from '@/lib/save';

/**
 * Checks a saved flight again. By hand, not on its own: the free plan is
 * limited, and only the gate, the terminal and today's delay ever change.
 */
export function useFlightRefresh(item: TimelineItem) {
  const { busy, problem, find } = useFlightLookup();
  const flight = item.details?.kind === 'flight' ? item.details : null;
  const { startAt } = item;

  const refresh = async () => {
    if (!flight?.flightNumber || !startAt) return;
    const legs = await find(flight.flightNumber, toISODate(startAt));
    // The leg we already have, so the flight back cannot take its place.
    const leg = legs.find(({ fromIata, toIata }) => fromIata === flight.from && toIata === flight.to) ?? legs[0];
    if (!leg) return;
    const fresh: RefreshedFields = {
      departureTerminal: leg.fromTerminal ?? flight.departureTerminal,
      arrivalTerminal: leg.toTerminal ?? flight.arrivalTerminal,
      gate: leg.fromGate ?? flight.gate,
      liveStatus: leg.status ?? undefined,
      revisedDeparture: leg.departRevisedTime ?? undefined,
      revisedArrival: leg.arriveRevisedTime ?? undefined,
      durationMinutes: leg.durationMinutes ?? flight.durationMinutes,
      lookedUpAt: leg.checkedAt,
    };
    trySave(() => updateItemDetails(item.id, { ...flight, ...fresh }));
  };

  return { canRefresh: !!flight?.flightNumber && !!startAt, refreshing: busy, problem, refresh };
}
