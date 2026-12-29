import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';

import { createItem } from '../src/db/queries/trip';
import { createTrip } from '../src/db/queries/trips';
import { sync } from '../src/db/sync/engine';
import { setupDatabase, setupPhone } from './db';
import { FakeServer } from './fake-server';

const USER_A = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const USER_B = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';

test('a join cut off half way still gets the whole trip on the next sync', async () => {
  const server = new FakeServer();
  const phoneA = await setupDatabase();
  const phoneB = await setupPhone('phone-b');
  const syncA = () => sync(phoneA.db, server.remote(USER_A), USER_A, { pull: true });
  const syncB = () => sync(phoneB.db, server.remote(USER_B), USER_B, { pull: true });

  const rome = createTrip({ title: 'Rome' });
  createItem({ tripId: rome, kind: 'activity', title: 'Colosseum' });
  await syncA();
  server.wait(60 * 60_000);

  // B already has a trip and a sync behind them.
  const paris = createTrip({ title: 'Paris' });
  createItem({ tripId: paris, kind: 'activity', title: 'Louvre' });
  await syncA();
  server.join(paris, USER_B, randomUUID(), 'Bea');
  await syncB();

  // The internet drops after the trip itself arrived.
  server.join(rome, USER_B, randomUUID(), 'Bea');
  server.beforeChanges = (table) => {
    if (table === 'items') throw new TypeError('Network request failed');
  };
  await assert.rejects(syncB());
  server.beforeChanges = undefined;
  await syncB();

  const titles = phoneB.raw.prepare('SELECT title FROM items ORDER BY title').all().map((row) => row.title);
  assert.deepEqual(titles, ['Colosseum', 'Louvre']);
});
