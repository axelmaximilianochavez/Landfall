# Backend to-do

What to build when Landfall gets a real server. The app works offline on one
phone today. These items need accounts and a server so people can reach each
other.

| Feature | Works today | Needs the server |
|---|---|---|
| Ask someone to pay (Settle up → Ask) | WhatsApp: opens WhatsApp with the message, you pick the chat | App notification to their phone |
| Phone numbers | Yes, in Account, saved on this phone only | Save on the server and verify by SMS |
| App notifications (push) | Only local reminders | Push from the server to other people |
| WhatsApp straight to the right chat | No, you pick the chat | Needs the person's phone number |
| Invites and shared trips | Link is shown, opens nothing | Real tokens, join, sync |

## 1. Accounts

- Sign in with Google already works on the phone. The server must check the
  Google token and make a user row.
- Link each `people` row in a trip to a user (`people.user_id`), so the app
  knows who to notify.
- Good fit: Supabase (Postgres, auth, row rules, edge functions).

## 2. Phone numbers

- Done in the app: Account has a country picker and a number field. The
  country starts from the phone's time zone (Japan → +81). The number is kept
  in international format (E.164, like `+819012345678`) in the local profile.
- Server: save it on the user, and verify it with a code by SMS (Supabase
  phone auth with Twilio, or similar).
- Privacy: only people on the same trip can see it, and only if the user turns
  on "Share my number with trip members".

## 3. Payment requests

- New table `payment_requests`: trip, from (who asks), to (who pays), amount,
  currency, message, status (`sent`, `seen`, `paid`, `cancelled`), dates.
- "Mark paid" on a request makes a settlement, like it does now.
- Show "Requested 2 days ago" on the Settle up row, and allow a reminder after
  some time (not more than once a day).

## 4. App notifications (push)

- `expo-notifications` is already in the app (for reminders), but push from a
  server needs more setup:
  - Android: Firebase Cloud Messaging key, uploaded to EAS.
  - iOS: Apple push key (APNs), when we ship on iPhone.
  - Then a new native build.
- On sign in, get the Expo push token and save it on the server for the user
  (one user can have many phones).
- The server sends the request with the Expo Push API. Tapping it opens
  `landfall://trip/<id>/settle`.
- The user must allow notifications. Ask at a good moment, not on first launch.

## 5. WhatsApp

Two ways. Start with the free one.

| Way | Cost | Who presses send | Needs |
|---|---|---|---|
| Click to chat link (`https://wa.me/<number>?text=…`) | Free | The user, in WhatsApp | Nothing. With a phone number it opens the right chat. |
| WhatsApp Business Platform (Cloud API) | Paid per message | The server, automatically | Meta business account, a business number, approved message templates, user opt-in |

- Today the app uses the link without a number, so WhatsApp asks which chat to
  send to.
- With phone numbers (step 2), use `https://wa.me/<number>?text=…` to open
  the right chat.
- Only move to the Cloud API if automatic messages are really needed. It costs
  money and Meta must approve each message template.

## 6. Invites and shared trips

- Already noted in the README roadmap and in `lib/invite.ts`.
- Replace the trip-id invite code with a random token from the server.
- Sync trips, expenses and settlements between phones.

## Where the UI is in the code

| Part | File |
|---|---|
| Ask button on Settle up | `components/settle-up.tsx` |
| Request sheet (message, notification, WhatsApp) | `components/request-sheet.tsx` |
| Phone number field | `components/phone-field.tsx`, `lib/phone.ts`, `lib/profile.ts` |
| Invite link | `components/invite-link-card.tsx`, `lib/invite.ts` |
