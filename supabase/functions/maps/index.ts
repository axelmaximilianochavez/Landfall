// Asks Google Maps for the app, so the Google key is only here and in no phone.
// Runs on Supabase. For people who are signed in, only these three calls, and a
// daily limit for each person (*_map_calls.sql):
//
//   POST { search, session, language }   suggestions while you type
//   POST { place, session, language }    address and position of one of them
//   GET  ?lat=&lng=&pin=&style=          a picture of the map around a place

declare const Deno: { env: { get(name: string): string | undefined } };

const PLACES = 'https://places.googleapis.com/v1';

const problem = (status: number, error: string) => Response.json({ error }, { status });
const fits = (value: unknown, rule: RegExp): value is string => typeof value === 'string' && rule.test(value);

/**
 * The two calls of an address search. The field masks are the price: these are
 * all Essentials fields, and one more can move the whole call to a dearer one.
 */
function placesCall(body: Record<string, unknown> | null, key: string): Request | null {
  const { search, place, session, language } = body ?? {};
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

/**
 * Counts the call for the person who makes it. The database checks their
 * sign-in: Supabase lets a call with only the public key come this far.
 */
async function countCall(from: Headers): Promise<'ok' | 'too_many' | 'sign_in'> {
  const [who, apikey] = [from.get('Authorization'), from.get('apikey')];
  if (!who || !apikey) return 'sign_in';
  const answer = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/count_map_call`, {
    method: 'POST',
    headers: { Authorization: who, apikey, 'Content-Type': 'application/json' },
    body: '{}',
  });
  if (!answer.ok) return 'sign_in';
  return (await answer.json()) === 'ok' ? 'ok' : 'too_many';
}

async function answer(request: Request): Promise<Response> {
  const key = Deno.env.get('GOOGLE_MAPS_KEY');
  if (!key) return problem(503, 'no_key');

  const call =
    request.method === 'GET'
      ? pictureCall(new URL(request.url).searchParams, key)
      : placesCall(await request.json().catch(() => null), key);
  if (!call) return problem(400, 'bad_request');

  const counted = await countCall(request.headers);
  if (counted !== 'ok') return problem(counted === 'too_many' ? 429 : 401, counted);

  const google = await fetch(call, { signal: AbortSignal.timeout(10_000) });
  if (!google.ok) {
    // Google's own words can name the key or the project, so they stay here.
    console.error(`Google answered ${google.status}`);
    return problem(502, 'google');
  }
  return new Response(google.body, {
    headers: { 'Content-Type': google.headers.get('Content-Type') ?? 'application/octet-stream' },
  });
}

export default {
  fetch: (request: Request) =>
    answer(request).catch((error: Error) => {
      // Only the name: the message can hold the link, and the key is in it.
      console.error(error.name);
      return problem(502, 'no_answer');
    }),
};
