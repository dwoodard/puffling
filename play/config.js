/* Shared by the game (index.html) and the admin page (admin.html).
   Prices are shown to grown-ups only (behind the parental gate). Change them here. */
window.PUFFLING_CONFIG = {
  admins: ['shalyce@gmail.com'],
  // Where the game lives on the web. Friend, gift-egg and redeem links made inside the app store builds point here.
  publicUrl: 'https://dwoodard.github.io/puffling/play/',

  // The computer job. Kids earn `noAdReward` coins per job (members always get `reward`). If a grown-up allows reward
  // videos AND an ad provider is installed (only possible in the app store builds, see ads.js), a short kid-safe video
  // after the job pays `reward` instead. provider: null (off), 'test' (fake video for testing), or 'native'.
  ads: { provider: null, perDay: 3, reward: 15, noAdReward: 5, maxSeconds: 30 },

  // In-app purchases in the App Store / Google Play apps, through RevenueCat. Until the keys are filled in, the
  // apps show "coming soon" and gift codes still work. See docs/APP-STORES.md → "In-app purchases".
  store: {
    revenuecat: { ios: '', android: '' },          // RevenueCat → Project settings → API keys (the public SDK keys)
    // RevenueCat entitlement identifier → what it unlocks
    entitlements: {
      family: { plan: 'family' },
      classroom: { plan: 'classroom' },
      rooms2: { pack: 'rooms2' },
      deluxe: { pack: 'deluxe' },
    },
    // store product id → which card it's sold on (season passes are consumable: they unlock the season on now)
    products: {
      'puffling.family.monthly': { item: 'family', label: 'Monthly' },
      'puffling.family.yearly': { item: 'family', label: 'Yearly' },
      'puffling.classroom.yearly': { item: 'classroom', label: 'Yearly' },
      'puffling.rooms2': { item: 'rooms2', label: 'Buy' },
      'puffling.deluxe': { item: 'deluxe', label: 'Buy' },
      'puffling.seasonpass': { item: 'season', label: 'Buy', consumable: true },
    },
  },
  privacyUrl: 'https://dwoodard.github.io/puffling/privacy.html',
  // Public half of the admin signing key. Codes signed with the private half unlock plans, packs and gifts.
  publicKey: {"kty": "EC", "crv": "P-256", "x": "JuKAlV95Di2xHlUc-QRaXMQ8QBO9vQd-5TzNbA3JUXg", "y": "8TSk65sdE_B3ysycgFKU18CdxPRoL5fwJAfzAF8Yw44"},

  plans: {
    family: {
      n: 'Family membership', e: '🏡', price: '$2.99 a month or $24.99 a year',
      perks: ['Every seasonal egg, every season', '2 extra rooms (up to 8 pets)', 'Members-only furniture: canopy bed and castle playhouse', '200 bonus coins when it starts', 'Computer jobs always pay full coins, no videos'],
    },
    classroom: {
      n: 'Classroom membership', e: '🍎', price: '$39 a year per classroom',
      perks: ['Everything in the family membership', 'Classroom mode: pets sleep on weekends, a teacher PIN, helper of the day', 'Give the class treats for reading and good work', 'No accounts and no student data'],
    },
  },
  packs: {
    rooms2:  { n: 'Room extension', e: '🚪', price: '$1.99', desc: '2 extra rooms, forever (up to 8 pets)' },
    deluxe:  { n: 'Deluxe furniture', e: '👑', price: '$2.99', desc: 'The canopy bed and castle playhouse, forever' },
    season:  { n: 'Season pass', e: '🎟️', price: '$1.99', desc: 'Every seasonal egg in the current season' },
  },

  // Furniture is bought with coins earned by caring for pets. slot: L (left floor), R (right floor).
  furniture: {
    beanbag:  { n: 'Beanbag', e: '🛋️', price: 30, slot: 'L', desc: 'A squishy spot for snuggly naps' },
    tree:     { n: 'Nest tree', e: '🌳', price: 60, slot: 'R', desc: 'Birds and flyers nest in it; everyone naps under it' },
    post:     { n: 'Scratching post', e: '🪵', price: 40, slot: 'R', desc: 'Cats love it. Others give it a sniff' },
    toybox:   { n: 'Toy chest', e: '🧸', price: 40, slot: 'L', desc: 'Full of toys for bored pets' },
    pool:     { n: 'Splash pool', e: '🏊', price: 50, slot: 'R', desc: 'Penguins, dogs and fearless pets splash in it' },
    tunnel:   { n: 'Play tunnel', e: '🕳️', price: 40, slot: 'L', desc: 'Guinea pigs, bunnies and pebblepups zoom through it' },
    lamp:     { n: 'Moon lamp', e: '🌙', price: 35, slot: 'R', desc: 'Lanternmoths dance around it' },
    hoard:    { n: 'Treasure hoard', e: '💰', price: 70, slot: 'R', desc: 'Dragons sleep on it. Others count the coins' },
    flowers:  { n: 'Flower pot', e: '🌻', price: 25, slot: 'L', desc: 'Hummingbirds sip from it; bunnies nibble it' },
    canopy:   { n: 'Canopy bed', e: '👑', price: 0, slot: 'L', member: true, desc: 'A royal place to sleep (members and Deluxe pack)' },
    castle:   { n: 'Castle playhouse', e: '🏰', price: 0, slot: 'R', member: true, desc: 'Pets play knights and dragons (members and Deluxe pack)' },
  },
};
