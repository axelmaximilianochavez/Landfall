/**
 * Extends app.json with what cannot be written there as plain JSON.
 *
 * The Google Maps key for the Route tab's map has to be compiled into the
 * Android app, and app.json cannot read environment variables. It comes from
 * .env locally and from the EAS "preview" environment in a build — the same
 * EXPO_PUBLIC_GOOGLE_MAPS_KEY the address search uses. Its Google Cloud API
 * restrictions must include "Maps SDK for Android" for the map to draw.
 */
module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins ?? []),
    ['react-native-maps', { androidGoogleMapsApiKey: process.env.EXPO_PUBLIC_GOOGLE_MAPS_KEY }],
  ],
});
