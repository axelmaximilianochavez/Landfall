/**
 * Every size of the app: text, space, corners, icons and shadows. Colours are
 * in palette.js. tailwind.config.js turns these into classes, so a screen says
 * `text-title` or `rounded-lg`, never a number of its own.
 */

/** The fonts app/_layout.tsx loads. Space Grotesk: names and numbers. Inter: reading. JetBrains Mono: codes. Caveat: field notes. */
const FONT = {
  display: 'SpaceGrotesk_600SemiBold',
  'display-medium': 'SpaceGrotesk_500Medium',
  body: 'Inter_400Regular',
  'body-medium': 'Inter_500Medium',
  'body-semibold': 'Inter_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
  hand: 'Caveat_500Medium',
};

/** Text: [size, line height, letter spacing]. Screens use them through the variants of components/atoms/text.tsx. */
const TYPE = {
  // Names and headings
  hero: [38, 40, -1.14],
  display: [32, 32, -0.96],
  page: [30, 30, -0.81],
  h1: [27, 28, -0.81],
  h2: [24, 26, -0.6],
  dialog: [23, 27, -0.6],
  sheet: [22, 28, -0.6],
  h3: [21, 23, -0.52],
  title: [17, 20, -0.17],
  subtitle: [16, 19, -0.16],
  // Money and counts
  'amount-xl': [52],
  'amount-lg': [34],
  amount: [16, 21],
  'metric-xl': [44, 46, -1.2],
  code: [42, 53, -1.2],
  metric: [40, 40, -1.2],
  'metric-lg': [32, 36, -1.2],
  'metric-md': [26, 34],
  'metric-sm': [19, 20],
  // Reading
  body: [15, 22],
  'body-sm': [13, 19],
  small: [12.5, 15],
  label: [12, 14],
  caption: [11.5, 15],
  hand: [20, 24],
  emoji: [20, 24],
  // Codes and times
  'mono-lg': [15, undefined, 0.24],
  'mono-md': [13, undefined, 0.24],
  mono: [12, undefined, 0.24],
  'mono-sm': [11, undefined, 0.24],
  eyebrow: [10, undefined, 0.8],
  // One line of text in a button, a chip or a tab, so no line height
  plus: [26, 30],
  lg: [16],
  base: [15],
  sm: [14],
  chip: [13.5],
  'chip-sm': [13],
  tab: [10.5],
  count: [9.5, 13],
};

/** The same as a style, for animated text, which takes no classes. */
function textStyle(name) {
  const [fontSize, lineHeight, letterSpacing] = TYPE[name];
  return { fontSize, lineHeight, letterSpacing };
}

/** Space in px that Tailwind's own scale does not have. `gap-1.75` is 7px: the number is px / 4. */
const SPACE = [3, 5, 7, 9, 11, 13, 15, 18, 22, 26, 30, 34, 38, 52, 58, 62, 68, 76];

/** Sizes with a job of their own: `h-map`, `max-w-dialog`. */
const SIZE = {
  half: '48.5%', // two cards side by side
  dialog: 360,
  scanner: 250,
  notice: 240, // the short text in an empty card
  'chip-max': 220,
  switcher: 196,
  money: 104, // a small box for an amount
  map: 190,
  album: 148,
  list: 264, // five rows, then it scrolls
};

const RADIUS = {
  xs: 6,
  sm: 8,
  DEFAULT: 12,
  md: 14,
  lg: 16,
  xl: 18,
  '2xl': 20,
  '3xl': 22,
  '4xl': 26,
  '5xl': 32,
};

const ICON = { xs: 12, sm: 14, md: 16, lg: 18, xl: 20, '2xl': 22, '3xl': 26, hero: 44 };

/** The round pictures of people. */
const AVATAR = { xs: 24, sm: 28, md: 32, lg: 40, xl: 52 };

/** How high something floats. The colour of the shadow comes from the theme. */
const SHADOW = {
  picture: { shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 },
  float: { shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6 },
  dialog: { shadowOpacity: 0.25, shadowRadius: 30, shadowOffset: { width: 0, height: 16 }, elevation: 12 },
};

module.exports = { FONT, TYPE, textStyle, SPACE, SIZE, RADIUS, ICON, AVATAR, SHADOW };
