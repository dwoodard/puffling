# Pufflings

Tiny pixel pets you raise on your phone. Seasonal pets so far: Reindeer and Snow Fox (December), Franky the snowman and Snowy Owl (January), Lovebird and Heart Bunny (February), Lucky Ladybug and Clover Sprite (early March), Lamb and Chick (spring), Bumblebee and Butterfly (garden), Sea Turtle and Axolotl (summer), plus Phoenix (spring), Nessie (summer) and Sasquatch (harvest). Classic pets: Dog, Cat, Bunny, Guinea Pig, Hamster, Parrot, Goldfish, Pony, Tortoise, Mini Pig, Canary. Wild friends: Panda, Penguin, Hummingbird, Fox, Koala, Otter, Sloth, Lion Cub, Elephant, Red Panda, Hippo. Magical pets: Puffling, Dragon, Fairy, Unicorn (with an iridescent signature coat), Griffin, Kitsune, Kirin, Moon Jelly, Pegasus, Mushling, and three originals: Cloudlet, Lanternmoth and Pebblepup. Plain HTML/CSS/JS with no build step and no server. Each player's save lives on their own device.

## What's where

| Folder | What it is |
|---|---|
| `/` | The website: `index.html` (landing page), `privacy.html`, `admin.html` + `admin.js` |
| `/play` | The game itself (this is what the phone apps contain). Its own service worker and manifest |
| `/native` | App Store and Google Play projects (Capacitor 8), with the `puffling-native` plugin (Home Screen widget, Android wandering pet) and reminders. See `docs/APP-STORES.md` |
| `/docs` | `APP-STORES.md` (store checklist, purchases, reward videos) and `SEASONS.md` (the 24-month pet plan) |
| `/tools` | `make_pets.py`, the pixel-art generator |

Live: website `https://pufflings.on-forge.com/`, game `https://pufflings.on-forge.com/play/` (Forge; see `server/README.md`). The older GitHub Pages copy is at `https://dwoodard.github.io/puffling/`. The game used to be at the top level. Old links, QR codes and Home Screen icons are sent on to `/play/`, and the old service worker (`/sw.js`) now only cleans itself up. Saves are kept, since they live in the same site's storage.

## Put it on GitHub Pages

1. Create a repo (for example `puffling`) and push these files to the `main` branch.
2. In the repo, go to **Settings → Pages**, set **Source** to "Deploy from a branch", pick `main` and `/ (root)`, and save.
3. After a minute it's live at `https://<your-username>.github.io/puffling/`.

All paths are relative, so it works from a subfolder like that.

## Playing on a phone

- **iPhone:** open the link in Safari, tap **Share → Add to Home Screen**, then open it from the Home Screen icon.
- **Android:** open in Chrome and tap **Install app** (or the Install link in the game).

Install it before the egg hatches. On iPhone, the Home Screen app keeps its own save, separate from Safari's. Home Screen apps are also exempt from Safari's rule that clears a site's data after 7 days without a visit.

## How it works

| File | What it does |
|---|---|
| `index.html`, `style.css` | Layout and UI |
| `app.js` | Game logic: stats, moods, actions, tricks, growing up, saving |
| `sw.js` | Offline support (caches the app after the first visit) |
| `manifest.webmanifest`, `icons/` | Makes it installable |
| `pets/` | One sprite sheet per species and coat, plus `pets.json` (species, coats, and where each animation sits on a sheet) |
| `vendor/` | QR code maker (qrcode-generator, MIT) and QR scanner (jsQR, Apache-2.0), loaded only when needed |
| `tools/make_pets.py` | Draws every sprite sheet from code. Run `python3 tools/make_pets.py` from the repo root (needs Pillow) |

- **Saving:** `localStorage`, key `puffling.save.v1`. Saved every 5 seconds and whenever the app is closed.
- **Time away:** stats are calculated from the time passed since the last visit, capped at 48 hours.
- **Growing up:** egg (45 seconds) → baby → teen → adult. Baby and teen each last a random 7–10 game days. If the pet's average wellness (the mean of the four stats) while growing was 50 or higher, it becomes an **Adult**. Otherwise it becomes a **Scruffy**.
- **Rare coats:** feed a coat food on at least 3 of every 4 growing-up days (baby + teen) and a well-cared-for adult gets that food's coat:
  - 🫐 Blueberries → Blueberry, 🍓 Strawberry → Rosy, 🍋 Lemon → Sunny (every species)
  - Each species' favorite food unlocks its super-rare signature coat: Puffling ⭐ Starry Night, Dog 🍪 Cookies & Cream, Cat 🐟 Calico, Bunny 🌸 Blossom, Dragon 🌶️ Ember, Panda 🎋 Jade, Fairy 🍯 Rainbow, Cloudlet 🍧 Aurora, Lanternmoth 🍈 Glowbug, Pebblepup 🍄 Geode, Penguin 🦐 Iceberg, Hummingbird 🌺 Jewel, Guinea Pig 🥬 Tricolor
  - If more than one food qualifies, the one fed most often wins. The **Pet Book** shows every coat discovered on this device.
- **House:** each pet gets its own room: 4 to start, up to 8 with room packs or a membership (`BASE_ROOMS`, `MAX_ROOMS`, `maxRooms()`). The 🏠 button shows the house, which grows a floor for every two rooms. All pets keep living while you're in another room. Awake housemates can play together. Each pet's room matches its habitat (`HABITATS` in `app.js`: a snowy den for penguins, a cave for dragons, a hutch for guinea pigs…), and any habitat can be picked in the pet's profile. `FREE_ROOMS` in `app.js` is where a paid room extension would plug in.
- **Pet profile:** tap the pet's name at the top for rename, room style, Grandma's House, gift eggs and the Meadow.
- **Grandma's House:** send a pet away for 1, 3 or 7 game days. Time stands still there (no hunger, no growing), and the pet comes home with its stats topped up. Pick up early any time.
- **The Meadow:** a grown-up pet can retire there to free its room. Meadow pets can still be visited and brought home when a room is free.
- **Gift eggs:** an adult can make one gift egg every 7 game days, shared as a QR code or link (`#egg=...`). The egg hatches the giver's species in a new room. If the giver had a rare or signature coat and the new pet is raised well, it inherits that coat (a coat food fed while growing still takes priority). Each gift code opens once per device.
- **Choosing eggs:** players always choose the species for a new room, or pick a 🎲 Mystery egg.
- **Categories:** species are grouped in `pets/pets.json` (`categories` + each species' `group`), currently Classic pets, Wild friends and Magical pets. Add a category or a species in `tools/make_pets.py` and the egg picker, Pet Book and game pick it up with no other code changes.
- **Friends:** a friend link carries just the pet's name, species, coat, stage and a random pet id in the URL (`#friend=...`). Opening it adds that pet to your friend list.
- **QR playdates:** Visit → Show my code puts the same info in a QR code plus the time it was shown. A friend scans it with Visit → Scan code (in-app camera, works in the installed app). Codes newer than 15 minutes count as a playdate: big fun boost and a friendship heart. Older codes just add the friend. Without internet no server is involved; when both phones are online the playdate goes live (see below).
- **Backup:** Settings → Copy backup code / Restore from code.
- **Hatch certificate:** shows when an egg hatches; open it again from the pet's profile or the Pet Book. Each pet has likes and dislikes (snacks, rooms); disliked rooms make fun drop faster.
- **Secret pets in the store apps:** an egg code for a secret pet (or the owner pass) downloads it from the website and keeps it on the phone (`importChars` in `app.js`).
- **Eggs wait for you:** a ready egg hatches only when you're in its room (`canHatch` in `app.js`).
- **Pet maker:** `maker.html` + `maker.js` at the site root; `play/custom.js` turns a 32×32 drawing into a pet code and back into a full sprite sheet (shared by the maker and the game).
- **Family codes:** a family code has 6 seats (`.s1`–`.s6`); the code server (`server/`, `codeServer` in `play/config.js`) makes each seat work on one device and makes family codes for store purchases (checked with RevenueCat).
- **Touch play:** drag left/right to walk, swipe up to jump, hold for a cuddle, rub for a belly rub, flick the ball to play fetch, and drag food to your pet.
- **Playdate games:** pick 💃 Dance party or 🙈 Hide and seek on the QR code screen (or on the visit bar). Both phones play the same game from the shared start time.
- **Live playdates:** when both phones can reach the server (`server/live.php`), taps show up on both phones: a shared dance score, team hide and seek, 🪢 Tug-of-war (live only), and 👋 Wave / 🎾 Throw the ball buttons. If not, the no-internet version runs.
- **Test speed (owner pass only):** Settings → 60× or 600× to fast-forward time while testing.

Tuning numbers (decay rates, hatch time, growing-up time) are at the top of `app.js`.

## Updating

Change `VERSION` in `play/sw.js` (for example `puffling-play-v9`) whenever you deploy, and list any new files in `ASSETS`. Otherwise installed phones keep showing the cached old version. Then run `npx cap sync` in `/native` before building the phone apps.

## Not possible without a server

- **Push notifications** ("Mochi is hungry!") need a small backend to send them.
- **Live friend visits from far away:** live play needs a QR scan today; a visit from a saved friend still uses their pet as it was when they shared the link.

## Personalities, boredom and visits

- Every pet gets a **personality** when it hatches (Playful, Sleepy, Curious, Shy, Social, Brave, Silly, Foodie). It changes how fast stats drop, what the pet does when bored, and a few bonuses (Brave learns tricks faster, Foodies are never too full for a snack, and so on).
- **Boredom activities:** after about 10 seconds without a tap, an awake, content pet entertains itself. Every species has two of its own (dragons practice fire breath, penguins belly-slide, guinea pigs popcorn…), plus personality and furniture activities. Defined in `ACTS`, `SPECIES_ACTS` and `furnAct()` in `app.js`.
- **Feelings:** under the scene, a chip shows how the pet feels: 🤩 Super happy, 😊 Happy, 🙂 Okay, 🥱 Bored, 🥺 Lonely, 😠 Grumpy, 😫 Super hungry or 😴 Sleepy. Two hidden meters sit beside the needs:
  - **Cheer** drops while needs go unmet and comes back once they're met (snacks, baths, play and walks help fast). Each personality has a "cranky" need that makes it grumpy twice as fast: Foodie when hungry (and a food they dislike makes them really grumpy), Sleepy when tired (and Sleepy pets hate being woken), Playful when bored. Brave and Silly pets rarely get grumpy; too many tickles make a Shy pet grumpy.
  - **Friends** drops slowly over time: fastest for Social pets (visits with friends cheer them most; cuddles help less), slowest for Shy, and slower when another pet lives in the house. Visits, playdates, playing together, walks and cuddles fill it.
  - Grumpy pets get a little storm cloud, lonely ones a thought bubble. Tap the chip to see both meters and what helps. All in `feelStep()`, `feeling()` and `FEELINGS` in `app.js`.
- **Tricks → Show off:** every boredom activity a pet has (species and personality ones) can be picked in the Tricks sheet to show off on request. Grumpy or super hungry pets say no to all tricks until they feel better.
- **Visits** (friends, Meadow pets, housemates, QR playdates) last until you tap Goodbye. While visiting: Hang out (they take turns doing their own thing, then doze off together), Play, or Tricks together.

## Coins and furniture

- Pets earn coins from care (feeding, baths, play, walks, tricks, visits, playdates), up to 80 a day, plus bonuses for hatching and growing up.
- The 🪙 button opens the furniture shop. Furniture is placed per room from the pet's profile (left or right side) and adds activities: beanbag snuggle naps, a nest tree for flyers, a splash pool, a play tunnel, a moon lamp, a treasure hoard for dragons… Sleeping pets curl up on a beanbag, canopy bed, nest or hoard. The catalog is in `config.js`.

## Computer job

- In the Tricks sheet, **💻 Work on the computer**: the pet types away at a little laptop and earns coins. 3 jobs a day, 5 coins each (members always get 15). These coins don't count toward the daily care limit.
- In the app store builds, a grown-up can allow an optional reward video (30 seconds or less, kid-safe network, always skippable) that raises the job to 15 coins. Off by default; members never see them; the web version never shows ads. Settings in `ads` in `play/config.js`; the bridge is `play/ads.js`. Try the flow with a pretend video at `play/?adtest=1`. Rules and setup: `docs/APP-STORES.md`.

## Seasonal eggs

- `play/seasons.json` lists each season's dates, its `firstYear`, and two lists of pets: year 1 and year 2 take turns, then repeat. Pets in `encore` come back every year. The 24-month plan is in `docs/SEASONS.md`.
- Everyone gets **one free seasonal egg per season**. Members (or a Season pass) can hatch them all. Seasonal pets you hatched are yours forever.
- A pet only appears once its art exists: add it to `SPECIES` and `GROUPS` (group `seasonal`) in `tools/make_pets.py`, run it, and add its key to the season in `play/seasons.json`.

## Memberships, packs and codes

- Plans and packs (with prices and perks) are in `play/config.js`: Family membership (shareable with up to 6 family phones), Classroom membership (adds school furniture), Room extension (+2), Big house (+4), Deluxe furniture, Season pass.
- There's no payment provider yet. Everything is unlocked with **signed codes**: `<payload>.<signature>`, signed with the admin's private key and checked in the game with the public key in `config.js`. No server, no accounts, no child data. Codes can be opened as a link (`#redeem=...`), scanned as a QR code, or pasted in Settings → Memberships.
- Grown-up screens sit behind a parental gate (a multiplication question, or the teacher PIN in classroom mode).
- **Classroom mode** (Classroom membership): pets' time stops on weekends (and, if the teacher turns it on, outside school hours), and a teacher PIN guards settings and the shop. The 🍎 button opens **Our class**:
  - **Class jobs** (🌟 pet helper, 🍓 feeder, 🛁 bath helper, 🎾 play buddy, 🌳 dog walker) rotate one name each school day through a list of first names kept only on the device.
  - **Star chart:** each job done earns a class star (once per job per day); the teacher can add or take away stars. At the goal (20 by default) the whole class gets a party: confetti, happier pets, +20 coins.
  - **Teacher tools** (PIN): quiet time (5/10/15 min, every pet naps and can't be woken), pause for a school break (pets don't get hungry or grow), class treats, and printing every pet's hatch certificate.
  - **Homework:** in classroom mode, the computer job becomes Homework: the pet studies for up to 30 minutes (at the school desk if there is one; sometimes solving a problem on the chalkboard or opening a book for reading time if those are in the room) until it's asked to do something else. Teacher tools can start homework for every pet at once; the 🏠 house shows them at their desks.
  - **Take-home pets:** Teacher tools → Send a pet home for the weekend shows a QR code. The student scans it in their own Pufflings app (💌 Visit → 📷 Scan code) and the pet gets a guest room until Monday. The student's app then shows a return code; the teacher scans it and the pet comes back with the care it got. If the code gets lost, the teacher can bring the pet back as it left.
  - **Classroom pets:** Ferret, Professor Owlet and Crayonsaur hatch only with the Classroom membership, and the Bookworm is a classroom pet all year.
  - **Class view:** every pet at once with its needs, today's jobs and the star chart, sized for a smartboard (full screen on computers). Tap a pet to go to its room.
- To turn off a code (refund, leak), add its id to `play/revoked.json`. Games check it each time they open online.

## Pet editor

`editor.html` (open it from the admin page; same admin sign-in) is a pixel editor for every pet:

- Paint any frame of any animation for any coat: pencil, eraser, fill, color picker, mirror drawing, onion skin, undo, copy/paste frames, nudge, flip, and copy a whole animation from another one. A live preview plays the animation.
- Coats: rename, set the kind (normal / rare / signature) and the food that reveals it, **New coat from this one** plus **Recolor** (swap any color across every frame), delete.
- Pet details: name, where it shows up (classic / wild / magical / seasonal / 🤫 secret), favorite food, room, two bored activities, an optional hatch name, what the Play button says, and its life cycle (normal, or reborn like the Phoenix).
- **Invent a food** (emoji, name, coat clue) and **design a room** (indoor with wallpaper and a window, outdoor with ground and a sky that follows the time of day, or a night sky; colors; up to any of the game's props), with a live preview.
- **▶︎ Try it in its room** runs the real game in a preview showing your unsaved drawing, and can play any activity on demand. The preview never touches anyone's saved game.
- **New pet**: start blank (with an egg borrowed from another pet) or copy an existing pet. New pets start Secret. Frames left empty fall back to the pet's idle frames in the game, so you can draw just the idle and grow from there.
- **Save to the game** commits straight to GitHub with a fine-grained token (only this repo, Contents read/write, stored only in that browser), updates the sprite list and offline cache, and the game updates about a minute later. **Download changes** saves the files instead.
- Re-running the generator: `python3 tools/make_pets.py` then `python3 tools/sync_pets.py <its output folder>`. The sync keeps every coat and pet changed in the editor.

## Growing up

Eggs hatch in 45 seconds, babies grow into teens after **7 days**, teens into grown-ups after **5 days**. Grown-ups who were well cared for become Adults; neglected ones grow up Scruffy. The **Phoenix** lives 10 days as a grown-up, turns scruffy for 2 days, then bursts into flame and is reborn as a baby (any pet made in the editor can choose this life cycle).

## Owner pass and secret pets

The admin page can make a **🔑 Owner pass** code. Redeemed on a device, it adds an "Owner eggs" section to the egg picker with every seasonal pet (any season, any year) and every 🤫 secret pet, anytime. Secret pets never show up for anyone else, not even in the Pet Book or mystery eggs. Revoke the code like any other if it leaks. Secret pets are also **removed from the App Store and Google Play builds** automatically (`native/scripts/strip-secret.js`, run after every `npx cap copy`/`sync`), so their art never ships inside the apps; the website keeps them.

## Admin page

`admin.html` is the admin page (not linked from the game). Admins are listed in `play/config.js` (`admins`). Signing in needs an admin email **and the admin key**. The key is what actually protects it: it signs every code. Keep it in a password manager; never commit it. From the admin page you can create codes for memberships, packs, coins, eggs and furniture (shown as a link, QR code and email draft), keep a ledger (backup/restore, CSV export), revoke codes, and see the next 24 months of seasonal eggs.

**Next step for real payments:** a small Laravel + Filament app (Stripe checkout on the web, App Store / Google Play purchases in the native apps) that creates these same signed codes automatically and emails them, with Filament as the admin panel. The game wouldn't need to change.
