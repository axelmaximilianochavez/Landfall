import { addDays, nightsBetween } from './date';

/** A destination while the list is being edited. */
export type Stop = { id: string; name: string; startDate: string | null; endDate: string | null };

/** What to save, after editing the list from `before` to `after`. */
export function changedStops(before: (Stop & { sortOrder: number })[], after: Stop[]) {
  const old = new Map(before.map((stop) => [stop.id, stop]));
  const kept = new Set(after.map((stop) => stop.id));
  const changed = after
    .map(({ id, name, startDate, endDate }, sortOrder) => ({
      id,
      name,
      startDate,
      endDate,
      sortOrder,
      isNew: !old.has(id),
    }))
    .filter((stop) => {
      const was = old.get(stop.id);
      return !was || FIELDS.some((field) => was[field] !== stop[field]);
    });
  return { changed, removed: before.filter((stop) => !kept.has(stop.id)) };
}

const FIELDS = ['name', 'startDate', 'endDate', 'sortOrder'] as const;

/** The list with one entry moved to another place. */
export function moveTo<T extends { id: string }>(list: T[], id: string, index: number): T[] {
  const moved = list.find((entry) => entry.id === id);
  if (!moved || list[index] === moved) return list;
  const rest = list.filter((entry) => entry !== moved);
  return [...rest.slice(0, index), moved, ...rest.slice(index)];
}

/**
 * The same stops with dates that follow the list. Each keeps its nights, and
 * the first and last day stay the same. Stops without both dates are left alone.
 *
 * null: nothing to fix, or two stops overlap and only you know what fits.
 */
export function followOrder(stops: Stop[]): Stop[] | null {
  const dated = stops.filter((stop) => stop.startDate && stop.endDate) as (Stop & {
    startDate: string;
    endDate: string;
  })[];
  const byDate = [...dated].sort(
    (a, b) => a.startDate.localeCompare(b.startDate) || a.endDate.localeCompare(b.endDate)
  );
  if (dated.every((stop, i) => i === 0 || stop.startDate >= dated[i - 1].startDate)) return null;

  // Days between one stop and the next: 0 when you leave and arrive on the same day.
  const gaps = byDate.slice(1).map((stop, i) => nightsBetween(byDate[i].endDate, stop.startDate));
  if (gaps.some((gap) => gap < 0)) return null;

  const fitted = new Map<string, Stop>();
  let startDate = byDate[0].startDate;
  dated.forEach((stop, i) => {
    const endDate = addDays(startDate, nightsBetween(stop.startDate, stop.endDate));
    fitted.set(stop.id, { ...stop, startDate, endDate });
    startDate = addDays(endDate, gaps[i] ?? 0);
  });
  return stops.map((stop) => fitted.get(stop.id) ?? stop);
}
