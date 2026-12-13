# Getting Pufflings into the App Store and Google Play

The game in `/play` is wrapped as a native app with **Capacitor 8** (in `/native`). The same code runs on the web, on iPhone and on Android. Capacitor 8 is used on purpose: it still supports **iOS 15** (iPhone 7 and up) and **Android 7** (API 24). Capacitor 9 needs iOS 16, which would leave the iPhone 7 out.

## What's already set up

| | |
|---|---|
| App ID | `com.zibblezabble.puffling` (change it in `native/capacitor.config.json` before your first upload; it can't change after) |
| iOS | Xcode project in `native/ios`, iOS 15.0 minimum, iPhone portrait only, camera message for QR scanning |
| Android | Android Studio project in `native/android`, minSdk 24, portrait, camera permission (optional hardware) |
| Icons and splash | Generated from `native/assets` with `npx capacitor-assets generate --ios --android` |
| Saves | Kept in web storage and mirrored into native storage (`@capacitor/preferences`), so a cleared WebView doesn't lose pets |
| Links | Friend, gift-egg and code links made in the app point at `publicUrl` in `play/config.js` |
| Admin page | Not included in the apps (only `/play` is copied in) |
| Test Android build | Every push to `play/` or `native/` builds an APK on GitHub: **Actions → Android test build → latest run → Artifacts** |

## Day-to-day

```bash
cd native
npm install          # first time only
npx cap sync         # copy the latest /play into both apps
npx cap open ios     # Xcode (Mac only)
npx cap open android # Android Studio
```

Change the game in `/play` as usual. Run `npx cap sync` before each app build.

## Accounts and fees

* **Apple Developer Program:** $99 a year. Enroll as an organization (Zibble Zabble LLC) so the store shows the company name. Organizations need a D-U-N-S number (free, can take a couple of weeks).
* **Google Play Console:** $25 once. A **personal** account created after Nov 13, 2023 must run a closed test with **12 testers for 14 days in a row** before it can publish. An **organization** account (also needs D-U-N-S) skips that.
* Apple's Small Business Program cuts Apple's commission to 15% for small developers. Free apps with no sales pay no store fee.

## Checklist before submitting

**Both stores**
- [ ] Privacy policy URL: `https://pufflings.on-forge.com/privacy.html` (publisher: Zibble Zabble LLC; add a contact email before submitting)
- [ ] Terms of use URL: `https://pufflings.on-forge.com/terms.html`. In App Store Connect, put it in the description ("Terms of use: …") or as a custom EULA link; the app also links Apple's standard EULA on iPhone.
- [ ] Support URL: the website
- [ ] Screenshots: 6.9" and 6.5" iPhone, plus Android phone. Take them from the simulator or a phone
- [ ] Age rating questionnaire: no violence, no user-generated content shared online, no ads (until reward videos are added), camera used for QR only

**Apple (App Store Connect)**
- [ ] Choose the **Kids** category (ages 6–8 or 9–11) only if you're sure about the ad and purchase rules below; otherwise list under Games → Family and still follow them
- [ ] App Privacy: "Data Not Collected" (true today)
- [ ] Parental gate before any purchase, link out, or permission prompt (the math question already guards prices, codes and links)

**Google Play**
- [ ] Target audience: under 13, which puts Pufflings under the **Families policy**
- [ ] Data safety form: no data collected or shared
- [ ] Optionally opt in to be rated for Teacher Approved (inclusion isn't guaranteed)

## In-app purchases

Built in with **RevenueCat** (`@revenuecat/purchases-capacitor`, iOS 15+). Until the keys are filled in, the apps say "coming soon" and gift codes keep working.

1. **Create the products** with these exact IDs (or change the IDs in `play/config.js` → `store.products`):

   | Product ID | Type | Price (suggested) |
   |---|---|---|
   | `puffling.individual.monthly` | Auto-renewing subscription (group "Membership"; one device) | $0.99 / month |
   | `puffling.individual.yearly` | Auto-renewing subscription (same group) | $10 / year |
   | `puffling.family.monthly` | Auto-renewing subscription (same group; up to 6 devices) | $4.99 / month |
   | `puffling.family.yearly` | Auto-renewing subscription (same group) | $50 / year |
   | `puffling.rooms2` | Non-consumable (+2 rooms) | $1.99 |
   | `puffling.rooms4` | Non-consumable (Big house, +4 rooms; the house tops out at 8) | $2.99 |
   | `puffling.deluxe` | Non-consumable | $2.99 |
   | `puffling.seasonpass` | Consumable (unlocks the season that's on now) | $1.99 |
   | `puffling.classroom.yearly` | Optional subscription, if Apple asks for classrooms to be buyable in the app (one classroom account, up to 8 pet rooms) | $19.99 / year |

   In App Store Connect: your app → Monetization → Subscriptions / In-App Purchases. In Play Console: Monetize → Products.

   **Family Sharing (Apple):** turn on *Family Sharing* for both family subscriptions (and the room/deluxe packs if you like). Everyone in the buyer's Apple family, up to 6 people, then gets the membership by tapping ↩️ Restore purchases. Every family membership also comes with 6 family codes: in the app, the parent opens **⚙️ Settings → Family devices** and the code server (`server/README.md`) sets up the family after checking the purchase with RevenueCat. That covers Android (Google Play can't share in-app purchases with family) and iPhones outside the Apple family.
2. **RevenueCat** (free to start at revenuecat.com): create a project, add the iOS app and the Android app, and connect them to the stores with the keys RevenueCat asks for.
3. In RevenueCat, create **entitlements** `individual`, `family`, `classroom`, `rooms2`, `rooms4`, `deluxe` and attach the matching products. Create one **offering** (make it Current) holding a package for every product.
4. Copy the two **public SDK keys** (Project settings → API keys) into `play/config.js` → `store.revenuecat.ios` / `.android`, then `npx cap sync`.
5. Test with sandbox accounts: TestFlight on iPhone, a license tester on the Play closed-testing track.

What the game does: the 👪 grown-ups screen (behind the math question) shows the real store prices, buys through Apple or Google, and unlocks from RevenueCat's entitlements, so purchases follow the parent's account and **Restore purchases** works on a new phone. When a subscription ends, the membership ends on its own. Codes and store purchases are tracked separately, so neither cancels the other. The subscription text Apple requires (auto-renewal, how to cancel, Privacy and Terms links) is on the same screen.

Kids-category reminders: purchases stay behind the parental gate (they are), and don't link to a web checkout from inside the app.

## Reward videos for the computer job

The computer job is fully built and works today without ads: 5 coins a job, 15 for members, 3 jobs a day. Reward videos are an optional upgrade for the app store builds:

* They are **off** until a grown-up allows them behind the parental gate, and they can be turned off in Settings.
* They're always skippable and still pay 5 coins if skipped. Members never see them.
* The web version never shows real ads.

**Rules to know before turning them on**

* **Apple Kids category:** apps "should not include third-party advertising". Apple allows contextual ads only in limited cases, from a network with publicly documented practices that include **human review of every ad**. AdMob has been rejected for this; plan on a kids-specialist network and send Apple its policy link when you submit.
* **Google Families:** apps for kids may only use ad SDK versions on Google's **Families Self-Certified Ads SDK** list. That list includes Kidoz, SuperAwesome and Unity Ads. AppLovin left the program.
* **COPPA:** no behavioral ads, no persistent IDs for ad targeting, and the network must be COPPA-compliant.
* **Heads-up:** some kid platforms ban rewarded video for under-13s entirely. Roblox and SuperAwesome don't allow it, to avoid rewarding screen time. Keep the daily cap low and the coin bonus small. A good fallback is to make videos a members-free perk and lean on the memberships.

**How to plug a network in**

1. Pick a network from Google's self-certified list that also documents human review for Apple (Kidoz is the most common choice for kids' games).
2. Write a small Capacitor plugin named `KidsRewardedAds` with one method, `show({ maxSeconds })`, that loads and shows a rewarded video using the network's iOS and Android SDKs and resolves `{ completed: true|false }`. Ask the network's dashboard for videos of 30 seconds or less.
3. In `play/config.js`, set `ads.provider` to `'native'`.
4. Update the privacy policy with the network's name and privacy link, and update the App Privacy and Data safety forms to match.

Try the whole flow anytime on the web with a pretend video: open `play/?adtest=1`.

## Reminders, widget and wandering pet

These only exist in the store apps (a web page can't do them):

| | iPhone / iPad | Android |
|---|---|---|
| 🔔 Pet reminders (local notifications timed to when a pet gets hungry or bored, never 8 pm to 8:30 am) | ✅ | ✅ |
| 📱 Home Screen widget (pet, name, mood; tap to open) | ✅ (target `PufflingWidget`, see its README) | ✅ |
| 🚶 Wandering pet (strolls across the screen every 30 min to 2 hours, 8 am to 8 pm) | ❌ iOS doesn't allow apps to draw over other apps | ✅ needs "Display over other apps" |

All three are switched on in ⚙️ Settings → On this phone, behind the grown-up check. They're built from the `puffling-native` plugin in `native/plugins/` plus `@capacitor/local-notifications`.

**Google Play note:** "Display over other apps" is a special permission. Expect Play's review to ask why a kids' app uses it. The honest answer: it's off by default, a parent must enable it in system settings, it only shows the pet walking by for a few seconds in daytime, and tapping opens the app. If Play pushes back, ship without the wandering pet first (remove `SYSTEM_ALERT_WINDOW` from the plugin's manifest) and add it later.

## Building the store versions

**iOS (needs a Mac with Xcode 26+):** `npx cap sync ios && npx cap open ios`. In Xcode, set your Team under Signing & Capabilities for both the App and PufflingWidget targets, choose "Any iOS Device", then Product → Archive → Distribute App → App Store Connect. Use TestFlight to try it on your daughter's iPhone 7 first.

**Android:** `npx cap sync android && npx cap open android`. In Android Studio choose Build → Generate Signed Bundle (AAB), create an upload key, and **back it up somewhere safe**. Upload the AAB to a closed testing track in Play Console.
