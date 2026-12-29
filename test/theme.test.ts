import assert from 'node:assert/strict';
import { test } from 'node:test';

import { dark, light } from '@/theme/palette';

type Name = keyof typeof light;

function brightness(hex: string) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255;
    return part <= 0.03928 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** 1 is the same colour, 21 is black on white. 4.5 is easy to read. */
function contrast(a: string, b: string) {
  const [low, high] = [brightness(a), brightness(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

test('both themes have the same colours, written as #RRGGBB', () => {
  assert.deepEqual(Object.keys(dark).sort(), Object.keys(light).sort());
  for (const hex of [...Object.values(light), ...Object.values(dark)]) assert.match(hex, /^#[0-9A-F]{6}$/);
});

test('text is easy to read in the dark', () => {
  const pairs: [Name, Name][] = [
    ['foreground', 'background'],
    ['foreground', 'card'],
    ['foreground', 'well'],
    ['foreground', 'raised'],
    ['mutedForeground', 'card'],
    ['mutedForeground', 'well'],
    ['subtle', 'background'],
    ['subtle', 'card'],
    ['primaryForeground', 'primary'],
    ['primaryForeground', 'placeStrong'],
    ['paperForeground', 'paper'],
    ['inkForeground', 'ink'],
    ['inkMuted', 'ink'],
    ['inkSubtle', 'ink'],
    ['ink', 'inkForeground'],
    ['transitStrong', 'transitMuted'],
    ['placeStrong', 'placeMuted'],
    ['settledStrong', 'settledMuted'],
    ['owedStrong', 'owedMuted'],
  ];
  for (const [text, surface] of pairs) {
    const found = contrast(dark[text], dark[surface]);
    assert.ok(found >= 4.5, `${text} on ${surface} is ${found.toFixed(1)}`);
  }
});
