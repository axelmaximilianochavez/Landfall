import assert from 'node:assert/strict';
import { test } from 'node:test';

import { askResult } from '../src/api/ask-to-pay/ask-to-pay-types';
import { invitePreview } from '../src/api/invites/invites-types';
import { placeAnswer, suggestionsAnswer } from '../src/api/places/places-types';
import { setLanguage } from '../src/lib/i18n';
import { readAnswer } from '../src/lib/online';

setLanguage('en');

test('a wrong answer has a text for people, and the log gets the field but not what was in it', () => {
  const wrong = {
    trip_id: 'trip-1',
    title: 'Secret party',
    start_date: null,
    end_date: null,
    people: [{ id: 'p-1', name: ['Ana'], linked: true }],
  };
  assert.throws(
    () => readAnswer(invitePreview, wrong),
    (error: Error) => {
      assert.equal(error.message, 'Something went wrong. Try again.');
      const log = (error.cause as Error).message;
      assert.match(log, /people\[0\]\.name/);
      assert.doesNotMatch(log, /Ana|Secret/);
      return true;
    }
  );
  assert.throws(() => readAnswer(askResult, 'maybe', 'Not sent.'), /Not sent/);
});

test("an invite uses the app's own names", () => {
  const people = [{ id: 'p-1', name: 'Ana', linked: true }];
  const row = { trip_id: 'trip-1', title: 'Rome', start_date: '2027-03-03', end_date: null, people };
  assert.deepEqual(readAnswer(invitePreview, row), {
    tripId: 'trip-1',
    title: 'Rome',
    startDate: '2027-03-03',
    endDate: null,
    people,
  });
});

test('Google may find nothing, but a place needs its position', () => {
  assert.deepEqual(readAnswer(suggestionsAnswer, {}), { suggestions: [] });
  assert.throws(() => readAnswer(placeAnswer, { id: 'x', formattedAddress: 'Rome' }));
  assert.throws(() => readAnswer(placeAnswer, { location: { latitude: 41.9 } }));
});
