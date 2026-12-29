import { useState } from 'react';

import { useFlightLookup } from '@/api/flights/flights';
import type { FlightInfo } from '@/api/flights/flights-types';
import { createItem, updateItem, type FullTrip, type TimelineItem } from '@/db/queries/trip';
import { useT } from '@/lib/i18n';
import {
  applyFlightInfo,
  formStateFromItem,
  isTransitKind,
  itemPayloadFromState,
  missingInItem,
  type ItemFormState,
} from '@/lib/item-form';
import { pinOf, type PickedPlace } from '@/lib/pin';
import { trySave } from '@/lib/save';
import { segmentForDate } from '@/lib/timeline';

type TextKey = Exclude<
  { [Key in keyof ItemFormState]: ItemFormState[Key] extends string ? Key : never }[keyof ItemFormState],
  'kind'
>;
type DateKey = 'date' | 'time' | 'endDate' | 'endTime';

/** Everything the item form knows and can do. The form itself only draws it. */
export function useItemForm(trip: FullTrip, item?: TimelineItem) {
  const t = useT();
  const [state, setState] = useState(() => formStateFromItem(item));
  const patch = (changes: Partial<ItemFormState>) => setState((now) => ({ ...now, ...changes }));
  const { kind, code, date } = state;

  // The pin behind the address, when it came from the address search.
  const [place, setPlace] = useState<PickedPlace | null>(() => pinOf(item?.fromPlace ?? null));

  // Until you pick a destination, the date decides. An item that exists has
  // its destination already, so opening it never moves it.
  const [segmentPicked, setSegmentPicked] = useState(!!item);
  const segmentId = segmentPicked ? state.segmentId : (segmentForDate(date, trip.segments)?.id ?? null);

  const personIds = state.personIds ?? trip.people.map((person) => person.id);

  const lookup = useFlightLookup();
  // More than one leg can share a flight number, so we ask rather than guess.
  const [legs, setLegs] = useState<FlightInfo[]>([]);

  const values = {
    ...itemPayloadFromState(state),
    segmentId,
    personIds,
    // A flight or a train has no address, so its place is left alone. Else the
    // pin stays only while the field still shows the address it came from.
    place: isTransitKind(kind) ? undefined : place?.address === state.address.trim() ? place : null,
  };
  // What the form holds now, to notice when an edit changed nothing.
  const draft = JSON.stringify(values);
  const [firstDraft] = useState(draft);

  const pickSegment = (id: string | null) => {
    setSegmentPicked(true);
    patch({ segmentId: id });
  };

  const pickLeg = (leg: FlightInfo) => {
    setState((now) => applyFlightInfo(now, leg));
    setLegs([]);
    lookup.clearProblem();
  };

  return {
    state,
    patch,
    /** What a text box needs for one of the fields. */
    text: (key: TextKey) => ({ value: state[key], onChangeText: (value: string) => patch({ [key]: value }) }),
    /** The same for a date or a time. */
    when: (key: DateKey) => ({ value: state[key], onChange: (value: string | null) => patch({ [key]: value }) }),

    place,
    pickPlace: (next: PickedPlace | null) => {
      setPlace(next);
      // Picking "Gwangjang Market" with no name yet names the place too.
      if (next && !state.name.trim()) patch({ name: next.name });
    },

    segmentId,
    /** The date chose the destination, not you. */
    segmentFromDate: !segmentPicked && !!segmentId,
    pickSegment,

    personIds,
    togglePerson: (id: string) =>
      patch({ personIds: personIds.includes(id) ? personIds.filter((other) => other !== id) : [...personIds, id] }),

    legs,
    pickLeg,
    canLookUp: !lookup.busy && !!code.trim() && !!date,
    lookingUp: lookup.busy,
    lookupProblem: lookup.problem,
    lookUp: async () => {
      if (!date) return;
      const found = await lookup.find(code, date);
      if (found.length === 1) pickLeg(found[0]);
      else if (found.length) setLegs(found);
    },

    /** What to fill in first. null: it can be saved. */
    missing: missingInItem(t, state),
    changed: draft !== firstDraft,
    /** true once it is saved. */
    save: () =>
      trySave(() => {
        if (item) updateItem({ id: item.id, ...values });
        else createItem({ tripId: trip.id, ...values });
      }),
  };
}

export type ItemFormModel = ReturnType<typeof useItemForm>;
