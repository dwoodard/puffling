# Pufflings: remaining to-dos and notes

_Last updated December 12, 2026. Check things off as you go (`- [x]`)._

**Where things stand:** the web game is live at https://pufflings.on-forge.com/ (game at `/play/`), deployed from Forge: push to `main`, GitHub checks it and moves `production`, and Forge deploys. The old GitHub Pages copy (https://dwoodard.github.io/puffling/) still runs. It has 83 kinds of pets: 35 everyday pets, 43 seasonal pets drawn for every season through November 2028, and 5 secret pets (John, Sam, Larry, David and Darryl). Kids can also draw their own pets in the pet maker (`maker.html`). There's a pet editor, an admin page, QR playdates with games (live over the server when both phones are online), touch play, hatch certificates, memberships through signed codes (family = 6 codes), and in-app purchase code waiting for store keys. The Android and iPhone projects exist in `/native`, and GitHub builds an Android test app on every push. Nothing has been submitted to a store yet.

## ⏭️ Do these next (in order)

1. **Confirm the web address.** The game now points at `pufflings.on-forge.com` (Forge). If a custom domain is coming, switch before sharing widely (🔴 below).
2. **Set up the support email** and put it in `supportEmail` in `play/config.js` (the privacy and terms pages read it from there).
3. **Deploy the family code server** (`server/README.md`) with the private key and a RevenueCat secret key, then set `codeServer` in `play/config.js`.
4. **D-U-N-S number for Zibble Zabble LLC**, then the Apple ($99/yr) and Google ($25) organization accounts.
5. **First iPhone build in Xcode** and the Android test build on a real phone; run the real-device checklist below.
6. **Store products + RevenueCat** (Purchases section), then TestFlight and a Play closed test.

---

## 🔴 Fix before launch (found in the December 12 check)

- [x] **First visit downloads about 16 MB.** Fixed December 12: the first visit now caches about 430 KB of core files. Each pet's sprite sheet is saved the first time it's shown (about 40 KB each), so pets a player has seen keep working offline.
- [x] **"Test speed" was visible to every player.** Fixed December 12: it now shows only with the owner pass, and any player save that was sped up goes back to normal speed.
- [ ] **Pick the final web address before sharing widely.** Web saves live in the browser *per address*. Moving from `dwoodard.github.io/puffling` to a new domain or server later would leave everyone's pets behind unless they copy a backup code first. December 12: moved to `pufflings.on-forge.com` on Forge for now; a custom domain (e.g. `puffling.app`) would mean one more move.
- [ ] **Private repo = no GitHub Pages on the free plan.** If the repo goes private, either pay for GitHub Pro/Team or move hosting (see above) first, or the site goes offline.
- [ ] **Support/contact email.** The privacy page names Shalyce Woodard but no email. Both stores require a support email and URL. Set up something like `hello@` on a Zibble Zabble domain.
- [x] **Update GitHub Actions versions.** (Done December 12.) The Android build warns that `checkout`, `setup-node`, `setup-java` and `upload-artifact` @v4 run on deprecated Node 20. Bump to the current majors.

---

## 📅 Seasonal releases: the 24-month plan

Every season below has art and releases **automatically** at local midnight on its start date (players see the "new eggs" announcement on their first visit). Schedule: `play/seasons.json`. Plan: `docs/SEASONS.md`.

| Dates | Season | Pets | Art |
|---|---|---|---|
| Dec 1–31, 2026 | 🎄 Holiday (Y1) | Reindeer, Snow Fox | ✅ |
| Jan 2027 | ⛄ Snow Days (Y1) | Franky the snowman, Snowy Owl | ✅ |
| Feb 2027 | 💝 Valentine's (Y1) | Lovebird, Heart Bunny | ✅ |
| Mar 1–19, 2027 | 🍀 Lucky Days (Y1) | Lucky Ladybug, Clover Sprite | ✅ |
| Mar 20–Apr 30, 2027 | 🌷 Spring (Y1) | Lamb, Chick, Phoenix | ✅ |
| May 1–Jun 14, 2027 | 🌼 Garden (Y1) | Bumblebee, Butterfly | ✅ |
| Jun 15–Aug 31, 2027 | 🌊 Summer (Y1) | Sea Turtle, Axolotl, Nessie | ✅ |
| Sep 2027 | 🍎 Back to School (Y1) | Bookworm, Hedgehog | ✅ |
| Oct 2027 | 🎃 Halloween (Y1) | Batling, Pumpkit | ✅ |
| Nov 2027 | 🍂 Harvest (Y1) | Turkey Chick, Red Squirrel, Sasquatch | ✅ |
| Dec 2027 | 🎄 Holiday (Y2) | Polar Bear, Gingerbread Pup | ✅ |
| Jan 2028 | ⛄ Snow Days (Y2) | Arctic Hare, Frost Sprite | ✅ |
| Feb 2028 | 💝 Valentine's (Y2) | Honey Bear, Lovebug | ✅ |
| Mar 1–19, 2028 | 🍀 Lucky Days (Y2) | Lucky Cat, Clover Snail | ✅ |
| Mar 20–Apr 30, 2028 | 🌷 Spring (Y2) | Duckling, Spring Fawn | ✅ |
| May 1–Jun 14, 2028 | 🌼 Garden (Y2) | Dragonfly, Pond Frog | ✅ |
| Jun 15–Aug 31, 2028 | 🌊 Summer (Y2) | Dolphin, Crab | ✅ |
| Sep 2028 | 🍎 Back to School (Y2) | Raccoon, Chipmunk | ✅ |
| Oct 2028 | 🎃 Halloween (Y2) | Ghost Pup, Cornlet | ✅ |
| Nov 2028 | 🍂 Harvest (Y2) | Harvest Mouse, Moose Calf | ✅ |
| Dec 2028 → | Year 1 repeats | Reindeer, Snow Fox… plus any encores | ✅ |

**Ongoing season tasks**
- [ ] A week before each season: open the game with the phone's date set to the start day (or use an owner pass) and check the eggs, announcement and art. Fix anything in the pet editor.
- [ ] After each season: note which pets kids loved most and add favorites to that season's `encore` list so they return every year.
- [ ] Decide whether the season pass (consumable) should instead be a non-consumable per season (Apple sometimes prefers that). See Purchases.
- [ ] **By summer 2028:** decide on a year 3 (new pets) or let years 1–2 repeat. A third year means adding a third list to each season's `years` in `seasons.json` and drawing ~20 pets.
- [ ] Know the limit: seasons follow the **phone's clock**, so a kid who changes the date can open a season early. That's acceptable offline; a server check would be needed to stop it.
- [ ] Optional touch-ups in the editor: Pony and Kirin heads, Koala, Fawn and Moose Calf are a bit generic. The secret pets' teen frames were made by shrinking their grown-up art; hand-drawn teen art would look even better.

---

## 🤖 Android app (Google Play)

- [ ] **Test the current build on a real Android phone.** GitHub → Actions → "Android test build" → latest run → Artifacts → install. Try: hatching, QR playdates (camera), reminders, the Home Screen widget, the wandering pet ("Display over other apps"), offline play.
- [ ] Google Play Console account ($25 once). **Organization account under Zibble Zabble LLC** needs a D-U-N-S number but skips the "12 testers for 14 days" rule that new personal accounts must pass.
- [ ] Confirm the app ID `com.zibblezabble.puffling` (it can never change after the first upload).
- [ ] Release signing: in Android Studio, Build → Generate Signed Bundle (AAB). **Back up the upload key** somewhere safe (or use Play App Signing).
- [ ] Set version numbers in `native/android/app/build.gradle` (`versionCode` goes up every upload, `versionName` like `1.0.0`).
- [ ] Store listing: name, short and full description, feature graphic, phone screenshots, icon (512 px), category Games → Casual or Simulation.
- [ ] Target audience: under 13 → **Families policy**. Content rating questionnaire. **Data safety** form: no data collected (RevenueCat purchase records: see Purchases).
- [ ] Be ready to explain **"Display over other apps"** (wandering pet): off by default, a parent must enable it in system settings, daytime only, a few seconds, tap opens the app. If Play rejects it, remove `SYSTEM_ALERT_WINDOW` from `native/plugins/puffling-native/android/src/main/AndroidManifest.xml` and ship without the wanderer first.
- [ ] Notification permission prompt on Android 13+ (reminders): check it appears only after the grown-up gate.
- [ ] Closed test track → production.

## 🍎 iPhone / iPad app (App Store)

- [ ] **First build in Xcode** on your laptop: `cd native && npm install && npx cap sync ios && npx cap open ios`. Pick the Zibble Zabble team for **both** targets (App and PufflingWidget). The widget target and App Group were added by script and haven't been compiled yet, so expect a small fix or two.
- [ ] Run on the iPhone 7 (iOS 15). Test: hatching, QR camera, reminders, widget (long-press Home Screen → +), purchases sandbox.
- [ ] Apple Developer Program ($99/year) as an **organization** (Zibble Zabble LLC, needs the D-U-N-S number).
- [ ] App Group `group.com.zibblezabble.puffling` registered (Xcode does it with automatic signing).
- [ ] Version/build numbers in Xcode (build goes up every upload).
- [ ] App Store Connect listing: name, subtitle, description, keywords, support URL, privacy policy URL, screenshots (6.9" and 6.5" iPhone; iPad if supported), age rating.
- [ ] **App Privacy**: "Data Not Collected" (check RevenueCat's guidance for the purchase-history disclosure).
- [ ] Decide: **Kids category** (stricter: no third-party ads, parental gates, which we have) or Games → Family.
- [ ] Archive → TestFlight → test on the iPhone 7 → submit.
- [ ] Note: Capacitor must stay on **8.x**. Capacitor 9 needs iOS 16 and would drop the iPhone 7.
- [ ] The wandering pet is Android-only (iOS doesn't allow drawing over other apps); the iPhone gets reminders and the widget instead.

## 💳 Purchases (RevenueCat, codes, web sales)

- [ ] Create the products in App Store Connect **and** Play Console with these IDs (or change them in `play/config.js` → `store.products`):
  `puffling.individual.monthly`, `puffling.individual.yearly`, `puffling.family.monthly`, `puffling.family.yearly`, `puffling.rooms2`, `puffling.rooms4`, `puffling.deluxe`, `puffling.seasonpass` (and `puffling.classroom.yearly` if Apple asks).
- [ ] RevenueCat account → project → connect the iOS app and the Android app (store keys).
- [ ] Entitlements `individual`, `family`, `classroom`, `rooms2`, `rooms4`, `deluxe`; one Current offering with a package per product.
- [ ] Apple: turn on **Family Sharing** for the family subscriptions.
- [ ] Paste the two **public SDK keys** into `play/config.js` → `store.revenuecat`, then `npx cap sync`.
- [ ] Sandbox tests: buy, cancel, restore on a second device, subscription expiry.
- [x] Prices (December 13): Individual $0.99/mo or $10/yr (one device), Family $4.99/mo or $50/yr (6 individual devices), Classroom $19.99/yr per classroom (one classroom account, up to 8 pet rooms); packs $1.99, $2.99, $2.99, season pass $1.99. Set these in each store.
- [ ] **Classroom membership:** schools usually pay by invoice. Keep it code-based, and add the IAP version only if Apple requires it.
- [ ] **Web sales (optional, earns before the stores):** a small Laravel + Filament + Stripe site that sells memberships and emails a signed code automatically (same codes the game already accepts). Don't link to it from inside the store apps.
- [ ] Reward videos (computer job) are built but **off** (`ads.provider: null`). Only turn on with a kids-certified network (Kidoz/SuperAwesome), a native `KidsRewardedAds` plugin, and updated privacy forms. Many kid platforms avoid rewarded ads entirely, so this is optional.

## 🌐 Website and hosting

- [x] Hosting on Forge (`pufflings.on-forge.com`, `server/README.md`). If the address changes again, replace it in `play/config.js` (`publicUrl`, `privacyUrl`), `server/lib.php` (`REVOKED_URL`) and `index.html`.
- [ ] Host the family code server (`server/`) on Forge with HTTPS; set `codeServer`.
- [ ] When the apps are live: swap the "coming soon" store boxes on the landing page for real links (Apple's and Google's official badge rules apply).
- [ ] Add real screenshots or a short gameplay GIF to the landing page.
- [ ] Optional: a "For teachers" section with the classroom pitch and a contact form.

## 🔐 Admin, codes and security

- [ ] The admin key (`Puffling-admin-key.txt`) is the master key for all codes. Store it in a password manager, share it with Shalyce privately, never commit it.
- [ ] Add your own email to `admins` in `play/config.js` if you want to sign in too.
- [ ] **Never regenerate the key pair casually.** A new public key invalidates every code ever issued. If the key leaks, plan a rotation (new key plus a grace period).
- [ ] Codes are checked offline, so a leaked code works once **per device**. Revoke through the admin page → `play/revoked.json`.
- [ ] Keep the owner pass private. Revoke and reissue if it's ever shared.
- [ ] The pet editor commits with a GitHub fine-grained token (this repo only, Contents read/write). Use a token that expires, and remove it from shared computers.
- [ ] Secret pets (John, Sam, Larry, David, Darryl) aren't inside the store builds (`native/scripts/strip-secret.js` strips them). An egg code for a secret pet, or your owner pass, downloads it into the app on your family's phones. Keep those codes private: Apple can reject hidden code-unlocked content, and John resembles a Warner Bros character.
- [ ] Revoking a family code turns off all 6 of its family codes.

## ⚖️ Legal and privacy

- [x] Privacy policy (December 13): reminders, widget, wandering pet, Individual/Family/Classroom codes, schools section, Forge hosting. Still add the contact email (via `supportEmail`); re-check before each store submission.
- [x] **Terms of use page** (December 13): `terms.html`, linked from the home page, the privacy page and the store screen (iPhone also links Apple's standard EULA). Worth a quick look by a lawyer before launch.
- [ ] Quick trademark check on the name "Pufflings" in the app stores and USPTO before printing anything.
- [ ] COPPA: we collect nothing about kids. Keep it that way for any new feature (no accounts, no analytics with IDs, no chat).
- [ ] All pets are original designs. Keep avoiding look-alikes of famous characters (in-house art reviewed in the editor before release).

## 🧪 Real-device test checklist (before each release)

- [ ] iPhone 7 (iOS 15) Safari + Home Screen app: hatch, feed, play, grow (use owner/test speed), save survives closing.
- [ ] An egg in another room waits (red dot), then hatches when you open its room; the certificate shows after naming.
- [ ] Touch play: drag to walk, swipe up, hold, rub, flick the ball, drag food (no page scrolling, no long-press menu).
- [ ] Pet maker on the iPhone 7 and a computer: draw, preview, make a code, scan it into the app, hatch it, playdate with it.
- [ ] Family codes on two phones with the server on: code 1 works once, a second phone is refused, code 3 works.
- [ ] Store purchase (sandbox): buy the family membership, open Family devices, scan code 2 on an Android phone, rename it, remove it, and check it loses the membership.
- [ ] Secret pet in the store app: redeem a John egg code (needs internet once), then reopen offline.
- [ ] Two phones: QR playdate (both see the same visit), gift egg by QR, friend link.
- [ ] A new season on its start date: announcement, free pick, members get all.
- [ ] Redeem a family code, a pack code and an egg code; revoke one and confirm it turns off.
- [ ] Backup code → restore on another phone.
- [ ] Offline (airplane mode) after first load.
- [ ] Store apps: reminders arrive at sensible times, widget updates, purchases and restore, wandering pet (Android).

---

## 🎒 Classroom round 2, Social and Foodie (added December 13, 2026)

- [x] Fixed: the action buttons sometimes all grayed out. The dim rule passed `undefined` to `classList.toggle`, which flips the class on every update instead of setting it.
- [x] Foodies are never too full; a disliked food makes them very grumpy. Cuddly is now **Social**: lonely fastest, visits cheer them most (in-house play less, cuddles least). Old Cuddly pets become Social.
- [x] Homework mode for classrooms (30 min, desk, chalkboard math, reading time), "Homework time for every pet" in Teacher tools, desks in the house view.
- [x] Take-home weekend pets with QR codes both ways; guest rooms don't count against the student's rooms.
- [x] Classroom-only pets: Ferret 🥪, Professor Owlet 🧃, Crayonsaur 🍕 (made with tools/make_pets.py) plus the Bookworm year-round.
- [ ] Real-device test: take-home QR codes are long (about 530 characters); check they scan quickly on an iPhone 7 camera.

## 😊 Feelings and show-off tricks (added December 13, 2026)

- [x] Feelings chip under the scene (tap for details): Super happy, Happy, Okay, Bored, Lonely, Grumpy, Super hungry, Sleepy.
- [x] New meters per pet: **Cheer** (drops while needs are unmet; personality's cranky need counts double) and **Friends** (drops over time; visits, playdates, playing together, walks and cuddles fill it).
- [x] Personalities now shape feelings: Foodie is hangry, Sleepy is grumpy when tired or woken, Playful when bored; Cuddly gets lonely fastest, Shy hardly ever; Brave and Silly rarely grumpy. Personality descriptions updated.
- [x] Grumpy pets get a storm cloud, lonely ones a thought bubble with a heart; grumpy and lonely pets show the room's "needs care" dot.
- [x] Tricks sheet: **Show off** lists every boredom activity the pet knows; grumpy or super hungry pets refuse (shake + storm cloud) until they feel better. Lonely pets still perform but wish a friend were watching.
- [x] Moving off GitHub Pages: links and QR codes always use `publicUrl`. The old GitHub copy shows "Pufflings has moved!" and a 🧳 button that carries the whole save to the Forge address (also in Settings). After moving, Add to Home Screen again from the new page.
- [ ] Once everyone has moved (a few weeks), turn GitHub Pages off in the repo settings.
- [ ] Ideas for later: a mood journal on the profile, "best friend" between housemates who play together a lot.

## 🤝 Live play between phones (added December 13, 2026)

Playdates now go live over the Forge server when both phones are online (`server/live.php`, plain PHP + SQLite, no Laravel or WebSockets needed). The first phone to scan opens a random room and puts its id in the reply QR code; the other phone joins. Each phone checks for new moves about 3 times a second and lines up its clock with the server's, so both phones start together even when their clocks disagree.
- [x] 🪢 **Tug-of-war** (new game, live only): tap as fast as you can; the flag moves toward whoever is faster. Taps stop 1.5 s before the end so both phones agree on the winner (3 stars, the other pet gets 2).
- [x] 💃 Dance party: one shared team score on both phones. 🙈 Hide and seek: a find on either phone counts for both.
- [x] 👋 Wave and 🎾 Throw the ball buttons during any live playdate; the friend's phone shows it. A small 🟢 live tag on the Goodbye button.
- [x] Fallback: if either phone can't reach the server, the old no-internet playdate runs (tug-of-war turns into the dance party).
- [x] Privacy: rooms hold only moves, the random device id and the time, deleted after 15 minutes. Privacy page updated.
- [ ] Add "live playdates" to the store privacy forms (App Store privacy labels, Google Play data safety): device id + gameplay, not linked to identity, deleted quickly.
- [ ] Later: more live games (catch, follow the leader), and high-fives.

**Bluetooth (store apps only, later):** Safari on iPhone has no Web Bluetooth, so the web game can't use it. In the apps it would need Apple's Multipeer Connectivity (iPhone ↔ iPhone), Google's Nearby Connections (Android ↔ Android), or a custom Bluetooth Low Energy plugin for mixed phones. It could reuse the same game messages as a "no Wi-Fi needed" upgrade. Not planned until the apps are out.

## 🍎 Classroom features (added December 13, 2026)

What the classroom code already did: one classroom device with up to 8 rooms, every seasonal egg, school furniture, weekend pause, a teacher PIN on settings and the shop, a pet helper of the day, class treats. New:
- [x] 🍎 **Our class** button (top bar, classroom mode only): star chart, today's class jobs, class view, teacher tools.
- [x] **Class jobs:** helper, feeder, bath helper, play buddy, dog walker; one name further each school day (weekends keep Friday's jobs). Doing the job earns a class star once per day.
- [x] **Star chart and class party** (goal 5–100, default 20): confetti, every pet +30 fun, +20 coins.
- [x] **Teacher tools** (PIN, stays unlocked 10 minutes): ±stars, quiet time 5/10/15 min, school-break pause, class treat, print every pet's certificate.
- [x] **School hours** option: pets are awake only between start and end times on weekdays.
- [x] **Class view** for the smartboard: all pets with needs bars (orange border when a need is low), jobs, star chart; full-screen button on computers.
- [ ] Ideas for later: a printable jobs poster, a classroom "pet of the week", and letting the teacher rename the jobs.

## 👆 Touch play (added December 12, 2026)

- [x] Drag left/right: pet follows your finger (runs when you drag fast), stops and looks up when you let go.
- [x] Swipe up: jump (flying pets fly up and flutter down).
- [x] Press and hold: cuddle with growing hearts; a tired pet falls asleep in your arms.
- [x] Rub back and forth: belly rub. Cuddly pets love it, silly pets giggle, shy pets have enough after 3 rubs, others after 6.
- [x] Flick the ball (John: gold coin): pet chases it and brings it back.
- [x] Feed: the food lands in the room; drag it to your pet or tap it. Left alone, the pet walks over and eats it.
- [x] Tips for untried gestures appear now and then in the status line.
- [x] Playdate games picked on the QR code screen; also on the visit bar for friend visits and housemates.
- [ ] Ideas for later: drag the pet into the bath or onto its bed; draw a circle to spin (and "teach" it over a few days); two kids on one tablet each dragging a pet; more playdate games (tag, picnic, high-five).
- [ ] Test the gestures on the iPhone 7 and an Android phone (especially that swipes don't scroll the page and long-press doesn't pop up a menu).

## 🐣 Certificates, likes and dislikes, rooms, family sharing (added December 12, 2026)

- [x] Hatching shows a "Certificate of Hatching": name, kind, coat, hatch date, personality, home room, loves and doesn't-likes. Open it any time from the pet's profile (tap the card or 📜 Certificate) or by tapping a discovered coat in the Pet Book.
- [x] Likes and dislikes: favorite food (per kind), one liked and one disliked snack (per pet), favorite room (home), disliked room types by home (night pets: bright rooms; snow pets: hot places; dragons: cold and wet; flyers: cramped spaces; sea pets: dry places…). A disliked room makes fun drop faster and the pet grumbles about it; the home room makes it drop slower. Disliked food still counts toward rare coats but gives a "Bleh!" and no fun.
- [x] The pet editor sets a pet's disliked room types (`species.dislikes.rooms`, with a "use the default" button and a list of rooms it will be grumpy in) and a custom room's traits (`rooms.<key>.traits`) in the room designer (December 13).
- [x] Rooms: everyone starts with 4. Room extension (+2), Big house (+4), family/classroom membership (+2); the house tops out at 8. Families who already had more pets keep them.
- [ ] Create `puffling.rooms4` (Big house) in both stores and the `rooms4` entitlement in RevenueCat.
- [x] Family sharing: replaced by the 6 family codes (see the next section).
- [x] Google Play can't share in-app purchases with family: covered by the family devices screen (server).
- [x] School furniture for the Classroom membership: school desk, class library, chalkboard and playground slide (each with its own pet activity).
- [x] Secret pets in the store apps: redeeming an egg code for a secret pet (or an owner pass) downloads that pet from the website once and keeps it on the phone; if the phone ever clears its storage, it downloads it again. Needs the website to stay reachable (see 🔴 hosting).
- [ ] Apple review risk: code-unlocked content that reviewers can't see can be rejected as a "hidden feature". This is only for your own family's devices, so keep codes for secret pets private and don't mention secret pets in the store listing.

## 🥚 Hatching, family codes, pet maker (added December 12, 2026)

- [x] Eggs wait for you: when an egg is ready and you're in another room (or the app is closed), it stays an egg, shows a red dot in the room tabs and the house, and hatches as soon as you visit its room. Reminders on phones say "Your egg is ready to hatch!".
- [x] Family membership = up to 6 family devices. The parent's device (the store buyer, or the first device to use a family code) gets **⚙️ Settings → 👨‍👩‍👧‍👦 Family devices** (also in Memberships → Manage family): every code with the device using it (kind, a name the parent gives it, when it joined, last seen), Show code for unused ones, ✏️ rename and 🚫 remove. A removed device loses the membership the next time it opens with internet, and can rejoin later with a new code. Other family devices see "managed on the parent's device".
- [x] **Family sharing only appears once the server is set up** (`codeServer` in `play/config.js`). Until then the app shows nothing about sharing, and nothing tells families to ask you for codes. You can still make family codes by hand on the admin page if you ever want to (give the parent code 1; their device manages the rest).
- [ ] **Deploy the family code server** (`server/`, see `server/README.md`) on Forge, then set `codeServer` in `play/config.js`. Don't share the app until this is live.
- [x] Store-bought family memberships set themselves up: the first time the parent opens Family devices, the server checks the purchase with RevenueCat and makes the family (the parent's device is code 1). Works for iPhone families who don't use Apple Family Sharing, and Android. Family devices renew automatically while the subscription renews; a parent on a new phone opens Family devices again and keeps the same family (the old phone's spot is freed).
- [ ] Later: a way to move the parent role to another device for families made from admin codes (today it's the first device; store families move with the purchase).
- [x] Pet maker (`maker.html` on the website): draw a 32×32 pet with mirror drawing, fill, undo and starter shapes, pick a name, favorite food and home, watch it move, then get a pet code + QR. Nothing is uploaded.
- [x] In the game: 🏠 → add a room → 🎨 Add a pet you made (paste or 📷 scan), or open the maker's "Hatch it here" link. Made pets get every stage and animation, an egg in their own colors, a normal coat, 3 rare coats and a "Starry" super-rare coat (their favorite food). Up to 20 per device.
- [x] Made pets work in playdates and friend visits: the pet code rides along in the friend code, so the friend's phone can draw it.
- [ ] Ideas: let kids draw a second pose (or the egg); share made pets as gift eggs; a members-only perk for more made pets.
- [ ] Apple and Google look at user-made content in kids' apps. Made pets are drawn by the player on their own device and only travel inside codes they choose to share, with no chat or uploads. Mention this in the review notes if asked.

## 🤫 Sam, Larry, David and Darryl (added December 12, 2026)

- [x] Sam is a secret pet from your sprite sheets (silver, frost and lilac coats). Teen frames are made from his grown-up frames, about 85% the size (`tools/make_teen.py`; John and Larry too). When bored, he blinks around the room: he fades out and pops up somewhere new each time the animation loops (from your `teleport.js` rules). His extra "bored" rows sit at the bottom of his sheets (`species.anims` in pets.json), and the pet editor now keeps those rows.
- [ ] I picked Frosty tea as his favorite food and the Night garden as his home (so he dislikes bright rooms). Change them in the pet editor if you have something else in mind.
- [x] Larry, the moonlight dancer (moonlight, sage and orchid coats): favorite food is a new 🌝 Moon pie, home is the Night garden. When bored he either puts on his cool shades (his "bored" rows) or dances on his hind legs; his Play button is "🕺 Dance with Larry".
- [x] David, the twig who plays hide and seek (fern, autumn and willow coats): favorite food Wiggly worms, home the Deep woods. When bored he picks the lock on a little treasure box; his playful move is pretending to be a twig ("🌿 Twig hide and seek").
- [x] Darryl the Daringdoo (electric, violet and lagoon coats, plus rare coats and a super-rare Galaxy coat; Darryl hasn't been restyled yet, tell me his colors if you have something in mind): favorite food Rainbow mochi, home the Sky (he counts as a flyer). When bored he zooms around the room in a figure eight on flying magic with a rainbow sparkle trail (from his `flight.js`); his playful move is juggling ("🤹 Toy toss").
- [x] The secret pets have the full coat set like every other pet (3 coats, 3 rare coats from blueberries / strawberries / lemons, 1 super-rare coat from their favorite food), styled to each pet (`tools/style_coats.py`, after `tools/make_coats.py`):
  - **David** is green: Fern, Willow, Moss; rare Blue Spruce, Red Maple, Golden Aspen; super-rare Autumn (your autumn art). His twig browns stay.
  - **Larry** is blue/gray: Moonlight, Slate, Storm; rare Blue Moon, Pink Moon, Harvest Moon (just a hint of color); super-rare Full Moon. Every grown-up Larry shimmers like the moon (a soft light sweeps across him). Your untouched moonlight art is kept in `tools/art/` so the shimmer can be redone. (Your sage and orchid coats were replaced to keep him blue/gray; they're still in your sprite package.)
  - **Sam** stays light gray: rare coats add an outline in the food's color and lightly colored feet; super-rare Starlight has a night-blue outline, gold feet and gold sparkles.
  - **John**'s super-rare coat is Black Gold: shiny black with gold sparkles.
- [x] Next secret pet from the same kind of package: `python3 tools/import_secret.py <folder> <key> "<Name>" --food <food> --home <room>` converts the sheets and adds it to pets.json; then `tools/make_teen.py <key>` and `tools/make_coats.py <key> --sig-key … --sig-name … --sig-hue …`.

---

## 💡 Suggestions (from today's check)

**High value**
- **Sounds** (done December 13): soft synthesized effects for care, tricks, hatching, growing up, sleep and coins, only on taps, with a Sounds switch in Settings; on iPhone they follow the silent switch. Still to do: gentle background music and a seasonal-announcement jingle.
- **Cloud backup (later)**: today a lost phone means lost pets unless a backup code was saved. A COPPA-safe option is a parent-email "save code" or iCloud/Google backup of the native save. This needs a server or the store's backup.
- **Gentle "save your pets" nudge**: remind grown-ups to copy a backup code once a month (web) since browsers can clear storage.

**Nice to have**
- Spanish translation (big audience, small effort for a text-light game).
- Accessibility: larger tap targets option, reduced-motion setting (sparkles/confetti), screen-reader labels on action buttons.
- Classroom extras: a printable "pet care chart" and jobs poster; class jobs that follow the kids' own job chart names.
- More furniture and rooms per season (seasonal décor sells well as packs).
- Achievements / sticker book (first trick, first rare coat, 7-day streak).
- Year 3 seasonal pets (see Seasonal).

## ✅ Quick check results (December 12, 2026)

Automated run on a small 320×568 screen, everything **passed**: website and privacy page; egg picker (35 everyday plus current seasonal); hatching; feed, bath, play, walk, tricks, computer job, sleep; Pet Book, profile, shop, house; friend visit; settings; memberships behind the grown-up check; family code redemption; admin sign-in, 24-month timeline and code creation; pet editor. No errors.

Later the same day, also tested in the browser: touch gestures, dance party and hide and seek on two simulated phones, hatch certificates and likes/dislikes, 4→8 rooms, school furniture, John imported into a store-style build, eggs waiting for you, 6 family codes with the server (one phone per code), the pet maker and made pets in playdates. The 25 quick checks still pass.

Also verified earlier today: two-phone QR playdates in sync, all seasons Dec 2026 to Nov 2028, Phoenix rebirth, John's gold play, Unicorn, in-app purchase flow (simulated store), reminders, widget and wanderer settings (simulated phone), secret pets stripped from store builds, Android build passing on GitHub.

**Not yet tested on real hardware:** iPhone build (needs Xcode), the iOS widget, real purchases, real notifications, the Android widget and wanderer on a phone.
