# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Security comes first

Landfall keeps people's names, emails, photos, places and money. Before you call any function, table, link or screen done, ask what a stranger could do with it.

- **Who can call it?** Anyone on the internet can call the server, with any id. Check the person with `auth.uid()`, never with something the app sends.
- **Who can read it?** Row level security on every table. Only people who are on the event now, not strangers and not someone taken off it. What the app never reads itself goes in the `private` schema.
- **Who can fill it?** The access rules do not stop a script that saves a million rows. Every table a person writes to gets the `count_saved` triggers (`*_saved_today.sql`).
- **A missing value means nobody**, never everybody.
- **`security definer` functions** get `set search_path = ''`, `revoke ... from public, anon`, and a grant only for who needs it.
- **Send back only what the screen needs.** No emails, tokens or secrets in answers, errors, logs or notifications.
- **No secrets in the app or in git.** This repo is public, and anyone can open an APK and read it.
- **Text and links from other people are not safe.** Show them as text, and check a link before it opens.
- **New personal data** must go away with Delete account, and be named in the privacy policy.
- **Test the attack**, not only the normal use: a stranger, a signed-out phone and a person taken off the event must all fail (`supabase/tests/database`).

Not sure if something can leak? Stop, and tell Axel the risk in simple words.

# README

For someone who wants to know the project: what it is now, how to run it, how it works. No release notes and no list of fixes. Things to do later go in `docs/`, limits and plans in `docs/before-production.md`.

# Where new code goes

Look for a component or function that already does it before you write a new one.

A folder may only use the ones below it in this table. Types are free to use anywhere.

| I want to add… | Put it in | Rule |
|---|---|---|
| A new page | `src/app/` | Short: read the route, load the event, show one organism |
| A page frame | `src/components/templates/` | The layout. Only `trip-screen` also loads the event, for every page of an event |
| A part of a feature | `src/components/organisms/<feature>/` | May read the database and use hooks |
| A small piece used in many places | `src/components/molecules/` | Gets everything by props, never reads the database |
| One basic element | `src/components/atoms/` | Text, button, icon. Styles come from variants |
| State of a form or screen | `src/hooks/use-….ts` | No JSX |
| Something from the internet | `src/api/<service>/` | Two files. `<service>.ts`: the call and its hook, `useQuery` to read, `useMutation` to send. `<service>-types.ts`: the Zod schemas of the answers, and the types. Pick a `staleTime`, and no `retry` when a call can cost money. Waiting for it: see Loading below. Events do not go here: read them from `src/db/queries/`. Sync is in `src/db/sync/`, sign-in in `src/lib/auth.ts` |
| A call that needs a secret key | `supabase/functions/<name>/` | Name it in `supabase/config.jsonc`. Use `gateway()` from `_shared/gateway.ts`: it checks the person, counts the call and hides the key. Only fixed calls, never one the app writes. The limit is in `count_call()`. The key is a secret on Supabase |
| A rule or a calculation | `src/lib/` | No React when possible, so it can be tested |

Answers from the internet:

- Never trust one with `as`. Check it with `readAnswer(schema, answer)` (`src/lib/online.ts`): it gives back the right type, or throws.
- Do not write the type of an answer by hand: `type X = z.infer<typeof x>`. Types that only our app makes, like `FlightInfo`, need no schema.
- Put only the fields we use in a schema. One that can be missing is `.nullish()`, so it does not break the rest.
- Look at a real answer first, also for odd cases like the last day or nothing found.
- The sync does the same in `src/db/sync/`: its schemas are in `sync-types.ts`. The check of a synced row is made from its table, so a new column needs nothing more. One wrong row waits, and the others come in.

Forms:

- What a form holds, its rules and what it saves are in `src/lib/<name>-form.ts`, its state in `src/hooks/use-<name>-form.ts`, and the component only draws it. A form with two or three fields can keep them in the component.
- The main button is a `SubmitButton`. Give it `missing`: one short line that says what to fill in first, in the order of the fields. Only a button that waits for a change (`Save changes` with nothing changed) is grey without a line.

Loading:

- Something from the internet shows a `Skeleton` while it loads, in the shape of the real thing, so nothing jumps. Its `Bone`s are shapes, its `TextBone`s are lines of text.
- A card or page that is nothing without the answer reads it with `useSuspenseQuery`, inside a `LoadBoundary`. It needs a way to try again.
- A form uses `useQuery`: you can go on typing while one part of it loads.
- Something you pressed says so in its own button (`Sending…`), with no skeleton.
- What is on the phone already (events, expenses) is there in a moment, so it gets no skeleton.

When something breaks:

- An error while drawing is caught by the nearest boundary. The whole app and every screen have one already (`src/app/_layout.tsx`), so a new screen needs nothing.
- Put a `PartBoundary` around a part that can fail alone: a tab, a map, photos, and each row of a list that friends fill in. Give it a `name` for the log.
- A boundary does not see an error in a tap, a promise or an effect's callback. Those need `try/catch`, and `messageOf(error)` for the text.
- A tap that changes the phone's database uses `trySave()` (`src/lib/save.ts`). It shows "Could not save" and gives back false, so go back or close only when it is true.
- Every call to the internet uses `fetchInTime()` (`src/lib/online.ts`), never `fetch`: it stops after 20 seconds. The Supabase client uses it too. Turn a Supabase `error` into something to throw with `serverError()`, and ask who is signed in with `getSession()` (both in `src/lib/supabase.ts`).
- Every caught error goes through `logError()` in `src/lib/error.ts`. TanStack Query does it for its own. No names, emails, places or money in an error message.
- Throw an `ExpectedError` when nobody has to fix it, like no internet or "this link is not valid any more". People see it, the log does not.

Rules for styles:

- Use classes: `bg-card`, `text-muted-foreground`, `gap-3`. Never a colour or a size of your own, like `#FF6A3D` or `text-[14px]`.
- For text use a variant: `<Text variant="title">`. For a button too: `<Button variant="outline" size="sm">`.
- Is a size or a colour missing? Add it to `src/theme/tokens.js` or `src/theme/palette.js`, then use its name.
- Icons go through `<Icon name="…" size="md" color="subtle" />`.
- Animated views take no classes. They read the same values with `textStyle()`, `RADIUS`, `SHADOW` and `useColors()`.
