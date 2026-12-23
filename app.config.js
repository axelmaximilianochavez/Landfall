/**
 * Extends app.json with what cannot be written there as plain JSON.
 *
 * The Google Maps key for the Route tab's map has to be compiled into the
 * Android app, and app.json cannot read environment variables. It comes from
 * .env locally and from the EAS "preview" environment in a build — the same
 * EXPO_PUBLIC_GOOGLE_MAPS_KEY the address search uses. Its Google Cloud API
 * restrictions must include "Maps SDK for Android" for the map to draw.
 *
 * Firebase's file lets Android receive notifications from the server. It is
 * git-ignored: EAS passes its path in GOOGLE_SERVICES_JSON, and on a computer
 * it sits in this folder. Without it the app builds, but gets no such messages.
 */
const { existsSync } = require('node:fs');
const path = require('node:path');

const googleServicesFile = [process.env.GOOGLE_SERVICES_JSON, './google-services.json'].find(
  (file) => file && existsSync(path.resolve(__dirname, file))
);

module.exports = ({ config }) => ({
  ...config,
  android: { ...config.android, ...(googleServicesFile ? { googleServicesFile } : {}) },
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY }],
  ],
});
