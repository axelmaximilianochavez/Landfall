/**
 * Extends app.json with what cannot be written there as plain JSON.
 *
 * The Google Maps key for the Route tab's map has to be compiled into the
 * Android app, and app.json cannot read environment variables. It comes from
 * .env locally and from the EAS "preview" environment in a build. Anyone can
 * read it in the app, so it may only draw this map, which is free: see README.
 *
 * Firebase's file lets Android receive notifications from the server. It is
 * git-ignored: EAS passes its path in GOOGLE_SERVICES_JSON, and on a computer
 * it sits in this folder. Without it the app builds, but gets no such messages.
 */
const { withGradleProperties } = require('expo/config-plugins');
const { existsSync } = require('node:fs');
const path = require('node:path');

const googleServicesFile = [process.env.GOOGLE_SERVICES_JSON, './google-services.json'].find(
  (file) => file && existsSync(path.resolve(__dirname, file))
);

/** Keeps the app small. The phone types are in eas.json, as a store build needs them all. */
const SMALL = {
  // Leaves out the Java code nobody uses. Test the APK after a new library.
  'android.enableMinifyInReleaseBuilds': 'true',
  // Keeps what old libraries (react-native-maps) need to start. Try 'true' after updating them.
  'android.r8.strictFullModeForKeepRules': 'false',
  // For React Native's own <Image>. Ours is expo-image.
  'expo.gif.enabled': 'false',
  'expo.webp.enabled': 'false',
};
const withSmallApp = (config) =>
  withGradleProperties(config, (build) => {
    build.modResults = build.modResults.filter(({ key }) => !(key in SMALL));
    for (const [key, value] of Object.entries(SMALL)) build.modResults.push({ type: 'property', key, value });
    return build;
  });

module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY }],
    withSmallApp,
  ],
});
