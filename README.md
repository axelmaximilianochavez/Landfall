<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/logo-dark.svg">
    <img src="docs/logo.svg" width="96" height="96" alt="Landfall logo: a globe cut by a horizon, with a flight path landing on an orange pin">
  </picture>
</p>

<h1 align="center">Landfall</h1>

<p align="center">
  Plan things with friends: a trip, a day together, a dinner.<br>
  One timeline for flights, stays and places, with a route map, weather, shared costs, photos and reminders.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Expo-SDK%2057-000020?logo=expo&logoColor=white" alt="Expo SDK 57">
  <img src="https://img.shields.io/badge/React%20Native-0.86-61DAFB?logo=react&logoColor=black" alt="React Native 0.86">
  <img src="https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white" alt="TypeScript 6">
  <img src="https://img.shields.io/badge/platform-iOS%20%7C%20Android-lightgrey" alt="Platforms: iOS and Android">
  <img src="https://img.shields.io/badge/status-in%20development-FF6A3D" alt="Status: in development">
</p>

<p align="center">
  <a href="#features">Features</a> ·
  <a href="#tech-stack">Tech stack</a> ·
  <a href="#third-party-apis">Third-party APIs</a> ·
  <a href="#getting-started">Getting started</a> ·
  <a href="#project-structure">Project structure</a> ·
  <a href="#how-it-works">How it works</a>
</p>

---

## About

Planning a trip with friends usually means a group chat, a spreadsheet and a lot of screenshots. Landfall puts it all in one place: what you are doing each day, where it is on the map, what the weather will be, and who paid for what.

It is **local first**. Every event is saved in SQLite on the phone, so the app works offline. You sign in with Google, and your events sync through Supabase, so your friends see the same plan. Other online services are used for flight details, address search, maps, weather and exchange rates.

## Features

### Make an event

- **Pick what it is.** Trip, day plan, hangout or only expenses. Each one is a quick start that turns on what you need. A day plan or a hangout has one date, and no destinations.
- **Check what you need.** Timeline, expenses and photos can be on or off, now or later in Details. A part with something in it stays on until you remove everything in it, so nothing is ever hidden ([`src/lib/features.ts`](src/lib/features.ts)).

### Plan it

- **Destinations in order.** A destination can be a country, a city or one neighbourhood, so a weekend in two parts of Tokyo works the same as a trip across two countries. Change them later from the event details: add, edit, remove, or drag to a new order. The dates can follow the new order, and each one keeps its nights.
- **One timeline.** Flights, stays, transport and activities, grouped by destination and by day.
- **Flight lookup.** Type a flight number and a date, and the airports and times fill in.
- **Address search.** Find a hotel or a place by name and pin it on the map.

### See it

- **Route map.** The whole event on a map, with numbered stops in timeline order.
- **Flight map.** The route between two airports, drawn along the great circle the plane really flies.
- **Weather.** The forecast for each stay or place on the day you are there.
- **Place details.** A small map of the place and a link to open it in Google Maps.
- **Photos.** Take photos of a stay or place in the app (or of the event itself, when it has no timeline), or pick them from the gallery. New ones are saved to a "Landfall" album on the phone, with the location where each one was taken. A small copy goes to a private Supabase Storage bucket, so the friends in the event see them too, and can save them to their own phone. Settings shows how many photos your events have, and the space they take.
- **Event details.** Tap the event's name to see it as a boarding pass, with the stops, the people and the group's shared Google Photos album. Landfall keeps only the link of the album ([`src/lib/album.ts`](src/lib/album.ts)).
- **Locking the plan.** Everyone in an event can change it. The person who created it can lock the plan: flights, stays, places, destinations and the album then stay as they are, for everyone. Expenses, payments and photos still work. The server checks it too ([`*_trip_lock.sql`](supabase/migrations/20261223223000_trip_lock.sql)).

### Share the costs

- **People.** Add who is in the event, and share an invite link. Your friend signs in with Google and joins. If you already typed some names, the app first asks if they are one of them. If they pick theirs, what was logged for it becomes theirs. If not, they type their own. The link goes to a small page on axelchavez.com/landfall/join (in the portfolio repo) that opens the app.
- **Expenses.** Log what each person paid and split it equally. Two expenses in one event cannot have the same name.
- **Currency.** Choose the currency for an event's totals when you make it. Settings has the one new events start with. Expenses can be in any currency.
- **Exact splits.** ¥1,000 between 3 people is ¥334 / ¥333 / ¥333. The split is worked out once and saved, so the balances always add up.
- **Balances.** See who owes what in each event. The Account tab shows what you paid and your share across all events.
- **Shared edits.** Before an edit or a delete, the app says which friends it affects. Only the person who created an event can delete it.

### Get reminded

- **Friends' changes.** When someone changes a shared event, the others get one small notification, like "Ana updated Lisbon". Changes within 10 seconds are one message, and it never goes to the person who made the change. A new photo album always gets its own, "Ana added a photo album to Lisbon". Settings has a switch.
- **Payments.** "Ana paid you" when a payment is marked as paid, and "Ana asks you to pay" from Settle up (once a day per person). A tap opens Settle up.
- **Inbox.** The bell on the Events page keeps a list of what friends did, like "Ana added 2 expenses: Taxi, Tea", for 30 days. It says more than the notification, fills up also when notifications are off, and a tap opens the expense or the place. The server saves only who, what and when, and reads the names from the events ([`*_inbox.sql`](supabase/migrations/20261224200000_inbox.sql)).
- **What is new.** A number on the event and its tabs counts friends' changes you have not opened yet, and a dot marks each one. Opening it clears it. Kept on the phone only.
- **Automatic reminders.** Local notifications made from the itinerary: 3 hours before a flight or transport, 1 hour before a stay or activity. Change the plan and the reminders update.
- **Its own sounds.** Every notification sounds like Landfall: a landing for what friends do, a takeoff for reminders. Both are made for the app ([`assets/sounds/`](assets/sounds)). Android's settings can silence each one ([`src/lib/notify.ts`](src/lib/notify.ts)).

### In your language

- **English, Japanese and Spanish.** Pick one in Settings and the whole app changes at once: texts, dates, reminders, and the messages friends' phones send you. Until you pick, the app follows the phone. What people typed (names, notes) stays as it is.

### Day and night

- **Light, Dark or Auto.** Pick one in Settings. Dark is a warm brown with cream text, and the maps change too. Auto follows the phone, and is the default.

### Talk to us

- **Send feedback.** A message box in Settings. It is saved in the database with the person's email, phone model and app version, up to 10 a day. Read them in the Supabase dashboard: Table Editor, schema `private`, table `feedback`.
- **Privacy policy.** Settings opens a page on axelchavez.com, in the app's language ([`src/lib/privacy.ts`](src/lib/privacy.ts)). The text is in the portfolio repo, in `public/landfall/`. Change it when the app starts to save or send something new.
- **Delete account.** At the bottom of the Account tab. Events nobody else joined are erased, with their photos. Shared events stay for the friends, with the person's name but without the account, and the friend who joined first takes over the ones they created. Then the phone is emptied ([`src/lib/delete-account.ts`](src/lib/delete-account.ts), [`*_delete_account.sql`](supabase/migrations/20261224180000_delete_account.sql)). For someone who writes to us, run `select private.erase_account('<user id>')` in the SQL editor: it returns photo files to remove in the dashboard first, then run it again. Do not use "Delete user" in the dashboard: it leaves their events behind.

## Tech stack

| Area | Tools |
|---|---|
| App | [Expo](https://expo.dev) SDK 57, React Native 0.86, React 19.2 with the React Compiler, TypeScript 6 |
| Navigation | [Expo Router](https://docs.expo.dev/router/introduction/) (file-based, typed routes), React Navigation bottom tabs |
| Styling | [NativeWind](https://www.nativewind.dev) 4 (Tailwind CSS for React Native), shadcn-style UI components with `class-variance-authority` and `tailwind-merge` |
| Data | `expo-sqlite`, [Drizzle ORM](https://orm.drizzle.team) with `drizzle-kit` migrations, Drizzle Studio plugin |
| Online data | [TanStack Query](https://tanstack.com/query) 5, for everything a screen asks the internet ([`src/api/`](src/api)), with React Suspense and skeletons while it loads |
| Checked answers | [Zod](https://zod.dev) 4. An answer from the internet is checked before the app uses it, and its TypeScript type comes from the same schema |
| Maps and drawing | `react-native-maps`, `react-native-svg` |
| Errors | React error boundaries around the app, every screen and the parts that can fail alone. They are only logged on the phone for now ([`src/lib/error.ts`](src/lib/error.ts)) |
| Motion | Reanimated 4, Gesture Handler, `expo-haptics` |
| Device | `expo-notifications`, `expo-image-picker`, `expo-media-library`, `expo-location`, `expo-clipboard` |
| Fonts | Inter, Space Grotesk, JetBrains Mono, Caveat (Expo Google Fonts) |
| Build | [EAS Build](https://docs.expo.dev/build/introduction/) |
| Tooling | pnpm, ESLint (`eslint-config-expo`) |

## Third-party APIs

| Service | Used for | Key | Cost | Code |
|---|---|---|---|---|
| [AeroDataBox](https://aerodatabox.com) (RapidAPI) | Flight lookup by flight number | Server key | RapidAPI plan | [`supabase/functions/flights`](supabase/functions/flights/index.ts) |
| [Google Places API (New)](https://developers.google.com/maps/documentation/places/web-service/op-overview) | Address search and place details | Server key | Pay as you go | [`supabase/functions/maps`](supabase/functions/maps/index.ts) |
| [Google Maps Static API](https://developers.google.com/maps/documentation/maps-static/overview) | Small map image on a place | Server key | Pay as you go | [`supabase/functions/maps`](supabase/functions/maps/index.ts) |
| [Maps SDK for Android](https://developers.google.com/maps/documentation/android-sdk/overview) | Route map on Android | Android map key | Free for mobile maps | [`app.config.js`](app.config.js) |
| [Sign in with Google](https://developer.android.com/identity/sign-in/credential-manager-siwg) | Log in (Android Credential Manager) | Web client ID | Free | [`src/lib/auth.ts`](src/lib/auth.ts) |
| [Supabase](https://supabase.com) | Accounts, shared events and photos, and notifications about friends' changes | Project URL + publishable key | Free plan | [`src/lib/supabase.ts`](src/lib/supabase.ts) |
| [Open-Meteo](https://open-meteo.com) | Weather forecast | No key | Free for non-commercial use (CC BY 4.0) | [`src/api/weather/weather.ts`](src/api/weather/weather.ts) |
| [Frankfurter](https://frankfurter.dev) | Exchange rate for an expense in another currency | No key | Free, no monthly limit | [`src/api/exchange-rate/exchange-rate.ts`](src/api/exchange-rate/exchange-rate.ts) |
| [currency-api](https://github.com/fawazahmed0/exchange-api) (jsDelivr) | Backup rates, for currencies Frankfurter does not have | No key | Free | [`src/api/exchange-rate/exchange-rate.ts`](src/api/exchange-rate/exchange-rate.ts) |

On iOS the route map uses Apple Maps, so it needs no key. See [Environment variables](#environment-variables) for where the keys go.

> [!WARNING]
> Variables that start with `EXPO_PUBLIC_` are built into the app. Anyone who downloads a build can read them. So nothing that can cost money, or that has a small quota, goes there.

**Keys on the server.** Supabase → Edge Functions → Secrets:

| Secret | For |
|---|---|
| `GOOGLE_MAPS_KEY` | Address search and map pictures. The second Google key below |
| `AERODATABOX_KEY` | Flight lookup. Your RapidAPI key |

The app asks [`supabase/functions`](supabase/functions), and they ask the service. They only answer people who are signed in, and only do the calls the app needs. Each person has 200 map calls a day and 50 flight lookups a month.

**The two Google keys.** Make both in the Google Cloud console:

| Key | Where it goes | API restrictions | Application restrictions |
|---|---|---|---|
| Android map key | `EXPO_PUBLIC_GOOGLE_MAPS_KEY` | Maps SDK for Android | Android apps: the package and SHA-1 of the build |
| Server key | Supabase, as `GOOGLE_MAPS_KEY` | Places API (New), Maps Static API | None (the server has no fixed address) |

Set a daily quota in Google Cloud too, so a bug cannot run up a bill.

**Keeping Google costs low.** Address search uses one session token per search and asks only for the cheapest fields (address and location). It also waits for you to stop typing and caches results. See the comment at the top of [`src/api/places/places.ts`](src/api/places/places.ts).

**Open-Meteo licence.** The "Weather data by Open-Meteo.com" line on the weather card is required by the CC BY 4.0 licence. Keep it.

## Getting started

### What you need

- [Node.js](https://nodejs.org) (current LTS) and [pnpm](https://pnpm.io)
- Xcode (iOS simulator) or Android Studio (Android emulator), or a phone with [Expo Go](https://expo.dev/go)
- API keys for AeroDataBox and Google Maps Platform (optional: the app runs without them, but flight lookup, address search and maps will not work)
- A Google sign-in Web client ID (needed to log in, see `.env.example`)

### Run it

```bash
git clone https://github.com/axelmaximilianochavez/Landfall.git
cd Landfall
pnpm install
cp .env.example .env   # then add your keys
pnpm start
```

Then press `i` for the iOS simulator, `a` for the Android emulator, or scan the QR code with Expo Go.

### Environment variables

| Name | What it is |
|---|---|
| `EXPO_PUBLIC_GOOGLE_MAPS_KEY` | Android map key, only for Maps SDK for Android |
| `EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID` | Google sign-in Web client ID. Not a secret. An Android client (package + SHA-1) must exist in the same Google Cloud project. |
| `EXPO_PUBLIC_SUPABASE_URL` | Supabase project URL. Not a secret. |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key (`sb_publishable_...`). Not a secret: Row Level Security protects the data. Never use the secret key here. |

`.env` is ignored by git. Never commit it.

### Scripts

| Command | What it does |
|---|---|
| `pnpm start` | Start the Expo dev server |
| `pnpm ios` / `pnpm android` | Start and open on iOS / Android |
| `pnpm web` | Start on web (UI only, see below) |
| `pnpm lint` | Run ESLint |
| `pnpm test` | Run the app's tests in Node, on a real SQLite database in memory |
| `pnpm db:generate` | Make a new SQL migration from the schema |
| `pnpm db:studio` | Open Drizzle Studio |
| `pnpm supabase:start` | Start the local Supabase database in Docker, with the migrations in `supabase/migrations` |
| `pnpm supabase:test` | Run the database tests (who can see what, uploads, invites, last write wins) |
| `pnpm supabase:reset` | Rebuild the local database from the migrations |
| `pnpm supabase:stop` | Stop the local database |

The `db:*` commands are for the SQLite database on the phone. The `supabase:*` commands are for the shared database that sync uses. They need Docker Desktop.

> [!NOTE]
> The web build shows the UI only. `expo-sqlite` on web is still alpha and its sync API times out, so database calls fail on purpose there. Use web for styling work, and a simulator or phone for everything else.

### Build an APK with EAS

```bash
eas build --platform android --profile preview
```

| Profile | Output | Use |
|---|---|---|
| `development` | APK, dev client | Local development on a device |
| `preview` | APK, internal, build number auto-increment | Testing on real phones |
| `production` | App bundle, build number auto-increment | Google Play |

The Settings tab shows which version a phone has, like `1.0.0 (build 7)`. EAS raises the build number. For a bigger release, change `version` in `app.json` by hand.

Keys for builds live in the EAS environment for each profile, not in `.env`.

Notifications from the server need Firebase (free), once:

| File from Firebase | Where it goes | Secret? |
|---|---|---|
| `google-services.json` | EAS file variable `GOOGLE_SERVICES_JSON`. On your computer: the project folder (git-ignored) | No, but keep it out of git |
| Service account key (FCM V1) | expo.dev → Credentials → Android | **Yes.** Never in the repo |

Without them the app still builds, and only the friends' changes notifications are missing.

## Project structure

```text
Landfall/
├── src/                      # All the code of the app
│   ├── app/                  # Screens (Expo Router: one file = one route)
│   │   ├── _layout.tsx       # Root layout: fonts and database migrations
│   │   ├── index.tsx         # Sign-in screen
│   │   ├── onboarding.tsx    # Three intro cards, shown once
│   │   ├── dashboard.tsx     # Home: Events, Account and Settings tabs
│   │   ├── inbox.tsx         # Notifications: what friends did, from the bell on Events
│   │   ├── join.tsx          # Scan a friend's invite QR code
│   │   ├── j/[code].tsx      # Where an invite link opens: sign in, see the event, join
│   │   └── trip/
│   │       ├── new.tsx       # New event: what it is, what it uses, dates, people
│   │       └── [id]/         # One event: Timeline, Route, People, Money tabs (only what it uses)
│   │           ├── details.tsx # About the event itself, from its name at the top: pass, album, photos, stops, people, switches
│   │           ├── destinations.tsx # Add, edit, remove and drag the destinations
│   │           ├── add.tsx   # Add a flight, train, stay or place
│   │           ├── item/     # Item details: map, weather, photos
│   │           ├── edit/     # Edit an item
│   │           ├── expense/  # See, add or edit an expense
│   │           └── settle.tsx # Settle up: who pays who
│   ├── components/           # What you see, from small to big
│   │   ├── atoms/            # One thing each: text, button, icon, avatar, chip, input, skeleton
│   │   ├── molecules/        # A few atoms together: field, sheet, dialog, list card, error boundary
│   │   ├── organisms/        # Whole parts of the app, in one folder per feature
│   │   │   ├── account/      # Sign-in button, Account and Settings tabs, reminders
│   │   │   ├── home/         # List of events, bell, home tab bar
│   │   │   ├── trip/         # One event: header, tabs, destinations, route map, album
│   │   │   ├── item/         # Flights, stays and places: form, details, weather, photos
│   │   │   ├── expense/      # Expenses, splits, balances, settle up
│   │   │   ├── people/       # People on the event and invites
│   │   │   └── photo/        # Add and see a photo
│   │   └── templates/        # Page frames: a form page, a home tab, a message page, a broken page
│   ├── api/                  # Everything a screen asks the internet, one folder per service
│   │   ├── query-client.ts   # How long answers are kept, and when to try again
│   │   ├── flights/          # AeroDataBox: useFlightLookup
│   │   │   ├── flights.ts    # The call and its TanStack Query hook
│   │   │   └── flights-types.ts # Zod schemas of the answers, and the types. Every folder has these two files
│   │   ├── weather/          # Open-Meteo: useWeather
│   │   ├── exchange-rate/    # Frankfurter, currency-api: useExchangeRate
│   │   ├── places/           # Google Places and Static Maps: usePlaceSearch
│   │   ├── invites/          # Supabase: useInviteLink, useInvitePreview, useJoinEvent
│   │   ├── feedback/         # Supabase: useSendFeedback
│   │   └── ask-to-pay/       # Supabase: useAskToPay
│   ├── hooks/                # State of a screen or form (use-expense-form.ts, use-item-form.ts)
│   ├── theme/
│   │   ├── palette.js        # Every colour, for light and for dark
│   │   ├── tokens.js         # Every text size, space, corner, icon size and shadow
│   │   ├── looks.ts          # The icon and colour of each kind of item and expense
│   │   └── index.ts          # Light, Dark or Auto, and `useColors()` for icons and drawings
│   ├── db/
│   │   ├── schema/           # Drizzle tables
│   │   ├── queries/          # Reads and writes per feature (*.web.ts = web stubs)
│   │   ├── live.ts           # Live queries that watch several tables
│   │   ├── sync/             # Sync with Supabase: upload the outbox, download changes, last write wins
│   │   ├── backup.ts         # Copies the database to a new file
│   │   └── use-migrations.ts # Runs migrations when the app starts
│   ├── lib/                  # Logic with no UI
│   │   ├── auth.ts           # Sign in with Google, then Supabase
│   │   ├── supabase.ts       # Supabase client
│   │   ├── secure-storage.ts # Keeps the sign-in encrypted on the phone
│   │   ├── split.ts, money.ts # Expense splits, money in minor units
│   │   ├── reminders.ts      # Which reminders should exist
│   │   ├── friend-alerts.ts  # Turns "Ana updated Lisbon" on or off for this phone
│   │   ├── route.ts, geo.ts  # Stops and legs for the route map
│   │   ├── timeline.ts       # Group items by destination and day
│   │   ├── expense-form.ts, item-form.ts # What a form checks and what it saves
│   │   ├── person.ts         # Names, "You" and initials
│   │   ├── date.ts           # Every date and time text
│   │   ├── saved-choice.ts   # A choice from Settings, kept on the phone
│   │   └── i18n/             # Languages: English is the key, es.ts and ja.ts have the rest
│   └── global.css            # Loads Tailwind
├── drizzle/                  # Generated SQL migrations
├── supabase/                 # Shared database for sync
│   ├── functions/            # Code that runs on the server, with keys the app never sees: maps/ (Google) and flights/ (AeroDataBox)
│   ├── migrations/           # Tables, access and RLS rules (SQL)
│   └── tests/                # Database tests (pgTAP)
├── test/                     # App tests (node --test; shims/ stand in for Expo modules)
├── assets/                   # App icons, splash and notification sounds
├── docs/                     # Images for this README, and to-do notes
├── app.json, app.config.js   # Expo config (app.config.js adds the Maps key)
├── eas.json                  # EAS build profiles
└── .env.example              # Copy to .env and add your keys
```

## How it works

### Data model

The app reads and writes one SQLite database on the phone. Sync copies the changes to Supabase and brings back what friends changed.

```mermaid
erDiagram
    trips ||--o{ segments : "has destinations"
    trips ||--o{ items : "has"
    trips ||--o{ places : "has"
    trips ||--o{ people : "has"
    trips ||--o{ expenses : "has"
    trips ||--o{ photos : "has"
    segments |o--o{ items : "groups"
    places |o--o{ items : "from / to"
    items ||--o{ item_people : "who goes"
    people ||--o{ item_people : ""
    items ||--o{ photos : "has"
    items |o--o{ expenses : "linked to"
    people ||--o{ expenses : "paid"
    expenses ||--o{ expense_shares : "split into"
    people ||--o{ expense_shares : "owes"
```

| Table | What it holds |
|---|---|
| `trips` | An event: a trip, a day plan, a hangout. The app says "event", the code says "trip" |
| `segments` | Destinations, in visiting order |
| `items` | Timeline entries: `flight`, `lodging`, `transport`, `activity` (extra fields per kind are stored as JSON) |
| `places` | Pinned addresses with coordinates |
| `people`, `item_people` | Who is on the trip, and who goes to each item |
| `expenses`, `expense_shares` | What was paid, by whom, and each person's saved share |
| `photos` | Photos of a stay or place, linked to the phone's Landfall album |

### Design choices

| Choice | Why |
|---|---|
| Money is saved as whole numbers in minor units (`1234` = ¥1,234 = $12.34) | No rounding errors in the balances |
| Splits are worked out once and saved | The person who pays the extra yen never changes, so totals always match |
| Reminders come from a pure function of the itinerary | The rules can be tested without a phone; the app only syncs the result with the scheduled notifications |
| Custom live queries ([`src/db/live.ts`](src/db/live.ts)) | Drizzle's `useLiveQuery` only watches one table; screens with related data need to update when any of their tables changes |
| TanStack Query is only for answers from the internet, never for events | Events are already on the phone, and live queries keep them fresh. A second copy could show old data |
| The flight map is drawn as SVG, not map tiles | No provider or key needed, and it looks the same on iOS, Android and web |
| The English text is the key of a translation (`t('Settle up')`) | The code stays easy to read, and the type check fails when a language misses a text |
| Colours and sizes are in one folder ([`src/theme/`](src/theme)), read by Tailwind and by the icons | A screen only says `bg-card` or `text-title`, and both themes work |
| Profile, language, theme and onboarding flag are kept outside SQLite | They belong to the install, not to a trip |

## Roadmap

- [x] Events, destinations and timeline
- [x] Flight lookup and address search
- [x] Route map, weather and photos
- [x] Shared expenses and balances
- [x] Reminders
- [x] Android builds with EAS
- [x] Sync with Supabase and real invite links (random tokens)
- [ ] Test sync and invite links on two phones
- [ ] Ask people to pay, with app notifications and WhatsApp (see [docs/backend-todo.md](docs/backend-todo.md))
- [ ] Get ready for production: limits, plans and services (see [docs/before-production.md](docs/before-production.md))

## License

© 2026 Axel Chavez. All rights reserved.

The source is public to read, not to reuse. You may not copy, change or publish this code, or use it in your own apps, without written permission.

---

<p align="center">Made by <a href="https://github.com/axelmaximilianochavez">Axel Chavez</a></p>
