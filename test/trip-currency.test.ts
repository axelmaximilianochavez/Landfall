import assert from 'node:assert/strict';
import { test } from 'node:test';

import { formatRate, rateToMicros, toBaseMinor } from '../src/lib/money';

const rated = (currency: string, rate: number) => ({ currency, rateToBaseMicros: rateToMicros(rate) });

test('a normal rate is saved as before', () => {
  assert.equal(rateToMicros(174.42), 174_420_000);
  assert.equal(rateToMicros(1), 1_000_000);
});

test('a very small rate keeps its digits, so the totals are right', () => {
  // 10,000,000 dong at €0.0000358396 is €358.40, not €360.
  assert.equal(rateToMicros(0.000035839559), 35.839559);
  // 1,000,000 won at $0.00068342 is $683.42.
  assert.equal(toBaseMinor(1_000_000, rated('KRW', 0.00068342), 'USD'), 68_342);
  assert.equal(toBaseMinor(10_000_000, rated('VND', 0.000035839559), 'EUR'), 35_840);
});

test('a trip in yen, euros or won adds up both ways', () => {
  assert.equal(toBaseMinor(5_000, rated('JPY', 0.0057333), 'EUR'), 2_867, '¥5,000 is €28.67');
  assert.equal(toBaseMinor(500, rated('EUR', 174.42), 'JPY'), 872, '€5.00 is ¥872');
  assert.equal(toBaseMinor(1_000, rated('JPY', 9.3), 'KRW'), 9_300, '¥1,000 is ₩9,300');
});

test('the rate shown is never zero', () => {
  assert.equal(formatRate(rated('VND', 0.000035839559), 'EUR'), '1 VND = €0.00003584');
  assert.equal(formatRate(rated('EUR', 174.42), 'JPY'), '1 EUR = ¥174.42');
});
