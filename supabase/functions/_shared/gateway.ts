// What our server functions share. Each one asks another service for the app, so
// its key is only here and in no phone: for people who are signed in, only the
// calls we write, and a limit for each person (*_service_calls.sql).

declare const Deno: { env: { get(name: string): string | undefined } };

type Gateway = {
  /** Its name in count_call(), for the limit. */
  service: 'maps' | 'flights';
  /** The secret on Supabase that holds the key. */
  secret: string;
  /** The call to make. Null when the app asked for something we do not do. */
  call: (request: Request, key: string) => Promise<Request | null> | Request | null;
  /** Our answer for a status of the service that is not a plain failure. */
  special?: Record<number, () => Response>;
};

export const problem = (status: number, error: string) => Response.json({ error }, { status });
export const fits = (value: unknown, rule: RegExp): value is string => typeof value === 'string' && rule.test(value);
export const readBody = (request: Request): Promise<Record<string, unknown>> =>
  request.json().then((body) => body ?? {}, () => ({}));

export const gateway = (options: Gateway) => ({
  fetch: (request: Request) =>
    answer(request, options).catch((error: Error) => {
      // Only the name: the message can hold the link, and the key can be in it.
      console.error(error.name);
      return problem(502, 'no_answer');
    }),
});

async function answer(request: Request, { service, secret, call, special }: Gateway): Promise<Response> {
  const key = Deno.env.get(secret);
  if (!key) return problem(503, 'no_key');
  const asked = await call(request, key);
  if (!asked) return problem(400, 'bad_request');

  const counted = await countCall(request.headers, service);
  if (counted !== 'ok') return problem(counted === 'too_many' ? 429 : 401, counted);

  const found = await fetch(asked, { signal: AbortSignal.timeout(15_000) });
  const ours = special?.[found.status];
  if (ours) return ours();
  if (!found.ok) {
    // Its own words can name the key or the account, so they stay here.
    console.error(`${service} answered ${found.status}`);
    return problem(502, 'failed');
  }
  return new Response(found.body, {
    headers: { 'Content-Type': found.headers.get('Content-Type') ?? 'application/octet-stream' },
  });
}

/**
 * Counts the call for the person who makes it. The database checks their
 * sign-in: Supabase lets a call with only the public key come this far.
 */
async function countCall(from: Headers, service: string): Promise<'ok' | 'too_many' | 'sign_in'> {
  const [who, apikey] = [from.get('Authorization'), from.get('apikey')];
  if (!who || !apikey) return 'sign_in';
  const counted = await fetch(`${Deno.env.get('SUPABASE_URL')}/rest/v1/rpc/count_call`, {
    method: 'POST',
    headers: { Authorization: who, apikey, 'Content-Type': 'application/json' },
    body: JSON.stringify({ service }),
  });
  if (!counted.ok) return 'sign_in';
  return (await counted.json()) === 'ok' ? 'ok' : 'too_many';
}
