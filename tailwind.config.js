const { hairlineWidth } = require('nativewind/theme');

const { light, dark } = require('./lib/palette');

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
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: Object.fromEntries(Object.keys(light).map((name) => [kebab(name), `hsl(var(--${kebab(name)}))`])),
      fontFamily: {
        display: ['SpaceGrotesk_600SemiBold'],
        'display-medium': ['SpaceGrotesk_500Medium'],
        body: ['Inter_400Regular'],
        'body-medium': ['Inter_500Medium'],
        'body-semibold': ['Inter_600SemiBold'],
        mono: ['JetBrainsMono_500Medium'],
        hand: ['Caveat_500Medium'],
      },
      borderRadius: {
        sm: '8px',
        DEFAULT: '12px',
        md: '14px',
        lg: '16px',
        xl: '18px',
        '2xl': '20px',
        '3xl': '22px',
        '4xl': '26px',
        '5xl': '32px',
      },
      borderWidth: {
        hairline: hairlineWidth(),
      },
    },
  },
  plugins: [({ addBase }) => addBase({ ':root': variables(light), '.dark:root': variables(dark) })],
};
