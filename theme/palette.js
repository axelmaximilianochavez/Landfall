/**
 * Every colour of the app, once per theme. tailwind.config.js turns them into
 * classes (`placeStrong` is `bg-place-strong`), and `useColors()` in index.ts
 * hands them to icons and drawings.
 *
 * Accents mean something, and are the same in both themes: blue is something
 * you catch, amber is somewhere you sleep, orange is somewhere you chose to
 * go, green is settled and red is owed.
 */
const accents = {
  transit: '#4A8EE0', // flights, trains
  stay: '#D68A12', // hotels
  place: '#FF6A3D', // places, pins, the Settle up button
  settled: '#4ED97F',
  owed: '#FF4D4D',

  white: '#FFFFFF', // on an accent, and lines on ink
  black: '#000000', // the QR code
  whatsapp: '#25D366',
  glow: '#7CF29B', // the flight in the logo, on ink
};

/** The design canvas (Landfall.dc.html, artboard 1a). */
const light = {
  ...accents,

  background: '#FAFAF7', // page
  card: '#FFFFFF',
  well: '#F1EFE9', // grey fill: chips, icon boxes, the switcher
  raised: '#FFFFFF', // the chosen part of the switcher
  paper: '#F5F1E8', // field notes
  paperForeground: '#5F5A4A',

  foreground: '#14161A',
  mutedForeground: '#555861',
  subtle: '#8A8D95',
  primary: '#14161A', // main button
  primaryForeground: '#F7F5EE',

  // Panels that are dark in both themes: detail headers, the money card.
  ink: '#14161A',
  inkForeground: '#F7F5EE',
  inkMuted: '#CFCBBE',
  inkSubtle: '#8A8D95',
  inkLine: '#3A3D44',
  scrim: '#14161A', // behind a sheet

  border: '#E4E1D8',
  input: '#D8D4C9',

  transitMuted: '#EAF2FC',
  transitStrong: '#2F6FBD',
  stayMuted: '#FBF0DC',
  placeMuted: '#FFEDE6',
  placeStrong: '#C74A1C',
  settledMuted: '#E7F8ED',
  settledStrong: '#2E8A50',
  owedMuted: '#FDECEC',
  owedStrong: '#C93B3B',

  // The drawn flight map and the welcome screen.
  sea: '#E8EDF0',
  land: '#DCDDD3',
  coast: '#CFD1C6',
  skyTop: '#DCE5DD',
  skyBottom: '#EFEBE2',

  // The sky behind the trips list: plain in light, a soft fade in dark.
  dawnTop: '#FAFAF7',
  dawnBottom: '#FAFAF7',
};

/** The same cream, at night: warm browns with cream text, never black. */
const dark = {
  ...accents,

  background: '#2D261D',
  card: '#393026',
  well: '#463C2F',
  raised: '#66594A',
  paper: '#4A3B2A',
  paperForeground: '#D9CDB0',

  foreground: '#F5EFE1',
  mutedForeground: '#CBC0AC',
  subtle: '#ADA28E',
  primary: '#F2EAD8',
  primaryForeground: '#2D261D',

  ink: '#473A2D',
  inkForeground: '#F7F1E3',
  inkMuted: '#D8CDB9',
  inkSubtle: '#B8AC97',
  inkLine: '#6A5E4C',
  scrim: '#120F0B',

  border: '#4D4436',
  input: '#645946',

  transitMuted: '#313B47',
  transitStrong: '#8FBDF3',
  stayMuted: '#4F3D1F',
  placeMuted: '#543425',
  placeStrong: '#FF946E',
  settledMuted: '#304432',
  settledStrong: '#74DB95',
  owedMuted: '#54312C',
  owedStrong: '#FF8E84',

  sea: '#33373A',
  land: '#544A3B',
  coast: '#6A5E4C',
  skyTop: '#3B3F34',
  skyBottom: '#33291E',

  dawnTop: '#2B241B',
  dawnBottom: '#33291E',
};

/** The little picture in Settings. Its sky goes from day to night, so it has its own colours. */
const postcard = /** @type {const} */ ({
  ink: light.ink,
  bone: light.inkForeground,
  day: ['#BBD7F3', '#F6F0E1'],
  dusk: ['#54649A', '#E79A7C', '#FBDDB8'],
  night: ['#0D1220', '#2B3759'],
  sea: ['#8DB9E6', '#6F6A96', '#141B30'],
  sun: '#FFC45A',
  island: light.settledStrong,
  pin: accents.place,
});

module.exports = { light, dark, postcard };
