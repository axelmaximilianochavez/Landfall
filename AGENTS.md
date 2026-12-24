# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v57.0.0/ before writing any code.

# Security comes first

Landfall keeps people's names, emails, photos, places and money. Before you call any function, table, link or screen done, ask what a stranger could do with it.

- **Who can call it?** Anyone on the internet can call the server, with any id. Check the person with `auth.uid()`, never with something the app sends.
- **Who can read it?** Row level security on every table. Only people who are on the event now, not strangers and not someone taken off it. What the app never reads itself goes in the `private` schema.
- **A missing value means nobody**, never everybody.
- **`security definer` functions** get `set search_path = ''`, `revoke ... from public, anon`, and a grant only for who needs it.
- **Send back only what the screen needs.** No emails, tokens or secrets in answers, errors, logs or notifications.
- **No secrets in the app or in git.** This repo is public, and anyone can open an APK and read it.
- **Text and links from other people are not safe.** Show them as text, and check a link before it opens.
- **New personal data** must go away with Delete account, and be named in the privacy policy.
- **Test the attack**, not only the normal use: a stranger, a signed-out phone and a person taken off the event must all fail (`supabase/tests/database`).

Not sure if something can leak? Stop, and tell Axel the risk in simple words.
