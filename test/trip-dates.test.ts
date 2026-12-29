import assert from 'node:assert/strict';
import { test } from 'node:test';

import { tripProgress } from '../src/lib/date';

const on = (today: string) => tripProgress('2027-03-03', '2027-03-14', new Date(`${today}T15:00:00`));

test('a trip counts its first and last day', () => {
  assert.equal(on('2027-01-01')?.days, 12);
  assert.equal(tripProgress('2027-03-03', '2027-03-03')?.days, 1);
});

test('it knows which day of the trip is today', () => {
  assert.equal(on('2027-03-02')?.day, 0, 'not started');
  assert.equal(on('2027-03-03')?.day, 1);
  assert.equal(on('2027-03-14')?.day, 12);
  assert.equal(on('2027-03-15')?.day, 13, 'over');
});

test('no dates, no days', () => {
  assert.equal(tripProgress(null, null), null);
  assert.equal(tripProgress('2027-03-03', null), null);
});
