# Two-phone test (step 5d)

Checks that sync and invite links work between two real phones.
Build: the newest EAS **preview** build. Not a development build: that one needs a computer.

## Before you start

| Check | Why |
|---|---|
| Phone 1 (yours): install the new APK **over** the old app. Never uninstall first. | Uninstalling deletes your events. Same signing key, so the events stay. |
| Phone 2 (friend): an Android phone with a **different** Google account. Install the same APK. | Sync is per account. |
| Google Cloud → Google Auth Platform → Audience: if it says **Testing**, add the friend's Gmail under **Test users**. | In Testing mode only listed accounts can sign in. |
| On phone 1, one event has your friend's name typed in, with an expense they share. | To try "that's me". |

On its first sync, phone 1 makes a backup of the database (`landfall-before-sync-<time>.db`), then uploads all your events.

## Steps

| # | Phone | Do | Expect |
|---|---|---|---|
| 1 | 1 | Open the app. Account tab → **Sync** card. | "Up to date", synced just now. |
| 2 | — | Supabase → Table Editor → `trips`. | Your events are there. |
| 3 | 1 | Open the event → People → **Share**. Send the link to phone 2. | A link like `axelchavez.com/landfall/join?t=…` |
| 4 | 2 | Close Landfall first. Tap the link. If the chat app opens its own browser, choose **Open in Chrome**. Tap **Open in Landfall**. | The app opens on "You're invited to an event". |
| 5 | 2 | **Continue with Google**. | Event name, dates and people show. |
| 6 | 2 | Under "Are you one of these people?", pick the typed name. **Join as <name>**. | The event opens with the same flights, trains, stays, places and expenses as phone 1. Photos appear a moment later, once phone 1 has uploaded them. The shared expense is theirs. |
| 7 | 1 | Wait 1 minute, or **Sync now**. People tab. | No second copy of your friend. |
| 8 | 2 | Add an expense. | On phone 1 within about 1 minute. |
| 9 | 1 | Change the event title. | On phone 2 within about 1 minute. |
| 10 | 2 | Airplane mode on. Edit an item title. Then on phone 1 edit the same title. Airplane mode off on phone 2. | Phone 1's edit wins on both phones: it was made last, even though phone 2 sends later. |
| 11 | 1 | Take someone off an item. | Gone on phone 2 too. |
| 12 | 1, 2 | Phone 1: People → **Show QR**. Phone 2: Events → **Join**, and scan it. | "You're already in this event", without the browser. **Open event** opens it. |
| 13 | 2 | Open a place with a photo from phone 1. Tap the photo → **Save to my phone**. | It says "Saved on this phone", and the picture is in the gallery. |
| 14 | 2 | Same photo → **Remove photo**. | A warning names the friends in the event. After **Remove photo** it is gone on phone 1 too, and from `trip-photos` in Supabase. |
| 15 | 2 | Remove the photo of an expense that phone 1 made. Sync both, twice. | It stays gone on both. Phone 1 does not bring it back. |
| 16 | 1 | Edit an expense, a stay or a place, and save. | A warning asks first. Phone 2 gets the change after **Save changes**. |
| 17 | 2 | Add an expense with a name that is already in the event. | It cannot be saved. A free name is offered, like "Clothing 2". |
| 18 | 1 | Settings → **Default currency** → euro. Make a new event, add an expense in yen, and invite phone 2. | New event starts with EUR. Both phones show the same totals in euros. |
| 19 | 2 | Close the app on phone 1. On phone 2 add 3 photos to a place. | Phone 1 gets **one** notification, "<name> updated <event>". Phone 2 gets none. A tap opens the event. |
| 20 | 1 | Settings → turn **Friends' changes** off. Then change something on phone 2. | No notification on phone 1. The change still syncs. |
| 21 | 1 | People → **New link**. On phone 2, tap the **old** link. | "This invite link is not valid any more". |
| 22 | 1 | On phone 2 add 3 photos to one place and add an expense. Open phone 1, but not the event. | The event card shows **2**. Inside: Timeline 1, Money 1, and a dot on each. Opening them clears the dots and numbers. Phone 2 shows no numbers. |
| 23 | 2 | Settle up → **Mark paid** on a payment from phone 2 to phone 1. | Phone 1 gets "<name> paid you". A tap opens Settle up, and Done goes back to the event. |
| 24 | 1 | Settle up → **Mark paid** on a payment from phone 2 to phone 1. | Phone 2 gets "<name> got your payment". Phone 1 gets none. |
| 25 | 1 | Settle up → **Ask** → Send request. Then ask the same person again. | Phone 2 gets "<name> asks you to pay" with your text. The second time the app says you already asked. |
| 26 | 2 | Settings → **Language** → 日本語. Then change something on phone 1. | Phone 2 is all in Japanese, also after closing the app. Its message is in Japanese; phone 1 stays as it was. |
| 27 | 1 | Settings → **Theme** → Dark. Open an event, the Route tab, a flight and a place. Close the app and open it. Then pick Auto, and turn the phone's dark mode on and off. | Warm brown everywhere, the maps too, and the clock at the top is always readable. It is still dark after opening again. Auto follows the phone. |
| 28 | both | On the home screen, hold an event for 1 second: first an event phone 1 created, then one phone 2 created. Look at the People tab too. | Only the phone that created the event gets the delete question. On the other phone nothing happens. **OWNER** is next to the person who created it, on both phones. |
| 29 | both | Phone 1: make a shared album in Google Photos and copy its link. In Landfall open the event, tap its name, then **Paste link**. Phone 2: open the same page and tap **Open album**. Then **Remove link**. | The three prints open up, and phone 2 opens the same album. Removing asks first, and the link is gone on both phones. The album is still in Google Photos. |
| 30 | both | Phone 1: open the event's details → Destinations → **Edit**. Drag the first one to third place, tap **Fix the dates**, remove one, add one, then **Save changes**. | The row follows your finger and the page does not scroll with it. Saving asks first. Phone 2 gets the new order and dates. Flights, stays and places keep their dates. |
| 31 | both | Close the app on phone 2. On phone 1 change a destination, and a few seconds later paste an album link. | Phone 2 gets two notifications: "<name> updated <event>" and "<name> added a photo album to <event>". A tap on the album one opens Details, and Back goes to the event. |
| 32 | both | Phone 1 (it created the event): Details → **Lock**. Look at the event on phone 2, then add an expense and a photo there. | Phone 2 shows "The plan is locked", with no **+** and no edit buttons, and has no **Unlock**. The expense and the photo work and reach phone 1. |
| 33 | both | Unlock and wait 1 minute. Phone 2: airplane mode on. Phone 1: **Lock**. Then phone 2: change a flight, airplane mode off. | The flight on phone 2 goes back to how it was. Phone 1 gets no message about it. |
| 34 | both | Phone 1: **New event** → **Hangout**, a name, **Create event**. Invite phone 2 and join. | It opens on Money, with no Timeline or Route tab. Phone 2 shows the same tabs. |
| 35 | both | Phone 1: tap the event's name → **Photos** → **Take photo**. Then close and open phone 2. | The event shows a number, and a dot is next to **Details**. The photo is there, and opening the page clears them. |
| 36 | both | Phone 2: add an expense. Phone 1: Details → **What this event uses**. | **Expenses** and **Photos** say "In use" and cannot be turned off. Remove the expense and the switch works. It asks first, and the Money tab goes away on both phones. |
| 37 | 1 | Open a trip from before this version, one with photos. | Everything is still there, and all the switches are on. |
| 38 | both | Phone 1: make an event and add your friend's name in People. Phone 2: open the invite. | **Join event** is off until you pick a name or **I'm not on this list**. Pick the second one and keep a name like the one on the list: it asks "Are you <name>?". **Yes, that's me** joins, and People has no second copy. |
| 39 | both | Phone 1: make an event with nobody else in it. Phone 2: open the invite. | No list. Type your name and **Join event**. |
| 40 | both | Close the app on phone 2. On phone 1 add an expense, and lock the phone right after **Save expense**. | Phone 2 still gets "<name> updated <event>", without opening phone 1 again. |
| 41 | both | Close the app on phone 1. Phone 2: join an event phone 1 created, then add an expense right away. Wait 15 seconds and edit it. | Phone 1 gets three notifications: "<name> joined <event>", then "<name> updated <event>" twice. The second one takes the place of the first in the list. |
| 42 | both | Open Settings on both phones and look at **Photo space used**. On phone 1 add a photo to a shared event and wait a minute. Then turn on airplane mode on phone 1, close the app and open Settings again. | Both phones count one more photo. Without internet, the last number is still there. |
| 43 | 1 | Settings → **Send feedback**. Write a few words, pull the box down by its small bar, and open it again. Then **Send**. Try once more in airplane mode. | Your text is still there. After **Send** it says thank you, and the message is in Supabase: Table Editor, schema `private`, table `feedback`. In airplane mode it says it could not send, and keeps your text. |
| 44 | 1 | Settings → **Privacy policy**. Go back, change the language, and open it again. | The page opens inside the app, in the language of the app. |
| 45 | both | Phone 1: turn **Friends' changes** off and go to the Events page. Phone 2: add two expenses to a shared event, then a photo, then edit a place. Phone 1: tap the bell. Tap the line about the place, go back, and close the list. | The bell shows a number, with no notification. The list says "<name> added 2 expenses" with their names, the photo and the place, under **New**. The tap opens that place. When you come back to the bell, the number is gone and the lines are under **Earlier**. |
| 46 | both | **Do this last, with a Google account you do not need.** Phone 2: make an event alone, and one that phone 1 joins, with an expense in it. Then Account → **Delete account**, tick the box and confirm. | Phone 2 starts again like a new app. Phone 1 keeps the shared event with the name and the expense, gets no message, and can now lock it. Signing in again on phone 2 shows no events. |

## If something fails

Send the step number, a screenshot, and the text on the **Sync** card (Account tab).
