/** A place on the map, in the shape of a `places` row. */
export type PickedPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  googlePlaceId: string;
};

/** A saved place as a pin, or null when it was typed by hand and is nowhere on the map. */
export function pinOf(
  place: { name: string; address: string | null; lat: number | null; lng: number | null; googlePlaceId: string | null } | null
): PickedPlace | null {
  if (place?.lat == null || place.lng == null) return null;
  return {
    name: place.name,
    address: place.address ?? '',
    lat: place.lat,
    lng: place.lng,
    googlePlaceId: place.googlePlaceId ?? '',
  };
}

/**
 * A Google Maps link that opens the exact place — the Maps app on Android and
 * on iOS when installed, the website otherwise. Built here rather than
 * requested, since `googleMapsUri` is a Pro field.
 */
export function mapsUrlFor(place: { name: string; lat: number; lng: number; googlePlaceId?: string | null }) {
  const query = encodeURIComponent(`${place.lat},${place.lng}`);
  const id = place.googlePlaceId ? `&query_place_id=${encodeURIComponent(place.googlePlaceId)}` : '';
  return `https://www.google.com/maps/search/?api=1&query=${query}${id}`;
}
