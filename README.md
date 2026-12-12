# Puffling

Tiny pixel pets you raise on your phone. Seasonal pets: Snow Fox and Snowy Owl (winter, year 1). Classic pets: Dog, Cat, Bunny, Guinea Pig. Wild friends: Panda, Penguin, Hummingbird. Magical pets: Puffling, Dragon, Fairy, and three originals: Cloudlet, Lanternmoth and Pebblepup. Plain HTML/CSS/JS with no build step and no server. Each player's save lives on their own device.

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
- **House:** each pet gets its own room (up to `MAX_ROOMS`, 6). The 🏠 button shows the house, which grows a floor for every two rooms. All pets keep living while you're in another room. Awake housemates can play together. Each pet's room matches its habitat (`HABITATS` in `app.js`: a snowy den for penguins, a cave for dragons, a hutch for guinea pigs…), and any habitat can be picked in the pet's profile. `FREE_ROOMS` in `app.js` is where a paid room extension would plug in.
- **Pet profile:** tap the pet's name at the top for rename, room style, Grandma's House, gift eggs and the Meadow.
- **Grandma's House:** send a pet away for 1, 3 or 7 game days. Time stands still there (no hunger, no growing), and the pet comes home with its stats topped up. Pick up early any time.
- **The Meadow:** a grown-up pet can retire there to free its room. Meadow pets can still be visited and brought home when a room is free.
- **Gift eggs:** an adult can make one gift egg every 7 game days, shared as a QR code or link (`#egg=...`). The egg hatches the giver's species in a new room. If the giver had a rare or signature coat and the new pet is raised well, it inherits that coat (a coat food fed while growing still takes priority). Each gift code opens once per device.
- **Choosing eggs:** players always choose the species for a new room, or pick a 🎲 Mystery egg.
- **Categories:** species are grouped in `pets/pets.json` (`categories` + each species' `group`), currently Classic pets, Wild friends and Magical pets. Add a category or a species in `tools/make_pets.py` and the egg picker, Pet Book and game pick it up with no other code changes.
- **Friends:** a friend link carries just the pet's name, species, coat, stage and a random pet id in the URL (`#friend=...`). Opening it adds that pet to your friend list.
- **QR playdates:** Visit → Show my code puts the same info in a QR code plus the time it was shown. A friend scans it with Visit → Scan code (in-app camera, works in the installed app). Codes newer than 15 minutes count as a playdate: big fun boost and a friendship heart. Older codes just add the friend. No server is involved.
- **Backup:** Settings → Copy backup code / Restore from code.
- **Test speed:** Settings → 60× or 600× to fast-forward time while testing.

Tuning numbers (decay rates, hatch time, growing-up time) are at the top of `app.js`.

## Updating

Change `VERSION` in `sw.js` (for example `puffling-v2`) whenever you deploy. Otherwise installed phones keep showing the cached old version.

## Not possible without a server

- **Push notifications** ("Mochi is hungry!") need a small backend to send them.
- **Live friend visits:** right now a visit uses your friend's pet as it was when they shared the link.

## Personalities, boredom and visits

- Every pet gets a **personality** when it hatches (Playful, Sleepy, Curious, Shy, Cuddly, Brave, Silly, Foodie). It changes how fast stats drop, what the pet does when bored, and a few bonuses (Brave learns tricks faster, Cuddly loves petting, and so on).
- **Boredom activities:** after about 10 seconds without a tap, an awake, content pet entertains itself. Every species has two of its own (dragons practice fire breath, penguins belly-slide, guinea pigs popcorn…), plus personality and furniture activities. Defined in `ACTS`, `SPECIES_ACTS` and `furnAct()` in `app.js`.
- **Visits** (friends, Meadow pets, housemates, QR playdates) last until you tap Goodbye. While visiting: Hang out (they take turns doing their own thing, then doze off together), Play, or Tricks together.

## Coins and furniture

- Pets earn coins from care (feeding, baths, play, walks, tricks, visits, playdates), up to 80 a day, plus bonuses for hatching and growing up.
- The 🪙 button opens the furniture shop. Furniture is placed per room from the pet's profile (left or right side) and adds activities: beanbag snuggle naps, a nest tree for flyers, a splash pool, a play tunnel, a moon lamp, a treasure hoard for dragons… Sleeping pets curl up on a beanbag, canopy bed, nest or hoard. The catalog is in `config.js`.

## Seasonal eggs

- `seasons.json` lists each season's dates and two lists of pets: year 1 and year 2 take turns, then repeat (`cycleStart` is year 1). Pets in `encore` come back every year.
- Everyone gets **one free seasonal egg per season**. Members (or a Season pass) can hatch them all. Seasonal pets you hatched are yours forever.
- A pet only appears once its art exists: add it to `SPECIES` and `GROUPS` (group `seasonal`) in `tools/make_pets.py`, run it, and add its key to the season in `seasons.json`.

## Memberships, packs and codes

- Plans and packs (with prices and perks) are in `config.js`: Family membership, Classroom membership, Room extension, Deluxe furniture, Season pass.
- There's no payment provider yet. Everything is unlocked with **signed codes**: `<payload>.<signature>`, signed with the admin's private key and checked in the game with the public key in `config.js`. No server, no accounts, no child data. Codes can be opened as a link (`#redeem=...`), scanned as a QR code, or pasted in Settings → Memberships.
- Grown-up screens sit behind a parental gate (a multiplication question, or the teacher PIN in classroom mode).
- **Classroom mode** (Classroom membership): pets' time stops on weekends, a teacher PIN guards settings and the shop, a pet helper of the day rotates through a list of first names (kept only on the device), and the teacher can give the class treats.
- To turn off a code (refund, leak), add its id to `revoked.json`. Games check it each time they open online.

## Admin page

`admin.html` is the admin page (not linked from the game). Admins are listed in `config.js` (`admins`). Signing in needs an admin email **and the admin key**. The key is what actually protects it: it signs every code. Keep it in a password manager; never commit it. From the admin page you can create codes for memberships, packs, coins, eggs and furniture (shown as a link, QR code and email draft), keep a ledger (backup/restore, CSV export), revoke codes, and see the seasonal schedule.

**Next step for real payments:** a small Laravel + Filament app (Stripe checkout on the web, App Store / Google Play purchases in the native apps) that creates these same signed codes automatically and emails them, with Filament as the admin panel. The game wouldn't need to change.
