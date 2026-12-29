const { hairlineWidth } = require('nativewind/theme');

const { light, dark } = require('./src/theme/palette');
const { FONT, RADIUS, SIZE, SPACE, TYPE } = require('./src/theme/tokens');

const px = (n) => (typeof n === 'number' ? `${n}px` : n);
const sizes = Object.fromEntries(Object.entries(SIZE).map(([name, n]) => [name, px(n)]));

/** placeStrong -> place-strong */
const kebab = (name) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** '#FF6A3D' -> '13.9 100% 62%', so that classes can add an opacity (`bg-place/25`). */
function hsl(hex) {
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const range = max - min;
  const lightness = (max + min) / 2;
  const saturation = range && range / (1 - Math.abs(2 * lightness - 1));
  let hue = 0;
  if (range) hue = max === r ? (g - b) / range : max === g ? (b - r) / range + 2 : (r - g) / range + 4;
  const round = (n) => Number(n.toFixed(1));
  return `${round((hue * 60 + 360) % 360)} ${round(saturation * 100)}% ${round(lightness * 100)}%`;
}

const variables = (colors) =>
  Object.fromEntries(Object.entries(colors).map(([name, hex]) => [`--${kebab(name)}`, hsl(hex)]));

/** @type {import('tailwindcss').Config} */
module.exports = {
  // The theme switches the variables below, so screens need no dark: classes.
  darkMode: 'class',
  content: ['./src/app/**/*.{ts,tsx}', './src/components/**/*.{ts,tsx}', './src/theme/looks.ts'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(light).map((name) => [kebab(name), `hsl(var(--${kebab(name)}))`])),
      fontFamily: Object.fromEntries(Object.entries(FONT).map(([name, font]) => [name, [font]])),
      fontSize: Object.fromEntries(
        Object.entries(TYPE).map(([name, [size, lineHeight, letterSpacing]]) => [
          name,
          [px(size), { ...(lineHeight && { lineHeight: px(lineHeight) }), ...(letterSpacing && { letterSpacing: px(letterSpacing) }) }],
        ])
      ),
      spacing: { ...Object.fromEntries(SPACE.map((n) => [n / 4, px(n)])), ...sizes },
      borderRadius: Object.fromEntries(Object.entries(RADIUS).map(([name, n]) => [name, px(n)])),
      // White lines and fills on ink.
      opacity: { 7: '0.07', 12: '0.12' },
      borderWidth: {
        hairline: hairlineWidth(),
        rule: '1.5px',
      },
    },
  },
  plugins: [({ addBase }) => addBase({ ':root': variables(light), '.dark:root': variables(dark) })],
};
