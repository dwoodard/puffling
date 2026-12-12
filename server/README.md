# Family code server

A family membership comes with **6 family codes**, one per family member's phone or tablet. This small server does two jobs:

1. **One device per code, and the parent's Family devices screen** (`claim.php`). Codes are checked inside the game without the internet, so on its own the game can't tell whether a code was already used on someone else's phone. The server can. It also tells the parent's device which devices use which code (kind of device, a name the parent gives it, joined and last seen) and lets the parent remove one. The parent's device is the store buyer's, or the first device to use an admin-made family code.
2. **Codes for memberships bought in the App Store or Google Play** (`family.php`). A store purchase doesn't come with a code. The server checks the purchase with RevenueCat and makes the family's 6 codes, ending when the subscription does. Every family phone renews its copy automatically while the subscription keeps renewing. This covers iPhone families who don't use Apple Family Sharing, and Android, where Google Play can't share in-app purchases at all.

**What it stores:** the family code's id, the seat number (1 to 6), a random id the app makes up for each device, the kind of device and the parent's name for it, when it joined and was last seen, and (for store memberships) the RevenueCat app user id, which is an anonymous id, not a name or email. Nothing about the child.

## Put it on Laravel Forge

1. In Forge, create a site (for example `codes.zibblezabble.com`) with PHP 8 and no framework. Turn on HTTPS (SSL → Let's Encrypt).
2. Upload `lib.php`, `claim.php` and `family.php` into the site's `public` folder.
3. Environment variables (Forge → site → Environment, or the PHP-FPM pool):
   - `PUFFLING_PRIVATE_JWK`: the private key. Put `private.jwk.json` (the same key the admin page uses) **outside** `public`, for example `/home/forge/puffling/private.jwk.json`, and set this to that path.
   - `REVENUECAT_SECRET_KEY`: a **secret** API key from RevenueCat → Project settings → API keys (starts with `sk_`). Never put it in the game.
   - `PUFFLING_CLAIM_DB` (optional): where the SQLite file goes. The default is one folder above `public`, so it can't be downloaded.
   - `PUFFLING_FAMILY_ENTITLEMENT` (optional): the RevenueCat entitlement id, if it isn't `family`.
4. In `play/config.js`, set `codeServer: 'https://codes.zibblezabble.com/'`, commit, and rebuild the apps.

If `codeServer` is empty, the app shows nothing about family sharing. (Admin-made family codes still unlock the membership, without the one-device limit.)

## Check it

```bash
curl -s -X POST https://codes.zibblezabble.com/claim.php -H 'Content-Type: application/json' \
  -d '{"code":"<a family code>","status":true}'
# {"ok":true,"seats":6,"used":[1]}
```

If you ever make a new key pair, update `PUBLIC_JWK` in `lib.php`, `publicKey` in `play/config.js`, and the private key file here.
