# Family code server

A family membership comes with **6 family codes**, one per family member's phone or tablet. This small server does two jobs:

1. **One device per code, and the parent's Family devices screen** (`claim.php`). Codes are checked inside the game without the internet, so on its own the game can't tell whether a code was already used on someone else's phone. The server can. It also tells the parent's device which devices use which code (kind of device, a name the parent gives it, joined and last seen) and lets the parent remove one. The parent's device is the store buyer's, or the first device to use an admin-made family code.
2. **Codes for memberships bought in the App Store or Google Play** (`family.php`). A store purchase doesn't come with a code. The server checks the purchase with RevenueCat and makes the family's 6 codes, ending when the subscription does. Every family phone renews its copy automatically while the subscription keeps renewing. This covers iPhone families who don't use Apple Family Sharing, and Android, where Google Play can't share in-app purchases at all.

3. **Live playdates** (`live.php`). When both phones are online, a playdate opens a short-lived room so taps and waves show up on both phones (tug-of-war, a shared dance score, team hide and seek, waves, throwing the ball). The phones ask for new moves about 3 times a second. Rooms hold only game moves, the device's random id and the time; anything older than 15 minutes is deleted. If the server can't be reached, the playdate falls back to the no-internet version (and tug-of-war, which needs the room, swaps to the dance party).

**What it stores:** the family code's id, the seat number (1 to 6), a random id the app makes up for each device, the kind of device and the parent's name for it, when it joined and was last seen, and (for store memberships) the RevenueCat app user id, which is an anonymous id, not a name or email. Nothing about the child.

## Put it on Laravel Forge

The whole site (website, game, pet maker and this code server) runs from one Forge site. `server/build-public.sh` copies everything Forge serves into `public/`.

1. **New site:** project type **Generic PHP** (not Laravel), repository `dwoodard/puffling`, branch **`production`**, web directory `/public`, PHP 8.x. Turn off "Install Composer dependencies". No database. Zero-downtime deployments are fine.
2. **Deploy script** (Settings → Deployments), with zero-downtime deployments:
   ```bash
   $CREATE_RELEASE()

   cd $FORGE_RELEASE_DIRECTORY
   bash server/build-public.sh

   $ACTIVATE_RELEASE()
   ```
   Without zero-downtime: `cd $FORGE_SITE_PATH`, `git pull origin $FORGE_SITE_BRANCH`, `bash server/build-public.sh`.
3. **Push to deploy: on.** Nobody pushes to `production` by hand. Push to `main`; GitHub checks it (`.github/workflows/website.yml`) and, only if the checks pass, moves `production` to that commit, which makes Forge deploy.
4. **Environment** (Forge → site → Environment). `lib.php` reads this `.env` file:
   ```
   PUFFLING_PRIVATE_JWK=/home/forge/puffling-private.jwk.json
   REVENUECAT_SECRET_KEY=sk_...
   ```
   Upload the private key file (the same key the admin page uses) to that path, **outside** the site folder. `REVENUECAT_SECRET_KEY` is a secret key from RevenueCat → Project settings → API keys (starts with `sk_`); never put it in the game. Optional: `PUFFLING_CLAIM_DB` (where the SQLite file goes; the default is the site folder, outside `public` and outside the release folders, so it survives deploys) and `PUFFLING_FAMILY_ENTITLEMENT` (if the RevenueCat entitlement isn't `family`).
5. **HTTPS:** `*.on-forge.com` addresses come with it. For a custom domain, add it under Domains and issue a Let's Encrypt certificate.
6. When it works, set `codeServer` in `play/config.js` to the site address (e.g. `'https://pufflings.on-forge.com/'`), commit, and rebuild the apps.

If `codeServer` is empty, the app shows nothing about family sharing. (Admin-made family codes still unlock the membership, without the one-device limit.)

## Check it

```bash
curl -s -X POST https://pufflings.on-forge.com/claim.php -H 'Content-Type: application/json' \
  -d '{"code":"<a family code>","status":true}'
# {"ok":true,"seats":6,"used":[1]}

curl -s -X POST https://pufflings.on-forge.com/live.php -H 'Content-Type: application/json' \
  -d '{"room":"testroom2345","from":"check-device","since":0,"events":[]}'
# {"ok":true,"now":...,"seq":...,"events":[]}
```

If you ever make a new key pair, update `PUBLIC_JWK` in `lib.php`, `publicKey` in `play/config.js`, and the private key file here.
