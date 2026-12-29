import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { TimelineItem } from '../src/db/queries/trip';
import type { Segment } from '../src/db/schema';
import { translatorFor } from '../src/lib/i18n';
import { changedStops, followOrder, moveTo, type Stop } from '../src/lib/stops';
import { groupTimeline } from '../src/lib/timeline';

const stop = (id: string, startDate: string | null = null, endDate: string | null = null): Stop => ({
  id,
  name: id,
  startDate,
  endDate,
});
const ids = (stops: Stop[] | null) => stops?.map(({ id }) => id).join(' ');
const dates = (stops: Stop[] | null) => stops?.map((s) => `${s.id} ${s.startDate} ${s.endDate}`);

const rome = stop('rome', '2027-03-03', '2027-03-07');
const florence = stop('florence', '2027-03-07', '2027-03-10');
const venice = stop('venice', '2027-03-10', '2027-03-14');

test('a stop moves to another place in the list', () => {
  const list = [rome, florence, venice];
  assert.equal(ids(moveTo(list, 'rome', 2)), 'florence venice rome');
  assert.equal(ids(moveTo(list, 'venice', 0)), 'venice rome florence');
  assert.equal(moveTo(list, 'rome', 0), list, 'nothing moved');
});

test('the dates follow the new order, and each stop keeps its nights', () => {
  assert.equal(followOrder([rome, florence, venice]), null, 'already right');
  assert.deepEqual(dates(followOrder([florence, venice, rome])), [
    'florence 2027-03-03 2027-03-06',
    'venice 2027-03-06 2027-03-10',
    'rome 2027-03-10 2027-03-14',
  ]);
});

test('days between stops stay, and stops without dates are left alone', () => {
  const oslo = stop('oslo', '2027-10-28', '2027-10-30');
  const bergen = stop('bergen', '2027-10-31', '2027-11-03');
  assert.deepEqual(dates(followOrder([bergen, stop('somewhere'), oslo])), [
    'bergen 2027-10-28 2027-10-31',
    'somewhere null null',
    'oslo 2027-11-01 2027-11-03',
  ]);
});

test('stops that overlap are not guessed', () => {
  assert.equal(followOrder([stop('day trip', '2027-03-05', '2027-03-06'), rome]), null);
});

test('only what changed is saved', () => {
  const before = [rome, florence, venice].map((s, sortOrder) => ({ ...s, sortOrder }));
  assert.deepEqual(changedStops(before, before), { changed: [], removed: [] });

  const { changed, removed } = changedStops(before, [rome, { ...florence, name: 'Firenze' }, stop('new')]);
  assert.deepEqual(changed.map((s) => [s.id, s.isNew]), [['florence', false], ['new', true]]);
  assert.equal(ids(removed), 'venice');
});

test('when a destination is removed, its items go by their date', () => {
  const item = { id: 'dinner', segmentId: 'gone', startAt: new Date('2027-03-04T20:00:00') } as TimelineItem;
  const groups = groupTimeline(translatorFor('en'), [item], [rome, florence] as Segment[]);
  assert.deepEqual(groups.map((group) => [group.name, group.days.length]), [['rome', 1], ['florence', 0]]);
});
