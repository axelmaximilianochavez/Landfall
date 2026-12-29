# Backend to-do

What to build when Landfall gets a real server. The app works offline on one
phone today. These items need accounts and a server so people can reach each
other.

| Feature | Works today | Needs the server |
|---|---|---|
| Ask someone to pay (Settle up → Ask) | A notification on their phone, or WhatsApp where you pick the chat | - |
| Phone numbers | Yes, in Account, saved on this phone only | Save on the server and verify by SMS |
| App notifications (push) | Reminders, and changes, new people and payments from Supabase (needs the Firebase keys, see README) | - |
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

- Done: Ask sends "Ana asks you to pay" with your text, once a day per person
  (`ask_to_pay` in `supabase/migrations/*_payment_alerts.sql`). Mark paid sends
  "Ana paid you" or "Ben got your payment".
- Maybe later: show "Asked 2 days ago" on the Settle up row. The app does not
  keep the requests, only the server knows the last time.

## 4. App notifications (push)

- Done for changes to a shared trip: each phone saves its address
  (`src/lib/friend-alerts.ts`), and the database sends the message
  (`supabase/migrations/*_friend_alerts.sql`).
- Left: iOS needs an Apple push key (APNs), when we ship on iPhone.
- Payments use the same way. Tapping one opens Settle up.
- Each phone gets them in its own language (`*_message_language.sql`). A new
  language needs its words there too.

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

- Already noted in the README roadmap and in `src/lib/invite.ts`.
- Replace the trip-id invite code with a random token from the server.
- Sync trips, expenses and settlements between phones.

## Where the UI is in the code

| Part | File |
|---|---|
| Ask button on Settle up | `src/components/organisms/expense/settle-up.tsx` |
| Request sheet (message, notification, WhatsApp) | `src/components/organisms/expense/request-sheet.tsx` |
| Phone number field | `src/components/molecules/phone-field.tsx`, `src/lib/phone.ts`, `src/lib/profile.ts` |
| Invite link | `src/components/organisms/people/invite-link-card.tsx`, `src/lib/invite.ts` |
