import { useState } from 'react';

import { isDatabaseAvailable } from '@/db';
import { createTrip } from '@/db/queries/trips';
import type { EventKind } from '@/db/schema';
import { DEFAULT_CURRENCY } from '@/lib/currencies';
import {
  BLANK_EVENT,
  dayOf,
  eventFromState,
  hasDestinations,
  isOneDay,
  missingInEvent,
  type EventFormState,
} from '@/lib/event-form';
import { EVENT_KINDS } from '@/lib/features';
import { useT } from '@/lib/i18n';
import { useProfile } from '@/lib/profile';
import { trySave } from '@/lib/save';

/** Everything the New event form knows and can do. The page only draws it. */
export function useEventForm() {
  const t = useT();
  const { profile } = useProfile();
  const [state, setState] = useState(BLANK_EVENT);
  const patch = (changes: Partial<EventFormState>) => setState((now) => ({ ...now, ...changes }));

  const defaultCurrency = profile?.currency ?? DEFAULT_CURRENCY;
  const baseCurrency = state.currency ?? defaultCurrency;
  const missing = isDatabaseAvailable
    ? missingInEvent(t, state)
    : t('The database is unavailable on web — run on iOS or Android to create an event.');

  return {
    state,
    patch,
    /** Each kind starts with its own features. */
    pickKind: (kind: EventKind) => patch({ kind, features: EVENT_KINDS[kind].features }),
    oneDay: isOneDay(state),
    day: dayOf(state),
    // Back on Trip, an old end could be before this day.
    pickDay: (startDate: string | null) => patch({ startDate, endDate: null }),
    withDestinations: hasDestinations(state),
    defaultCurrency,
    baseCurrency,
    /** What to fill in first. null: it can be created. */
    missing,
    /** The id of the new event. null: it is not saved. */
    save: (): string | null => {
      let id: string | null = null;
      trySave(() => {
        id = createTrip({
          ...eventFromState(state),
          baseCurrency,
          selfName: profile?.name,
          selfPhoto: profile?.photo,
        });
      });
      return id;
    },
  };
}
