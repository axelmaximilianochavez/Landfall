// The server function that holds the Google key: supabase/functions/maps.
import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';

const env: Record<string, string> = { GOOGLE_MAPS_KEY: 'secret-key', SUPABASE_URL: 'https://db.test' };
Object.assign(globalThis, { Deno: { env: { get: (name: string) => env[name] } } });
const { default: maps } = await import('../supabase/functions/maps/index.ts');

const SESSION = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const SIGNED_IN = { Authorization: 'Bearer ana', apikey: 'public' };
const PICTURE = 'lat=35.714800&lng=139.796700&pin=FF6A3D';

/** What the database says about the caller, and what Google answers. */
let database: () => Response;
let google: () => Response;
let asked: Request[];
globalThis.fetch = async (input, init) => {
  const request = new Request(input, init);
  if (request.url.startsWith('https://db.test/')) {
    assert.equal(request.url, 'https://db.test/rest/v1/rpc/count_map_call');
    return request.headers.get('Authorization') === 'Bearer ana' ? database() : new Response('{}', { status: 401 });
  }
  asked.push(request);
  return google();
};
beforeEach(() => {
  database = () => Response.json('ok');
  google = () => Response.json({ suggestions: [] });
  asked = [];
  mock.method(console, 'error', () => {});
});

const post = (body: unknown, headers: HeadersInit = SIGNED_IN) =>
  maps.fetch(new Request('https://f.test/maps', { method: 'POST', headers, body: JSON.stringify(body) }));
const get = (query: string, headers: HeadersInit = SIGNED_IN) =>
  maps.fetch(new Request(`https://f.test/maps?${query}`, { headers }));
const search = { search: 'senso', session: SESSION, language: 'en' };

test('a signed-in person searches, gets the place and its picture', async () => {
  assert.deepEqual(await (await post(search)).json(), { suggestions: [] });
  assert.equal((await post({ place: 'ChIJ8T1GpMGOGGARDYGSgpooDWw', session: SESSION, language: 'ja' })).status, 200);
  google = () => new Response('png', { headers: { 'Content-Type': 'image/png' } });
  const picture = await get(`${PICTURE}&style=feature:water|element:geometry|color:0x112233`);
  assert.equal(picture.headers.get('Content-Type'), 'image/png');
  assert.equal(await picture.text(), 'png');

  const [first, second, third] = asked;
  assert.equal(first.url, 'https://places.googleapis.com/v1/places:autocomplete');
  assert.deepEqual(await first.json(), { input: 'senso', sessionToken: SESSION, languageCode: 'en' });
  assert.equal(second.url, `https://places.googleapis.com/v1/places/ChIJ8T1GpMGOGGARDYGSgpooDWw?sessionToken=${SESSION}&languageCode=ja`);
  // One more field here can cost much more.
  assert.equal(second.headers.get('X-Goog-FieldMask'), 'id,formattedAddress,location');
  const link = new URL(third.url).searchParams;
  assert.deepEqual([link.get('center'), link.get('size'), link.get('markers')], ['35.714800,139.796700', '600x300', 'color:0xFF6A3D|35.714800,139.796700']);
  assert.deepEqual(link.getAll('style'), ['feature:water|element:geometry|color:0x112233']);
});

test('a stranger never reaches Google', async () => {
  const strangers: HeadersInit[] = [
    {},
    { apikey: 'public' },
    { Authorization: 'Bearer ana' },
    // The public key is in every app. Supabase itself lets it through.
    { Authorization: 'Bearer public', apikey: 'public' },
    { Authorization: 'Bearer made-up', apikey: 'public' },
  ];
  for (const headers of strangers) {
    assert.equal((await post(search, headers)).status, 401);
    assert.equal((await get(PICTURE, headers)).status, 401);
  }
  database = () => new Response('down', { status: 500 });
  assert.equal((await post(search)).status, 401, 'nor anyone while the database does not answer');
  assert.equal(asked.length, 0);
});

test('after the daily limit it stops', async () => {
  database = () => Response.json('too_many');
  assert.equal((await post(search)).status, 429);
  database = () => Response.json(null);
  assert.equal((await post(search)).status, 429, 'an unknown answer is a no');
  assert.equal(asked.length, 0);
});

test('only the three calls we use, with nothing added', async () => {
  const wrong = [
    null, [], 'x', {}, { ...search, search: 'ab' }, { ...search, search: 'a'.repeat(201) }, { ...search, search: { a: 1 } },
    { ...search, session: 'short' }, { ...search, language: 'en&x=1' },
    { place: '../places:searchText', session: SESSION, language: 'en' },
    { place: 'ChIJ8T1GpMGOGGAR/photos', session: SESSION, language: 'en' },
  ];
  for (const body of wrong) assert.equal((await post(body)).status, 400, JSON.stringify(body));

  const pictures = [
    '', 'lat=&lng=&pin=FF6A3D', 'lat=91&lng=0&pin=FF6A3D', 'lat=1&lng=181&pin=FF6A3D', 'lat=1e1&lng=1&pin=FF6A3D',
    'lat=1&lng=1&pin=red', `${PICTURE}&style=a%26key=b`, PICTURE + '&style=a'.repeat(13),
  ];
  for (const query of pictures) assert.equal((await get(query)).status, 400, query);
  assert.equal(asked.length, 0);

  // Extra parts are left out.
  await get(`${PICTURE}&size=2000x2000&zoom=1&key=other&center=0,0`);
  const link = new URL(asked[0].url).searchParams;
  assert.deepEqual([link.getAll('size'), link.getAll('zoom'), link.getAll('key')], [['600x300'], ['15'], ['secret-key']]);
});

test('the key never comes out, also when something breaks', async () => {
  const log = mock.method(console, 'error', () => {});
  const answers: Response[] = [];
  google = () => Response.json({ error: { message: 'secret-key is not valid for project 123' } }, { status: 403 });
  answers.push(await post(search), await get(PICTURE));
  google = () => { throw new TypeError('could not open https://maps.googleapis.com/?key=secret-key'); };
  answers.push(await post(search), await get(PICTURE));
  for (const answer of answers) {
    assert.equal(answer.status, 502);
    assert.doesNotMatch(JSON.stringify([...answer.headers]) + (await answer.text()), /secret-key|project/);
  }
  assert.equal(log.mock.callCount(), 4);
  assert.doesNotMatch(JSON.stringify(log.mock.calls.map((call) => call.arguments)), /secret-key|project/);
});

test('without a key on the server it says so, and asks nobody', async () => {
  delete env.GOOGLE_MAPS_KEY;
  assert.equal((await post(search)).status, 503);
  assert.equal(asked.length, 0);
  env.GOOGLE_MAPS_KEY = 'secret-key';
});
