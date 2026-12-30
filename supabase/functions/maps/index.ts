// Google Maps for the app: address search and map pictures.
//
//   POST { search, session, language }   suggestions while you type
//   POST { place, session, language }    address and position of one of them
//   GET  ?lat=&lng=&pin=&style=          a picture of the map around a place

import { fits, gateway, readBody } from '../_shared/gateway.ts';

const PLACES = 'https://places.googleapis.com/v1';

/**
 * The two calls of an address search. The field masks are the price: these are
 * all Essentials fields, and one more can move the whole call to a dearer one.
 */
function placesCall({ search, place, session, language }: Record<string, unknown>, key: string): Request | null {
  if (!fits(session, /^[\w-]{10,64}$/) || !fits(language, /^[a-z]{2}$/)) return null;

  if (fits(place, /^[\w-]{10,300}$/)) {
    return new Request(`${PLACES}/places/${place}?${new URLSearchParams({ sessionToken: session, languageCode: language })}`, {
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'id,formattedAddress,location' },
    });
  }
  if (fits(search, /^.{3,200}$/)) {
    return new Request(`${PLACES}/places:autocomplete`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': key,
        'X-Goog-FieldMask':
          'suggestions.placePrediction.placeId,suggestions.placePrediction.text.text,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify({ input: search, sessionToken: session, languageCode: language }),
    });
  }
  return null;
}

/** The app picks the colours. The size is fixed: it is the only one we need. */
function pictureCall(asked: URLSearchParams, key: string): Request | null {
  const [lat, lng, pin] = ['lat', 'lng', 'pin'].map((name) => asked.get(name));
  const styles = asked.getAll('style');
  const isNumber = /^-?\d{1,3}(\.\d{1,20})?$/;
  if (!fits(lat, isNumber) || !fits(lng, isNumber) || Math.abs(+lat) > 90 || Math.abs(+lng) > 180) return null;
  if (!fits(pin, /^[0-9a-f]{6}$/i)) return null;
  if (styles.length > 12 || !styles.every((style) => fits(style, /^[\w.:|]{1,120}$/))) return null;

  const link = new URLSearchParams({
    center: `${lat},${lng}`,
    zoom: '15',
    size: '600x300',
    // Double the pixels, for sharp screens.
    scale: '2',
    markers: `color:0x${pin}|${lat},${lng}`,
    key,
  });
  for (const style of styles) link.append('style', style);
  return new Request(`https://maps.googleapis.com/maps/api/staticmap?${link}`);
}

export default gateway({
  service: 'maps',
  secret: 'GOOGLE_MAPS_KEY',
  call: async (request, key) =>
    request.method === 'GET'
      ? pictureCall(new URL(request.url).searchParams, key)
      : placesCall(await readBody(request), key),
});
