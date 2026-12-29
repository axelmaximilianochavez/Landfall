import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

import { PUSH_AFTER_MS, pushSoon } from '../src/db/sync/push-soon';

let pushes = 0;
let background = false;
const soon = pushSoon(
  () => pushes++,
  () => background
);

beforeEach(() => {
  mock.timers.reset();
  mock.timers.enable({ apis: ['setTimeout'] });
  soon.stop();
  pushes = 0;
  background = false;
});

test('one save with many rows is one upload, a moment later', () => {
  for (let row = 0; row < 5; row++) soon.edited();
  assert.equal(pushes, 0);
  mock.timers.tick(PUSH_AFTER_MS);
  assert.equal(pushes, 1);
});

test('leaving the app right after a save uploads at once, and only once', () => {
  soon.edited();
  soon.left();
  assert.equal(pushes, 1);
  mock.timers.tick(PUSH_AFTER_MS);
  assert.equal(pushes, 1);
});

test('leaving the app with nothing new uploads nothing', () => {
  soon.left();
  soon.edited();
  mock.timers.tick(PUSH_AFTER_MS);
  soon.left();
  assert.equal(pushes, 1);
});

test('a change made in the background does not wait for a timer', () => {
  background = true;
  soon.edited();
  assert.equal(pushes, 1);
});
