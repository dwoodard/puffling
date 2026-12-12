# Family code server (optional)

A family membership comes with **6 codes**, one per family member. Codes are checked inside the game without the internet, so on their own the game can't tell if a code was already used on someone else's phone. This tiny server can: each code works on **one phone only**.

**What it stores:** the family code's id, the seat number (1 to 6), a random id the app makes up for each phone, and the time. No names, no emails, nothing about the child.

## Put it on Laravel Forge

1. In Forge, create a site (for example `codes.zibblezabble.com`) with PHP 8 and no framework.
2. Upload `claim.php` into the site's `public` folder (SFTP, or a tiny Git repo with just this file).
3. Make sure the web user can write `claims.sqlite` next to it, or set the environment variable `PUFFLING_CLAIM_DB` to a writable path outside `public`, like `/home/forge/claims/claims.sqlite`.
4. Turn on HTTPS (Forge → SSL → Let's Encrypt).
5. In `play/config.js`, set `claimUrl: 'https://codes.zibblezabble.com/claim.php'`, commit, and rebuild the apps.

If `claimUrl` is empty, family codes still work, but a code could be used on more than one phone.

## Check it

```bash
curl -s -X POST https://codes.zibblezabble.com/claim.php -H 'Content-Type: application/json' \
  -d '{"code":"<a family code>","status":true}'
# {"ok":true,"seats":6,"used":[1]}
```

If `PUBLIC_JWK` in `claim.php` doesn't match `publicKey` in `play/config.js` (only if you ever make a new key pair), update both.
