/* Shared by the game (index.html) and the admin page (admin.html).
   Prices are shown to grown-ups only (behind the parental gate). Change them here. */
window.PUFFLING_CONFIG = {
  admins: ['shalyce@gmail.com'],
  // Where the game lives on the web. Friend, gift-egg and redeem links made inside the app store builds point here.
  publicUrl: 'https://pufflings.on-forge.com/play/',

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
      individual: { plan: 'individual' },
      family: { plan: 'family' },
      classroom: { plan: 'classroom' },
      rooms2: { pack: 'rooms2' },
      rooms4: { pack: 'rooms4' },
      deluxe: { pack: 'deluxe' },
    },
    // store product id → which card it's sold on (season passes are consumable: they unlock the season on now)
    products: {
      'puffling.individual.monthly': { item: 'individual', label: 'Monthly' },
      'puffling.individual.yearly': { item: 'individual', label: 'Yearly' },
      'puffling.family.monthly': { item: 'family', label: 'Monthly' },
      'puffling.family.yearly': { item: 'family', label: 'Yearly' },
      'puffling.classroom.yearly': { item: 'classroom', label: 'Yearly' },
      'puffling.rooms2': { item: 'rooms2', label: 'Buy' },
      'puffling.rooms4': { item: 'rooms4', label: 'Buy' },
      'puffling.deluxe': { item: 'deluxe', label: 'Buy' },
      'puffling.seasonpass': { item: 'season', label: 'Buy', consumable: true },
    },
  },
  privacyUrl: 'https://pufflings.on-forge.com/privacy.html',
  termsUrl: 'https://pufflings.on-forge.com/terms.html',
  codeServer: 'https://pufflings.on-forge.com/',                                    // the family code server (server/, e.g. 'https://codes.zibblezabble.com/'); empty = family codes aren't limited to one phone each and store buyers ask you for codes
  supportEmail: '',                                   // shown to Android families who want a family code; fill in once you have one
  // Public half of the admin signing key. Codes signed with the private half unlock plans, packs and gifts.
  publicKey: {"kty": "EC", "crv": "P-256", "x": "JuKAlV95Di2xHlUc-QRaXMQ8QBO9vQd-5TzNbA3JUXg", "y": "8TSk65sdE_B3ysycgFKU18CdxPRoL5fwJAfzAF8Yw44"},

  // Shown in this order on the website and in the game. Individual and classroom memberships are for one device.
  plans: {
    individual: {
      n: 'Individual membership', e: '⭐', price: '$0.99 a month or $10 a year',
      perks: ['Every seasonal egg, every season', 'For one phone or tablet', '2 extra rooms (6 in all; room packs go up to 8)', 'Members-only furniture: canopy bed and castle playhouse', '200 bonus coins when it starts', 'Computer jobs always pay full coins, no videos'],
    },
    family: {
      n: 'Family membership', e: '🏡', price: '$4.99 a month or $50 a year', badge: '6 devices',
      perks: ['Works on 6 individual devices, iPhone or Android: one code for each', 'Every seasonal egg, every season', '2 extra rooms (6 in all; room packs go up to 8)', 'Members-only furniture: canopy bed and castle playhouse', '200 bonus coins when it starts', 'Computer jobs always pay full coins, no videos'],
    },
    classroom: {
      n: 'Classroom membership', e: '🍎', price: '$19.99 a year per classroom',
      perks: ['One classroom account with up to 8 rooms for pets', 'Every seasonal egg, every season', 'School furniture: desk, chalkboard, playground slide and class library', 'Classroom mode: pets sleep on weekends (or outside school hours), teacher PIN', 'Class jobs that rotate each day, and a class star chart with parties', 'Quiet time, a school-break pause and a big-screen class view', 'Print every pet\'s certificate; give the class treats', 'No student accounts and no student data'],
    },
  },
  packs: {
    rooms2:  { n: 'Room extension', e: '🚪', price: '$1.99', desc: '2 extra rooms, forever (everyone starts with 4; up to 8 in all)' },
    rooms4:  { n: 'Big house', e: '🏘️', price: '$2.99', desc: '4 extra rooms, forever (up to 8 in all)' },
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
    // school furniture: Classroom membership only
    desk:       { n: 'School desk', e: '✏️', price: 0, slot: 'L', edu: true, desc: 'Homework time! (Classroom membership)' },
    bookshelf:  { n: 'Class library', e: '📚', price: 0, slot: 'L', edu: true, desc: 'Picture books for story time (Classroom membership)' },
    chalkboard: { n: 'Chalkboard', e: '🖍️', price: 0, slot: 'R', edu: true, desc: 'Pets doodle and practice their ABCs (Classroom membership)' },
    slide:      { n: 'Playground slide', e: '🎢', price: 0, slot: 'R', edu: true, desc: 'Recess! Up the ladder and wheee (Classroom membership)' },
  },
};
