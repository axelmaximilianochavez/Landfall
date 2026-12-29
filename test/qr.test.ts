import assert from 'node:assert/strict';
import { test } from 'node:test';

import qrcode from 'qrcode-generator';

import { inviteUrl } from '../src/lib/invite';
import { qrCode } from '../src/lib/qr';

const URL = inviteUrl('99999999-9999-4999-8999-999999999999');

test('the drawing has every dark square of the QR, inside a 4-square border', () => {
  const qr = qrcode(0, 'M');
  qr.addData(URL);
  qr.make();
  const count = qr.getModuleCount();

  const { size, path } = qrCode(URL);
  assert.equal(size, count + 8);

  const drawn = new Set<string>();
  for (const [, x, y, width] of path.matchAll(/M(\d+) (\d+)h(\d+)v1h-\d+z/g)) {
    for (let i = 0; i < Number(width); i++) drawn.add(`${Number(x) + i},${y}`);
  }
  const dark = new Set<string>();
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.isDark(row, col)) dark.add(`${col + 4},${row + 4}`);
    }
  }
  assert.deepEqual([...drawn].sort(), [...dark].sort());
});
