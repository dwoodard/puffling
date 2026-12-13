/* Puffling — tiny pixel pets. No build step, no server: the save lives on the device. */
(() => {
  'use strict';

  // ---------- tuning ----------
  const FW = 32, FH = 32, SW = 96, SH = 64;
  const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const EGG_MS = 45e3;            // game time until the egg hatches
  const STAGE_DAYS = { baby: 7, teen: 5 };   // game days in each growing stage
  const GROWING = ['baby', 'teen'];
  const RARE_SHARE = 0.75;         // a coat food must be fed on 3 of every 4 growing days
  const GOOD_CARE = 50;            // average wellness (0-100) needed to grow into an Adult instead of a Scruffy
  const FREE_ROOMS = 6;            // rooms anyone gets for free; lower this once a room-extension purchase exists
  const GRANDMA_DAYS = [1, 3, 7];  // how long a pet can stay at Grandma's House (time stands still there)
  const GIFT_EVERY = 7 * 24 * 3600e3;   // an adult can give one egg per 7 game days
  const RATES = {                 // stat change per game hour
    awake:  { hunger: -9, energy: -6, hygiene: -5, fun: -7 },
    asleep: { hunger: -4, energy: 16, hygiene: -2, fun: 0 },
  };
  const MAX_OFFLINE = 48 * HOUR;  // never simulate more than this much real time in one go
  const DEFAULT_NAMES = { snowpal: 'Franky' };   // some pets hatch with a name of their own
  const NAMES = ['Mochi', 'Pip', 'Biscuit', 'Nugget', 'Sprout', 'Pudding', 'Tofu', 'Waffles', 'Bean', 'Dumpling', 'Clover', 'Pepper'];
  const TRICKS = { roll: 'Roll over', dead: 'Play dead' };
  const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', teen: 'Teen', adult: 'Adult', scruffy: 'Scruffy' };
  const KEY = 'puffling.save.v1';
  const PLAYDATE_MS = 15 * MIN;    // a playdate code only works this long after it is shown
  const PLAYDATE_LEN = 2 * MIN;    // a QR playdate lasts this long on both phones
  const HANDSHAKE_MS = 12e3;       // time for the friend to scan the reply code before the playdate starts

  // Foods. Feeding the same rare food on most days while growing up (baby + teen) reveals a rare coat.
  // Each species also has one favorite food that unlocks its own signature coat.
  const CFG0 = window.PUFFLING_CONFIG || {};
  const FOODS = {
    apple:      { e: '🍎', n: 'Apple',         hunger: 35, fun: 0 },
    blueberry:  { e: '🫐', n: 'Blueberries',   hunger: 26, fun: 3, hint: 'blue' },
    strawberry: { e: '🍓', n: 'Strawberry',    hunger: 26, fun: 3, hint: 'rosy pink' },
    lemon:      { e: '🍋', n: 'Lemon',         hunger: 20, fun: 5, hint: 'sunny gold', msg: 'Sour! But yummy.' },
    starfruit:  { e: '⭐', n: 'Starfruit',     hunger: 26, fun: 6, hint: 'starry' },
    cookie:     { e: '🍪', n: 'Cookie',        hunger: 24, fun: 6, hint: 'speckled' },
    fish:       { e: '🐟', n: 'Fish',          hunger: 30, fun: 6, hint: 'patchy' },
    flower:     { e: '🌸', n: 'Flower petals', hunger: 20, fun: 6, hint: 'flowery' },
    chili:      { e: '🌶️', n: 'Chili pepper',  hunger: 22, fun: 6, hint: 'fiery', msg: 'Spicy! 🔥' },
    bamboo:     { e: '🎋', n: 'Bamboo',        hunger: 30, fun: 6, hint: 'jade green' },
    honey:      { e: '🍯', n: 'Honey',         hunger: 24, fun: 6, hint: 'rainbow' },
    snowcone:   { e: '🍧', n: 'Snow cone',     hunger: 20, fun: 7, hint: 'shimmery aurora', msg: 'Brain freeze! ❄️' },
    melon:      { e: '🍈', n: 'Moon melon',    hunger: 28, fun: 6, hint: 'glowing' },
    mushroom:   { e: '🍄', n: 'Mushroom',      hunger: 28, fun: 6, hint: 'sparkly crystal' },
    shrimp:     { e: '🦐', n: 'Krill',         hunger: 28, fun: 6, hint: 'frosty' },
    hibiscus:   { e: '🌺', n: 'Hibiscus nectar', hunger: 22, fun: 7, hint: 'jewel-bright' },
    lettuce:    { e: '🥬', n: 'Lettuce',       hunger: 26, fun: 6, hint: 'patchy' },
    carrot:     { e: '🥕', n: 'Carrot',        hunger: 28, fun: 5, hint: 'snowflake' },
    icecream:   { e: '🍦', n: 'Ice cream',     hunger: 20, fun: 8, hint: 'glittery', msg: 'Brain freeze! ❄️' },
    peppermint: { e: '🍬', n: 'Peppermint',    hunger: 16, fun: 8, hint: 'candy cane' },
    mooncake:   { e: '🥮', n: 'Mooncake',      hunger: 28, fun: 6, hint: 'moonlit' },
    rosepetal:  { e: '🌹', n: 'Rose petals',   hunger: 20, fun: 7, hint: 'sweetheart' },
    chocolate:  { e: '🍫', n: 'Chocolate',     hunger: 22, fun: 8, hint: 'valentine red', msg: 'Mmm, chocolate! 💝' },
    clover:     { e: '🍀', n: 'Clover',        hunger: 24, fun: 6, hint: 'four-leaf', msg: 'Lucky!' },
    lollipop:   { e: '🍭', n: 'Lollipop',      hunger: 18, fun: 9, hint: 'golden' },
    dandelion:  { e: '🌼', n: 'Dandelions',    hunger: 24, fun: 6, hint: 'cotton candy' },
    corn:       { e: '🌽', n: 'Corn',          hunger: 30, fun: 5, hint: 'Easter egg' },
    sunflower:  { e: '🌻', n: 'Sunflower',     hunger: 24, fun: 7, hint: 'royal' },
    tulip:      { e: '🌷', n: 'Tulip nectar',  hunger: 20, fun: 7, hint: 'prism' },
    seaweed:    { e: '🌿', n: 'Seaweed',       hunger: 28, fun: 5, hint: 'coral reef' },
    greenapple: { e: '🍏', n: 'Green apple',   hunger: 30, fun: 5, hint: 'library star' },
    sweetpotato:{ e: '🍠', n: 'Sweet potato',  hunger: 32, fun: 5, hint: 'autumn leaf' },
    peach:      { e: '🍑', n: 'Peach',         hunger: 26, fun: 6, hint: 'starry night' },
    pumpkinpie: { e: '🥧', n: 'Pumpkin pie',   hunger: 26, fun: 8, hint: "jack-o'-lantern" },
    grain:      { e: '🌾', n: 'Grain',         hunger: 30, fun: 5, hint: 'harvest rainbow' },
    peanuts:    { e: '🥜', n: 'Peanuts',       hunger: 28, fun: 6, hint: 'acorn gold' },
    icecubes:   { e: '🧊', n: 'Ice cubes',     hunger: 14, fun: 8, hint: 'aurora', msg: 'Crunch! ❄️' },
    cupcake:    { e: '🧁', n: 'Cupcake',       hunger: 22, fun: 9, hint: 'candy cane' },
    truffle:    { e: '🥦', n: 'Broccoli',      hunger: 26, fun: 5, hint: 'mud puddle' },
    birdseed:   { e: '🍚', n: 'Rice',          hunger: 26, fun: 5, hint: 'songbird' },
    bambooshoot:{ e: '🥗', n: 'Salad',         hunger: 26, fun: 6, hint: 'autumn leaf' },
    lilypad:    { e: '🫒', n: 'Olives',        hunger: 24, fun: 6, hint: 'river bloom' },
    starlightoats: { e: '🥣', n: 'Starlight oats', hunger: 30, fun: 7, hint: 'star wing' },
    dewdrop:    { e: '💧', n: 'Dewdrops',      hunger: 14, fun: 8, hint: 'glow cap' },
    hay:        { e: '🥖', n: 'Oat bread',     hunger: 30, fun: 5, hint: 'carousel' },
    clovers:    { e: '🥒', n: 'Cucumber',      hunger: 24, fun: 5, hint: 'gem shell' },
    steak:      { e: '🥩', n: 'Steak',         hunger: 36, fun: 6, hint: 'sun king' },
    peanutbutter: { e: '🍿', n: 'Popcorn',     hunger: 22, fun: 9, hint: 'circus' },
    peaches:    { e: '🍊', n: 'Tangerine',     hunger: 24, fun: 7, hint: 'celestial' },
    plankton:   { e: '🍮', n: 'Moon pudding',  hunger: 22, fun: 8, hint: 'deep sea glow' },
    dumpling:   { e: '🥟', n: 'Dumpling',      hunger: 30, fun: 6, hint: 'golden fluff' },
    mango:      { e: '🥭', n: 'Mango',         hunger: 26, fun: 7, hint: 'tropical' },
    ricecracker:{ e: '🍘', n: 'Rice cracker',  hunger: 22, fun: 6, hint: 'koi prince' },
    grapes:     { e: '🍇', n: 'Grapes',        hunger: 24, fun: 7, hint: 'ember tail' },
    eucalyptus: { e: '🪴', n: 'Eucalyptus',    hunger: 26, fun: 5, hint: 'silver mist' },
    oyster:     { e: '🦪', n: 'Oyster',        hunger: 26, fun: 7, hint: 'river gem' },
    banana:     { e: '🍌', n: 'Banana',        hunger: 30, fun: 5, hint: 'mossy' },
    drumstick:  { e: '🍗', n: 'Drumstick',     hunger: 34, fun: 6, hint: 'golden sun' },
    oden:       { e: '🍢', n: 'Oden skewer',   hunger: 28, fun: 7, hint: 'spirit flame' },
    pear:       { e: '🍐', n: 'Pear',          hunger: 28, fun: 5, hint: 'northern lights' },
    frosttea:   { e: '🍵', n: 'Frosty tea',    hunger: 14, fun: 8, hint: 'diamond dust' },
    waffle:     { e: '🧇', n: 'Waffle',        hunger: 30, fun: 7, hint: 'sweetheart honey' },
    cake:       { e: '🍰', n: 'Cake',          hunger: 24, fun: 9, hint: 'cupid' },
    onigiri:    { e: '🍙', n: 'Rice ball',     hunger: 30, fun: 5, hint: 'lucky gold' },
    sprout:     { e: '🌱', n: 'Sprouts',       hunger: 22, fun: 6, hint: 'four-leaf' },
    bread:      { e: '🍞', n: 'Bread crumbs',  hunger: 28, fun: 5, hint: 'puddle splash' },
    leaves:     { e: '🍃', n: 'Tender leaves', hunger: 24, fun: 6, hint: 'cherry blossom' },
    kiwi:       { e: '🥝', n: 'Kiwi',          hunger: 24, fun: 7, hint: 'rainbow wing' },
    watermelon: { e: '🍉', n: 'Watermelon',    hunger: 26, fun: 8, hint: 'pond gem' },
    sushi:      { e: '🍣', n: 'Sushi',         hunger: 30, fun: 6, hint: 'starlight' },
    shrimptempura: { e: '🍤', n: 'Tempura shrimp', hunger: 28, fun: 7, hint: 'pearl' },
    taco:       { e: '🌮', n: 'Taco',          hunger: 32, fun: 7, hint: 'midnight bandit' },
    pretzel:    { e: '🥨', n: 'Pretzel',       hunger: 28, fun: 6, hint: 'autumn gold' },
    swirlcake:  { e: '🍥', n: 'Swirl cake',    hunger: 22, fun: 8, hint: 'glow-in-the-dark' },
    butter:     { e: '🧈', n: 'Butter',        hunger: 20, fun: 7, hint: 'candy corn' },
    cheese:     { e: '🧀', n: 'Cheese',        hunger: 28, fun: 6, hint: 'harvest moon' },
    potato:     { e: '🥔', n: 'Potato',        hunger: 32, fun: 4, hint: 'maple leaf' },
    gold:       { e: '🪙', n: 'Gold coins',    hunger: 24, fun: 9, hint: 'golden', msg: 'Shiny! ✨' },
    mochi:      { e: '🍡', n: 'Rainbow mochi', hunger: 24, fun: 8, hint: 'iridescent', msg: 'Sparkly and sweet! 🌈' },
    fireberry:  { e: '🍒', n: 'Fire berries',  hunger: 24, fun: 7, hint: 'starfire', msg: 'Hot hot hot! 🔥' },
    minnows:    { e: '🐠', n: 'Minnows',       hunger: 28, fun: 6, hint: 'misty moonlight' },
    chestnut:   { e: '🌰', n: 'Chestnuts',     hunger: 30, fun: 5, hint: 'mossy' },
    worms:      { e: '🪱', n: 'Wiggly worms',  hunger: 28, fun: 6, hint: 'galaxy', msg: 'Slurp!' },
    sandwich:   { e: '🥪', n: 'Lunchbox sandwich', hunger: 34, fun: 5, hint: 'starry stripe' },
    juicebox:   { e: '🧃', n: 'Juice box',     hunger: 20, fun: 8, hint: 'chalk dust', msg: 'Slurrrp! 🧃' },
    pizza:      { e: '🍕', n: 'Pizza Friday',  hunger: 34, fun: 8, hint: 'rainbow box', msg: 'Pizza day! 🍕' },
  };
  const MENU = ['apple', 'blueberry', 'strawberry', 'lemon'];

  // Every species has a habitat room that matches where it would live. Kids can still pick any habitat
  // for any pet in its profile. `wall`, `stripe`, `floor` and `rug` are also used for the mini rooms in the house view.
  const HABITATS = {
    cozy:     { n: 'Cozy',          wall: '#fbe6d6', stripe: '#f6dccb', trim: '#e9c2a8', floor: '#d9b08a', line: '#cfa27c', rug: '#f4b2a8', edge: '#e98f8a', walls: 'stripes', window: true, props: ['heart'] },
    backyard: { n: 'Backyard',      wall: '#cfe9fb', stripe: '#f3e2c4', floor: '#8fd06a', line: '#76bb55', rug: '#7cc25a', walls: 'sky', ground: 'grass', props: ['fence', 'doghouse', 'bone'] },
    sunroom:  { n: 'Sunroom',       wall: '#f3e6f7', stripe: '#ead9f0', trim: '#d9c2e4', floor: '#cfa785', line: '#bd9573', rug: '#d9b8ea', edge: '#c59cdd', walls: 'dots', window: true, props: ['catbed', 'yarn', 'heart'] },
    burrow:   { n: 'Burrow',        wall: '#ead7b8', stripe: '#dcc39c', trim: '#c9a979', floor: '#9ad47a', line: '#82bf62', rug: '#86c467', walls: 'pebbles', ground: 'grass', props: ['hole', 'carrots'] },
    cave:     { n: 'Dragon cave',   wall: '#5d5470', stripe: '#4e4660', trim: '#463e57', floor: '#6f6680', line: '#5e5670', rug: '#8a5a5a', walls: 'bricks', ground: 'stone', props: ['torch', 'treasure'] },
    bamboo:   { n: 'Bamboo grove',  wall: '#e6f3dc', stripe: '#cfe8bd', floor: '#a3d17f', line: '#8cbf68', rug: '#8fc46b', walls: 'plain', ground: 'grass', props: ['bamboo'] },
    forest:   { n: 'Fairy forest',  wall: '#efe1f6', stripe: '#e4d0f0', floor: '#9fcf86', line: '#86bb6d', rug: '#b7e09f', walls: 'sparkles', ground: 'grass', props: ['toadstool', 'flowers'] },
    sky:      { n: 'Sky',           wall: '#bfe3ff', stripe: '#ffffff', floor: '#f7fbff', line: '#dbe8f5', rug: '#e8f2fb', walls: 'sky', ground: 'cloud', props: ['clouds', 'rainbow'] },
    night:    { n: 'Night garden',  wall: '#2f3366', stripe: '#3c4178', floor: '#3f6b4a', line: '#355c3f', rug: '#4c7d58', walls: 'night', ground: 'grass', props: ['moon', 'lanterns'] },
    crystal:  { n: 'Crystal cave',  wall: '#8d8f9e', stripe: '#7f8190', trim: '#6f7180', floor: '#7a7c88', line: '#6a6c78', rug: '#8fb47a', walls: 'bricks', ground: 'stone', props: ['crystals', 'moss'] },
    snow:     { n: 'Snowy den',     wall: '#dff0fb', stripe: '#ffffff', floor: '#f6fbff', line: '#d6e8f5', rug: '#e6f2fb', walls: 'snow', ground: 'snow', props: ['icicles', 'igloo', 'iceblocks'] },
    garden:   { n: 'Flower garden', wall: '#cfeefb', stripe: '#9ccc7a', floor: '#96d073', line: '#7dbb5c', rug: '#86c565', walls: 'sky', ground: 'grass', props: ['vines', 'tallflowers', 'feeder'] },
    beach:    { n: 'Beach',         wall: '#bfe6ff', stripe: '#ffffff', floor: '#f4dfa8', line: '#e2c784', rug: '#f0d898', walls: 'sky', ground: 'sand', props: ['sea', 'umbrella', 'shells'] },
    woods:    { n: 'Deep woods',    wall: '#cfe8f4', stripe: '#ffffff', floor: '#7fb862', line: '#68a04e', rug: '#78b05c', walls: 'sky', ground: 'grass', props: ['pines', 'stump'] },
    hutch:    { n: 'Cozy hutch',    wall: '#e6c294', stripe: '#d4ad7c', trim: '#c49a68', floor: '#efd78f', line: '#d9bd6a', rug: '#e3c875', walls: 'planks', ground: 'hay', props: ['hidey', 'bottle', 'bowl'] },
  };
  const HABITAT_FOR = { puffling: 'cozy', doodle: 'backyard', cat: 'sunroom', bunny: 'burrow', dragon: 'cave', panda: 'bamboo', fairy: 'forest',
    cloudlet: 'sky', lanternmoth: 'night', pebblepup: 'crystal', penguin: 'snow', hummingbird: 'garden', guineapig: 'hutch',
    snowfox: 'snow', snowyowl: 'snow', reindeer: 'snow', snowpal: 'snow', lovebird: 'garden', heartbun: 'burrow',
    ladybug: 'garden', cloversprite: 'forest', lamb: 'backyard', chick: 'hutch', bumblebee: 'garden', butterfly: 'garden',
    seaturtle: 'beach', axolotl: 'beach', nessie: 'beach', sasquatch: 'woods', phoenix: 'sky',
    bookworm: 'sunroom', hedgehog: 'woods', batling: 'night', pumpkit: 'night', turkeychick: 'backyard', redsquirrel: 'woods',
    polarbear: 'snow', gingerpup: 'cozy', unicorn: 'sky',
    minipig: 'backyard', canary: 'sunroom', redpanda: 'bamboo', hippo: 'beach', pegasus: 'sky', mushling: 'forest',
    pony: 'backyard', tortoise: 'garden', lioncub: 'sunroom', elephant: 'backyard', kirin: 'forest', moonjelly: 'night',
    hamster: 'hutch', parrot: 'garden', goldfish: 'beach', fox: 'woods', koala: 'woods', otter: 'beach', sloth: 'woods',
    griffin: 'sky', kitsune: 'night', arctichare: 'snow', frostsprite: 'snow', honeybear: 'woods', lovebug: 'garden', luckycat: 'cozy', cloversnail: 'garden',
    duckling: 'beach', fawn: 'woods', dragonfly: 'garden', frog: 'garden', dolphin: 'beach', crab: 'beach', raccoon: 'woods',
    chipmunk: 'woods', ghostpup: 'night', ferret: 'burrow', owlet: 'woods', crayonsaur: 'sunroom', cornlet: 'backyard', harvestmouse: 'hutch', moosecalf: 'woods' };
  const spInfo = (sp) => (atlas && atlas.species[sp]) || {};
  const habitatFor = (sp) => (HABITATS[spInfo(sp).habitat] && spInfo(sp).habitat) || HABITAT_FOR[sp] || 'cozy';
  const speciesActs = (sp) => (spInfo(sp).acts || SPECIES_ACTS[sp] || []).filter((a) => ACTS[a]);

  // ---------- personalities ----------
  // Each pet gets one when it hatches. It changes how fast stats drop, what the pet does when bored, and a few bonuses.
  const PERSONALITIES = {
    // lone: how fast they get lonely · calm: how fast they get grumpy · cranky: the need that makes them grumpy twice as fast
    playful: { n: 'Playful', e: '🎾', d: 'Always up for a game, and gets bored a bit faster. Gets grumpy when there\'s no fun.', rate: { fun: 1.3 }, acts: ['zoomies', 'ball'], lone: 1.2, cranky: 'fun' },
    sleepy:  { n: 'Sleepy',  e: '😴', d: 'Loves naps and tires out a little faster. Very grumpy when tired or woken up!', rate: { energy: 1.25 }, acts: ['nap', 'nap', 'daydream'], cranky: 'energy', wake: 30 },
    curious: { n: 'Curious', e: '🔍', d: 'Explores every corner of the room, and gets bored when there\'s nothing new.', rate: { fun: 1.1 }, acts: ['wander', 'sniff', 'wander'] },
    shy:     { n: 'Shy',     e: '🙈', d: 'Quiet and sweet. Hardly ever lonely, and visits with friends make them extra happy. Too many tickles make them grumpy.', rate: {}, acts: ['hide', 'daydream'], visit: 8, lone: 0.6 },
    social:  { n: 'Social',  e: '🥳', d: 'Loves company! Gets lonely faster than anyone, and visits with friends make them happiest. Cuddles help, but friends help more.', rate: {}, acts: ['daydream', 'zoomies'], lone: 1.6, social: true },
    brave:   { n: 'Brave',   e: '🦁', d: 'Learns tricks faster than anyone, and doesn\'t get grumpy easily.', rate: {}, acts: ['showoff', 'zoomies'], trick: 0.8, calm: 0.7 },
    silly:   { n: 'Silly',   e: '🤪', d: 'Does goofy things just for fun. Almost never grumpy!', rate: {}, acts: ['silly', 'zoomies', 'silly'], calm: 0.5 },
    foodie:  { n: 'Foodie',  e: '🍓', d: 'Never too full for a snack! Gets hungry faster, gets grumpy fast when hungry (hangry!), and really grumpy about a food they don\'t like.', rate: { hunger: 1.25 }, acts: ['sniff', 'daydream'], food: 5, cranky: 'hunger', neverFull: true },
  };
  const persona = (p) => PERSONALITIES[p && p.personality] || PERSONALITIES.curious;

  // ---------- boredom activities ----------
  // When nobody has touched the game for a little while, an awake pet entertains itself.
  // Each species has its own two activities; personality and furniture add more.
  const hop = (h, n = 2) => (t) => ({ x: 32, y: -Math.abs(Math.sin(t * Math.PI * n)) * h });
  const sway = (amp, speed = 1, lift = 0) => (t) => ({ x: Math.round(32 + amp * Math.sin(t * Math.PI * 2 * speed)), y: -lift, flip: Math.cos(t * Math.PI * 2 * speed) < 0 });
  const ACTS = {
    fluff:      { t: (n) => `${n} is fluffing up!`, anim: 'happy', ms: 3000, fx: 'puffs' },
    bounce:     { t: (n) => `${n} is bouncing around`, anim: 'happy', ms: 3500, path: hop(7, 3) },
    tailchase:  { t: (n) => `${n} is chasing their tail!`, anim: 'trick_roll', ms: 3000, fx: 'dust' },
    dig:        { t: (n) => `${n} is digging for treasure`, anim: 'eat', ms: 3500, fx: 'dirt' },
    sunbeam:    { t: (n) => `${n} is napping in a sunbeam`, anim: 'sleep', ms: 6000, fx: 'sunbeam' },
    pounce:     { t: (n) => `${n} pounces on a dust bunny!`, anim: 'playful', ms: 3000, path: (t) => ({ x: Math.round(32 + 12 * t), y: -Math.abs(Math.sin(t * Math.PI * 2)) * 6 }) },
    binky:      { t: (n) => `${n} does a happy binky!`, anim: 'happy', ms: 3000, path: hop(10, 2) },
    nibble:     { t: (n) => `${n} is nibbling a snack`, anim: 'eat', ms: 3500 },
    firebreath: { t: (n) => `${n} is practicing fire breath 🔥`, anim: 'idle', ms: 3500, fx: 'fire' },
    countgold:  { t: (n) => `${n} is counting treasure`, anim: 'happy', ms: 3500, fx: 'coins' },
    roll:       { t: (n) => `${n} rolls around the room`, anim: 'trick_roll', ms: 3500, path: (t) => ({ x: Math.round(14 + 36 * t), y: 0 }) },
    bamboo:     { t: (n) => `${n} is munching bamboo`, anim: 'eat', ms: 4000, fx: 'bamboo' },
    fairydust:  { t: (n) => `${n} sprinkles fairy dust ✨`, anim: 'happy', ms: 3500, fx: 'sparkles', path: (t) => ({ x: 32, y: -Math.sin(t * Math.PI) * 6 }) },
    twirl:      { t: (n) => `${n} does a twirl`, anim: 'trick_roll', ms: 2600, path: (t) => ({ x: 32, y: -Math.sin(t * Math.PI) * 7 }) },
    rain:       { t: (n) => `${n} makes a little rain shower`, anim: 'idle', ms: 4000, fx: 'rain' },
    drift:      { t: (n) => `${n} drifts around the room`, anim: 'idle', ms: 5000, path: (t) => ({ x: Math.round(32 + 20 * Math.sin(t * Math.PI * 2)), y: -3 - 2 * Math.sin(t * Math.PI * 4) }) },
    glow:       { t: (n) => `${n} glows softly`, anim: 'idle', ms: 4000, fx: 'glow' },
    flutter:    { t: (n) => `${n} flutters about`, anim: 'walk', ms: 4500, path: (t) => ({ x: Math.round(32 + 22 * Math.sin(t * Math.PI * 2)), y: -8 + 3 * Math.sin(t * Math.PI * 6), flip: Math.cos(t * Math.PI * 2) < 0 }) },
    stack:      { t: (n) => `${n} is stacking pebbles`, anim: 'idle', ms: 4500, fx: 'pebbles' },
    bellyslide: { t: (n) => `${n} does a belly slide! 🐧`, anim: 'trick_dead', ms: 3000, frame: 1, path: (t) => ({ x: Math.round(8 + 48 * t), y: 0 }), fx: 'snowspray' },
    waddle:     { t: (n) => `${n} waddles around`, anim: 'walk', ms: 4400, path: sway(18) },
    hover:      { t: (n) => `${n} hovers and darts about`, anim: 'walk', ms: 4000, path: (t) => ({ x: Math.round(32 + 22 * Math.sin(t * Math.PI * 4)), y: -10 + 2 * Math.sin(t * Math.PI * 12), flip: Math.cos(t * Math.PI * 4) < 0 }) },
    sip:        { t: (n) => `${n} sips some nectar`, anim: 'eat', ms: 3500, fx: 'nectar' },
    popcorn:    { t: (n) => `${n} is popcorning! 🍿`, anim: 'happy', ms: 3000, path: hop(6, 5) },
    wheek:      { t: (n) => `${n} says wheek wheek!`, anim: 'happy', ms: 2600, fx: 'notes' },
    snowdive:   { t: (n) => `${n} dives into the snow!`, anim: 'playful', ms: 3000, fx: 'snowspray', path: (t) => ({ x: Math.round(30 + 10 * t), y: -Math.abs(Math.sin(t * Math.PI)) * 9 }) },
    hoot:       { t: (n) => `${n} hoots softly`, anim: 'idle', ms: 3000, fx: 'notes' },
    prance:     { t: (n) => `${n} prances around the room`, anim: 'walk', ms: 4000, path: (t) => ({ x: Math.round(32 + 22 * Math.sin(t * Math.PI * 2)), y: -Math.abs(Math.sin(t * Math.PI * 8)) * 3, flip: Math.cos(t * Math.PI * 2) < 0 }) },
    jingle:     { t: (n) => `${n} jingles happily`, anim: 'happy', ms: 2800, fx: 'sparkles' },
    snowball:   { t: (n) => `${n} is rolling a snowball`, anim: 'playful', ms: 3800, fx: 'snowball' },
    wave:       { t: (n) => `${n} waves a stick arm 👋`, anim: 'happy', ms: 2600 },
    sing:       { t: (n) => `${n} sings a sweet song`, anim: 'happy', ms: 3200, fx: 'notes' },
    preen:      { t: (n) => `${n} fluffs up its feathers`, anim: 'idle', ms: 3000, fx: 'puffs' },
    wish:       { t: (n) => `${n} makes a lucky wish 🍀`, anim: 'happy', ms: 3000, fx: 'sparkles' },
    crawl:      { t: (n) => `${n} crawls along`, anim: 'walk', ms: 4500, path: sway(16, 0.6) },
    peck:       { t: (n) => `${n} pecks for seeds`, anim: 'eat', ms: 3200 },
    flap:       { t: (n) => `${n} flaps its little wings`, anim: 'happy', ms: 2600, path: hop(5, 3) },
    buzz:       { t: (n) => `${n} buzzes around the room`, anim: 'walk', ms: 4200, path: (t) => ({ x: Math.round(32 + 24 * Math.sin(t * Math.PI * 2)), y: -9 + 3 * Math.sin(t * Math.PI * 10), flip: Math.cos(t * Math.PI * 2) < 0 }) },
    paddle:     { t: (n) => `${n} paddles along the sand`, anim: 'walk', ms: 4600, path: sway(18, 0.5) },
    hop:        { t: (n) => `${n} hops around`, anim: 'happy', ms: 3200, path: (t) => ({ x: Math.round(18 + 28 * t), y: -Math.abs(Math.sin(t * Math.PI * 4)) * 7 }) },
    scuttle:    { t: (n) => `${n} scuttles sideways`, anim: 'walk', ms: 4000, path: (t) => ({ x: Math.round(32 + 24 * Math.sin(t * Math.PI * 2)), y: 0 }) },
    goldpile:   { t: (n) => `${n} dives into a pile of gold! 💰`, anim: 'playful', ms: 3500, fx: 'coins' },
    teleport:   { t: (n) => `${n} is blinking all around the room! ✨`, anim: 'bored', ms: 8000, path: telePath },
    shades:     { t: (n) => `${n} puts on his cool shades 😎`, anim: 'bored', ms: 5000 },
    moondance:  { t: (n) => `${n} dances on his hind legs in the moonlight 🕺`, anim: 'playful', ms: 4500, fx: 'notes' },
    lockpick:   { t: (n) => `${n} is picking the lock on a little treasure box 🔓`, anim: 'bored', ms: 5000 },
    camouflage: { t: (n) => `${n} is pretending to be a twig. Can you spot him? 🌿`, anim: 'playful', ms: 4500 },
    flight:     { t: (n) => `${n} zooms around the room on flying magic! ✨`, anim: 'bored', ms: 6400, path: flightPath, fx: 'flighttrail' },
    toytoss:    { t: (n) => `${n} juggles all his toys at once! 🤹`, anim: 'playful', ms: 4500 },
    read:       { t: (n) => `${n} reads a tiny book 📖`, anim: 'idle', ms: 4500, fx: 'thinkheart' },
    curl:       { t: (n) => `${n} curls into a spiky ball`, anim: 'trick_roll', ms: 2600 },
    gobble:     { t: (n) => `${n} says gobble gobble!`, anim: 'happy', ms: 2600, fx: 'notes' },
    splash:     { t: (n) => `${n} makes a big splash!`, anim: 'playful', ms: 3000, fx: 'snowspray' },
    sneak:      { t: (n) => `${n} sneaks behind a tree 🌲`, anim: 'walk', ms: 4500, path: (t) => ({ x: Math.round(32 - 26 * Math.min(1, t * 3)), y: 0, flip: t < 0.33 }) },
    stomp:      { t: (n) => `${n} does a big stomp dance`, anim: 'happy', ms: 3000, path: hop(3, 5), fx: 'dust' },
    grin:       { t: (n) => `${n} gives a great big smile`, anim: 'happy', ms: 2600, fx: 'thinkheart' },
    kisses:     { t: (n) => `${n} blows kisses 💕`, anim: 'happy', ms: 3000, fx: 'thinkheart' },
    wardance:   { t: (n) => `${n} does the happy ferret dance!`, anim: 'happy', ms: 3400, path: (t) => ({ x: Math.round(32 + 16 * Math.sin(t * Math.PI * 3)), y: -Math.abs(Math.sin(t * Math.PI * 9)) * 5, flip: Math.cos(t * Math.PI * 3) < 0 }) },
    stash:      { t: (n) => `${n} is hiding a sock somewhere 🧦`, anim: 'walk', ms: 4000, path: (t) => ({ x: Math.round(32 - 24 * Math.sin(t * Math.PI)), y: 0, flip: t < 0.5 }) },
    lecture:    { t: (n) => `${n} gives a little lecture: "Hoo knows the answer?"`, anim: 'happy', ms: 4000, fx: 'notes' },
    scribble:   { t: (n) => `${n} scribbles a rainbow 🖍️`, anim: 'playful', ms: 3800, fx: 'sparkles' },
    // personality activities
    nap:        { t: (n) => `${n} is taking a little nap`, anim: 'sleep', ms: 6500 },
    wander:     { t: (n) => `${n} is exploring`, anim: 'walk', ms: 4400, path: sway(22) },
    zoomies:    { t: (n) => `${n} has the zoomies!`, anim: 'walk', ms: 3000, path: sway(28, 2) },
    ball:       { t: (n) => `${n} plays with a ball`, anim: 'playful', ms: 3000 },
    sniff:      { t: (n) => `${n} sniffs around for snacks`, anim: 'hungry', ms: 3000 },
    hide:       { t: (n) => `${n} is being shy`, anim: 'idle', ms: 4500, path: (t) => ({ x: Math.round(32 - 26 * Math.min(1, t * 3)), y: 0, flip: t < 0.33 }) },
    daydream:   { t: (n) => `${n} is daydreaming`, anim: 'idle', ms: 4000, fx: 'thinkheart' },
    showoff:    { t: (n) => `${n} is showing off!`, anim: 'trick_roll', ms: 2600, fx: 'sparkles' },
    silly:      { t: (n) => `${n} is being silly 😜`, anim: 'trick_dead', ms: 2600 },
  };
  const SPECIES_ACTS = {
    puffling: ['fluff', 'bounce'], doodle: ['tailchase', 'dig'], cat: ['sunbeam', 'pounce'], bunny: ['binky', 'nibble'],
    dragon: ['firebreath', 'countgold'], panda: ['roll', 'bamboo'], fairy: ['fairydust', 'twirl'], cloudlet: ['rain', 'drift'],
    lanternmoth: ['glow', 'flutter'], pebblepup: ['stack', 'dig'], penguin: ['bellyslide', 'waddle'], hummingbird: ['hover', 'sip'],
    guineapig: ['popcorn', 'wheek'], snowfox: ['snowdive', 'tailchase'], snowyowl: ['hoot', 'nap'],
    reindeer: ['prance', 'jingle'], snowpal: ['snowball', 'wave'], lovebird: ['sing', 'preen'], heartbun: ['binky', 'kisses'],
    ladybug: ['crawl', 'wish'], cloversprite: ['fairydust', 'wish'], lamb: ['binky', 'nibble'], chick: ['peck', 'flap'],
    bumblebee: ['buzz', 'sip'], butterfly: ['flutter', 'sip'], seaturtle: ['paddle', 'nap'], axolotl: ['grin', 'paddle'], nessie: ['splash', 'paddle'], phoenix: ['firebreath', 'flutter'],
    bookworm: ['read', 'crawl'], hedgehog: ['curl', 'sniff'], batling: ['flutter', 'nap'], pumpkit: ['pounce', 'glow'],
    unicorn: ['prance', 'fairydust'],
    minipig: ['dig', 'roll'], canary: ['sing', 'flutter'], redpanda: ['bamboo', 'roll'], hippo: ['splash', 'nap'],
    pegasus: ['prance', 'flutter'], mushling: ['glow', 'twirl'],
    pony: ['prance', 'nibble'], tortoise: ['nap', 'crawl'], lioncub: ['pounce', 'stomp'], elephant: ['splash', 'stomp'],
    kirin: ['prance', 'glow'], moonjelly: ['drift', 'glow'],
    hamster: ['popcorn', 'nibble'], parrot: ['sing', 'flutter'], goldfish: ['drift', 'splash'], fox: ['pounce', 'tailchase'],
    koala: ['nap', 'nibble'], otter: ['splash', 'roll'], sloth: ['nap', 'hide'], griffin: ['flutter', 'stomp'], kitsune: ['glow', 'twirl'],
    arctichare: ['binky', 'snowdive'], frostsprite: ['fairydust', 'twirl'], honeybear: ['nibble', 'roll'], lovebug: ['kisses', 'crawl'],
    luckycat: ['wish', 'pounce'], cloversnail: ['crawl', 'wish'], duckling: ['waddle', 'splash'], fawn: ['prance', 'nibble'],
    dragonfly: ['hover', 'flutter'], frog: ['hop', 'splash'], dolphin: ['splash', 'twirl'], crab: ['scuttle', 'dig'],
    raccoon: ['sneak', 'dig'], chipmunk: ['nibble', 'dig'], ghostpup: ['hide', 'glow'], cornlet: ['twirl', 'popcorn'],
    harvestmouse: ['nibble', 'sniff'], ferret: ['wardance', 'stash'], owlet: ['lecture', 'read'], crayonsaur: ['scribble', 'stomp'], moosecalf: ['stomp', 'sniff'], turkeychick: ['gobble', 'peck'], redsquirrel: ['nibble', 'dig'], polarbear: ['snowdive', 'roll'], gingerpup: ['tailchase', 'jingle'], sasquatch: ['sneak', 'stomp'],
  };
  const FLYERS = new Set(['darryl', 'hummingbird', 'lanternmoth', 'fairy', 'dragon', 'cloudlet', 'snowyowl', 'bumblebee', 'butterfly', 'cloversprite', 'lovebird', 'phoenix', 'batling', 'frostsprite', 'dragonfly', 'parrot', 'goldfish', 'griffin', 'moonjelly', 'canary', 'pegasus']);

  // little pixel effects drawn on top of an activity (t: 0..1 through the activity, x/y: sprite's top-left)
  function drawFx(c, kind, t, x, y, now) {
    const P = (col, px, py, w = 1, h = 1) => { c.fillStyle = col; c.fillRect(Math.round(px), Math.round(py), w, h); };
    const k = now / 1000;
    switch (kind) {
      case 'desk': drawFurniture(c, 'desk', 'L', themeOf(state.pet)); P('#ffd24a', 20 + Math.round(Math.sin(k * 8) * 2), 42, 9, 1); break;
      case 'chalk': {        // a heart drawn stroke by stroke
        const pts = [[72, 22], [70, 20], [68, 20], [67, 22], [68, 25], [72, 29], [76, 25], [77, 22], [76, 20], [74, 20], [72, 22]];
        const n = Math.max(1, Math.floor(t * 1.4 * pts.length));
        for (let i = 0; i < Math.min(n, pts.length); i++) P('#ffd6e8', pts[i][0] + 12, pts[i][1], 2, 2);
        break;
      }
      case 'flighttrail': {     // ten sparkles following behind, in four colors
        const ms = t * ACTS.flight.ms, base = SH - FH - 1;
        for (let i = 10; i > 0; i--) { const q = flightAt(ms - i * 0.13 * 1600 / Math.PI); P(['#ff53bb', '#ffac19', '#00c9c5', '#9845ff'][i % 4], q.x + 15, base + q.y + 22, 2, 2); }
        break;
      }
      case 'chalkmath': {       // writes "2+3=5" on the board, one stroke at a time
        const D = { 2: ['111', '001', '111', '100', '111'], 3: ['111', '001', '111', '001', '111'], 5: ['111', '100', '111', '001', '111'], '+': ['000', '010', '111', '010', '000'], '=': ['000', '111', '000', '111', '000'] };
        const txt = '2+3=5', n = Math.floor(t * 1.3 * txt.length * 15);
        let k2 = 0;
        for (let ci = 0; ci < txt.length; ci++) for (let ry = 0; ry < 5; ry++) for (let rx = 0; rx < 3; rx++) {
          if (D[txt[ci]][ry][rx] !== '1') continue;
          if (k2++ < n) P('#f2f2e8', 65 + ci * 5 + rx, 27 + ry);
        }
        break;
      }
      case 'openbook': {       // an open picture book on the floor beside the pet
        const bx = x + 25, by = y + 24;
        c.fillStyle = '#42263a'; c.fillRect(bx - 1, by - 1, 16, 9);
        c.fillStyle = '#5a9cf0'; c.fillRect(bx, by, 14, 7);
        c.fillStyle = '#fffaf0'; c.fillRect(bx + 1, by, 6, 6); c.fillRect(bx + 7, by, 6, 6);
        c.fillStyle = '#c9b8a8'; for (let i = 0; i < 3; i++) { c.fillRect(bx + 2, by + 1 + i * 2, 4, 1); c.fillRect(bx + 8, by + 1 + i * 2, 4, 1); }
        if (Math.floor(k * 0.7) % 4 === 0) { c.fillStyle = '#e8455e'; c.fillRect(bx + 9, by + 2, 2, 2); }   // a picture on the page
        break;
      }
      case 'worksheet': {      // a worksheet on the floor and a busy pencil
        const bx = x + 20, by = y + 27;
        c.fillStyle = '#42263a'; c.fillRect(bx - 1, by - 1, 12, 6);
        c.fillStyle = '#ffffff'; c.fillRect(bx, by, 10, 4);
        c.fillStyle = '#9ab0d8'; c.fillRect(bx + 1, by + 1, 7, 1); c.fillRect(bx + 1, by + 3, 5, 1);
        P('#ffd24a', bx + 4 + Math.round(Math.sin(k * 9) * 3), by - 3, 1, 3); P('#f08a8a', bx + 4 + Math.round(Math.sin(k * 9) * 3), by - 4, 1, 1);
        break;
      }
      case 'grumpcloud': {      // a little storm cloud over a grumpy head
        const bx = x + 9, by = y - 3 + Math.round(Math.sin(k * 2));
        c.fillStyle = '#8a8496'; c.fillRect(bx + 2, by, 10, 3); c.fillRect(bx, by + 1, 14, 3); c.fillRect(bx + 4, by - 2, 5, 2);
        c.fillStyle = '#6d6778'; c.fillRect(bx + 1, by + 3, 12, 1);
        if (Math.floor(k * 3) % 4 === 0) { P('#ffd24a', bx + 6, by + 4, 2, 1); P('#ffd24a', bx + 5, by + 5, 2, 1); P('#ffd24a', bx + 6, by + 6, 1, 2); }
        break;
      }
      case 'lonelybubble': {    // thought dots and a little friend-heart, drifting
        const bx = x + 24, by = y + 2, ph = Math.floor(k * 1.2) % 3;
        P('#ffffff', bx, by + 6, 1, 1); if (ph > 0) P('#ffffff', bx + 2, by + 3, 2, 2);
        if (ph > 1) { c.fillStyle = '#ffffff'; c.fillRect(bx + 3, by - 6, 9, 7); c.fillStyle = '#8fb7e8';
          c.fillRect(bx + 5, by - 4, 2, 1); c.fillRect(bx + 8, by - 4, 2, 1); c.fillRect(bx + 5, by - 3, 5, 1); c.fillRect(bx + 6, by - 2, 3, 1); c.fillRect(bx + 7, by - 1, 1, 1); }
        break;
      }
      case 'puffs': for (let i = 0; i < 5; i++) { const a = i * 1.3 + k * 2; P('#ffffff', x + 16 + Math.cos(a) * (10 + t * 6), y + 18 + Math.sin(a) * 8 - t * 6, 2, 2); } break;
      case 'dust': for (let i = 0; i < 4; i++) P('#d9ccbc', x + 8 + ((i * 7 + k * 20) % 18), y + 29 - (i % 2), 2, 1); break;
      case 'dirt': for (let i = 0; i < 5; i++) { const ph = (k * 1.5 + i / 5) % 1; P('#8a6448', x + 24 + ph * 10, y + 26 - Math.sin(ph * Math.PI) * 10, 2, 2); } break;
      case 'sunbeam': c.fillStyle = 'rgba(255,236,150,0.22)'; c.beginPath(); c.moveTo(x - 4, 0); c.lineTo(x + 10, 0); c.lineTo(x + 40, SH); c.lineTo(x + 16, SH); c.fill(); break;
      case 'fire': {
        const fl = (Math.floor(k * 10) % 2);
        for (let i = 0; i < 4; i++) P(i % 2 ? '#ffd24a' : '#ff7a2a', x + 26 + i * 2, y + 19 - fl + (i % 2), 2, 2);
        for (let i = 0; i < 2; i++) P('rgba(140,140,150,0.7)', x + 34 + i * 3, y + 14 - ((k * 6 + i * 4) % 8), 2, 2);
        break;
      }
      case 'coins': for (let i = 0; i < 4; i++) { const ph = (k * 0.8 + i / 4) % 1; P('#f2c94c', x + 6 + i * 6, y + 10 - ph * 12, 2, 2); P('#fff1a8', x + 6 + i * 6, y + 10 - ph * 12, 1, 1); } break;
      case 'bamboo': P('#7dbb5a', x + 18, y + 18, 9, 2); P('#5f9c42', x + 22, y + 18, 1, 2); break;
      case 'sparkles': for (let i = 0; i < 4; i++) { const a = i * 1.7 + k * 3, sx = x + 16 + Math.cos(a) * 14, sy = y + 16 + Math.sin(a) * 10; P('#ffe680', sx, sy); P('#ffe680', sx - 1, sy); P('#ffe680', sx + 1, sy); P('#ffe680', sx, sy - 1); P('#ffe680', sx, sy + 1); } break;
      case 'rain':
        c.fillStyle = '#f4f8ff'; c.fillRect(x + 8, y + 1, 16, 4); c.fillRect(x + 11, y - 1, 9, 2);
        for (let i = 0; i < 5; i++) P('#7cb6f0', x + 9 + i * 3, y + 6 + ((k * 30 + i * 5) % 12), 1, 2);
        break;
      case 'glow': c.fillStyle = `rgba(255,226,120,${0.16 + 0.1 * Math.sin(k * 4)})`; c.beginPath(); c.ellipse(x + 16, y + 20, 18, 14, 0, 0, Math.PI * 2); c.fill(); break;
      case 'pebbles': { const n = 1 + Math.floor(t * 4); for (let i = 0; i < n; i++) { P('#42263a', x + 31, y + 26 - i * 3, 6, 3); P(['#9a9aa4', '#b8b8c0', '#8a8a96', '#a8a0a0'][i], x + 32, y + 26 - i * 3, 4, 2); } break; }
      case 'snowspray': for (let i = 0; i < 5; i++) { const ph = (k * 2 + i / 5) % 1; P('#ffffff', x + 4 - ph * 8, y + 26 - Math.sin(ph * Math.PI) * 6, 2, 2); } break;
      case 'nectar': for (let i = 0; i < 3; i++) P('#ff8fb0', x + 27 + i, y + 22 + ((k * 8 + i * 2) % 5)); break;
      case 'rebirth': {      // a burst of fire that dies down into sparkles around the newborn
        const k2 = Math.max(0, 1 - t * 1.6);
        for (let i = 0; i < 14; i++) {
          const a = i / 14 * Math.PI * 2 + k * 2, r = 6 + t * 26;
          P(i % 3 ? '#ffb43a' : '#ff5a2a', x + 16 + Math.cos(a) * r, y + 18 + Math.sin(a) * r * 0.7, 2, 2);
        }
        if (k2 > 0) for (let i = 0; i < 10; i++) { const fx_ = x + 6 + i * 2, h = Math.round((6 + (i * 7) % 9) * k2 + Math.sin(k * 12 + i) * 2); P(i % 2 ? '#ffd24a' : '#ff7a2a', fx_, y + 30 - h, 2, h); }
        if (t > 0.5) for (let i = 0; i < 5; i++) P('#fff6c2', x + 4 + ((i * 7 + k * 9) % 24), y + 4 + ((i * 5 + k * 6) % 20), 1, 1);
        break;
      }
      case 'snowball': {
        const r = 1.5 + t * 3.5, cx = x + 30, cy = y + 30 - r;
        for (let dy = -6; dy <= 6; dy++) for (let dx = -6; dx <= 6; dx++) {
          const d = Math.sqrt(dx * dx + dy * dy);
          if (d <= r) P(d > r - 1 ? '#42263a' : dy > r * 0.4 ? '#d8e6f6' : '#ffffff', cx + dx, cy + dy);
        }
        break;
      }
      case 'laptop': {
        // a little desk beside the pet with a laptop seen from the side, its screen glowing toward the pet
        P('#9b6b4a', x + 24, y + 25, 22, 3); P('#7a5238', x + 26, y + 28, 2, 3); P('#7a5238', x + 42, y + 28, 2, 3);
        P('#42263a', x + 27, y + 23, 15, 2); P('#c9d0dc', x + 28, y + 23, 13, 1);
        const glow = Math.floor(k * 3) % 2 ? 'rgba(140,220,255,0.6)' : 'rgba(140,220,255,0.35)';
        for (let i = 0; i < 11; i++) { const lx = x + 40 - Math.round(i * 0.35); P('#42263a', lx, y + 22 - i, 2, 1); if (i > 1 && i < 10) P(glow, lx - 1, y + 22 - i, 1, 1); }
        P('#ff7aa2', x + 42, y + 15, 1, 1);
        for (let i = 0; i < 3; i++) { const ph = (k * 1.6 + i / 3) % 1; P('#42263a', x + 26 + i * 4, y + 20 - ph * 8, 1, 1); }
        break;
      }
      case 'notes': for (let i = 0; i < 2; i++) { const ph = (k * 0.7 + i / 2) % 1, nx = x + 22 + i * 6, ny = y + 8 - ph * 10; P('#42263a', nx + 2, ny, 1, 4); P('#42263a', nx, ny + 3, 3, 2); P('#42263a', nx + 3, ny, 2, 1); } break;
      case 'thinkheart':
        P('#42263a', x + 22, y - 2, 11, 9); P('#ffffff', x + 23, y - 1, 9, 7);
        P('#f04262', x + 25, y + 1, 2, 1); P('#f04262', x + 28, y + 1, 2, 1); P('#f04262', x + 25, y + 2, 5, 1); P('#f04262', x + 26, y + 3, 3, 1); P('#f04262', x + 27, y + 4, 1, 1);
        P('#42263a', x + 21, y + 8, 2, 2); break;
      case 'toys': P('#5a9cf0', x + 2, y + 22 - Math.abs(Math.sin(k * 5)) * 6, 3, 3); P('#ffd24a', x + 28, y + 24 - Math.abs(Math.cos(k * 5)) * 5, 3, 3); break;
      case 'splash': for (let i = 0; i < 6; i++) { const ph = (k * 1.6 + i / 6) % 1; P('#bfe6ff', x + 6 + i * 4, y + 26 - Math.sin(ph * Math.PI) * 8, 1, 2); } break;
      case 'water': c.fillStyle = 'rgba(124,200,240,0.85)'; c.fillRect(x + 2, y + 25, 28, 6); P('#d6f0ff', x + 6, y + 25, 6, 1); P('#d6f0ff', x + 18, y + 26, 5, 1); break;
    }
  }

  // ---------- furniture ----------
  const FURN = (window.PUFFLING_CONFIG || {}).furniture || {};
  const PROP_SIDE = { bone: 'L', yarn: 'L', carrots: 'L', toadstool: 'L', crystals: 'L', igloo: 'L', tallflowers: 'L', hidey: 'L',
    doghouse: 'R', catbed: 'R', hole: 'R', treasure: 'R', flowers: 'R', moss: 'R', iceblocks: 'R', bowl: 'R' };
  const placed = (p) => (p && p.furn) || {};
  // What each piece lets a pet do. Returns an activity like ACTS, positioned at the furniture.
  function furnAct(key, p) {
    const sp = p.species, n = p.name, fly = FLYERS.has(sp);
    switch (key) {
      case 'beanbag': return { t: () => `${n} is snuggled up on the beanbag`, anim: 'sleep', ms: 6500, at: { x: 4, y: -4 } };
      case 'canopy': return { t: () => `${n} is having a royal nap 👑`, anim: 'sleep', ms: 6500, at: { x: 2, y: -6 } };
      case 'tree': return fly ? { t: () => `${n} is resting in the nest`, anim: 'idle', ms: 6000, at: { x: 58, y: -27 } } : { t: () => `${n} naps under the tree`, anim: 'sleep', ms: 6000, at: { x: 54, y: 0 } };
      case 'post': return sp === 'cat' || sp === 'snowfox' ? { t: () => `${n} scratches the post`, anim: 'playful', ms: 3500, at: { x: 54, y: 0 } } : { t: () => `${n} sniffs the scratching post`, anim: 'idle', ms: 3000, at: { x: 54, y: 0 } };
      case 'toybox': return { t: () => `${n} digs through the toy chest`, anim: 'playful', ms: 3500, at: { x: 12, y: 0 }, fx: 'toys' };
      case 'pool': return ['penguin', 'doodle', 'snowfox', 'dragon', 'cloudlet'].includes(sp) || persona(p).n === 'Brave'
        ? { t: () => `${n} splashes in the pool! 💦`, anim: 'happy', ms: 4000, at: { x: 64, y: 0 }, fx: 'splash', front: 'water' }
        : { t: () => `${n} dips a toe in the pool`, anim: 'idle', ms: 3000, at: { x: 52, y: 0 } };
      case 'tunnel': return ['guineapig', 'bunny', 'pebblepup'].includes(sp)
        ? { t: () => `${n} zooms through the tunnel!`, anim: 'walk', ms: 3500, path: (t) => ({ x: Math.round(-4 + 40 * t), y: 0, hide: t > 0.25 && t < 0.6 }) }
        : { t: () => `${n} peeks into the tunnel`, anim: 'idle', ms: 3000, at: { x: 22, y: 0 } };
      case 'lamp': return sp === 'lanternmoth'
        ? { t: () => `${n} dances around the moon lamp`, anim: 'walk', ms: 5000, path: (t) => ({ x: Math.round(54 + 10 * Math.cos(t * Math.PI * 4)), y: -16 + 6 * Math.sin(t * Math.PI * 4), flip: Math.sin(t * Math.PI * 4) > 0 }) }
        : { t: () => `${n} relaxes in the lamp glow`, anim: 'idle', ms: 3500, at: { x: 52, y: 0 }, fx: 'glow' };
      case 'hoard': return sp === 'dragon' ? { t: () => `${n} sleeps on the treasure 💰`, anim: 'sleep', ms: 6500, at: { x: 62, y: -4 } } : { t: () => `${n} counts the coins`, anim: 'happy', ms: 3500, at: { x: 52, y: 0 }, fx: 'coins' };
      case 'flowers': return sp === 'hummingbird' ? { t: () => `${n} sips from the flowers`, anim: 'eat', ms: 4000, at: { x: 10, y: -12 }, fx: 'nectar' }
        : ['bunny', 'guineapig', 'panda'].includes(sp) ? { t: () => `${n} nibbles a petal`, anim: 'eat', ms: 3500, at: { x: 14, y: 0 } }
        : { t: () => `${n} smells the flowers`, anim: 'happy', ms: 3000, at: { x: 14, y: 0 } };
      case 'castle': return { t: () => `${n} plays knights in the castle 🏰`, anim: 'playful', ms: 4000, at: { x: 54, y: 0 }, fx: 'sparkles' };
      case 'desk': return { t: () => `${n} does homework at the desk ✏️`, anim: 'idle', ms: 5000, at: { x: 2, y: -10 }, front: 'desk' };
      case 'bookshelf': return { t: () => `${n} picks a picture book from the class library 📚`, anim: 'idle', ms: 4500, at: { x: 16, y: 0 }, fx: 'thinkheart' };
      case 'chalkboard': return { t: () => `${n} draws on the chalkboard`, anim: 'playful', ms: 4500, at: { x: 50, y: 0 }, fx: 'chalk' };
      case 'cushion': return { t: () => `${n} lounges on the cushion`, anim: 'sleep', ms: 6000, at: { x: 3, y: -2 } };
      case 'plant': return ['bunny', 'guineapig', 'panda', 'minipig', 'tortoise'].includes(sp) ? { t: () => `${n} nibbles a leaf 🌿`, anim: 'eat', ms: 3500, at: { x: 18, y: 0 } } : { t: () => `${n} sniffs the plant`, anim: 'idle', ms: 3000, at: { x: 18, y: 0 } };
      case 'piano': return { t: () => `${n} plays a little song on the piano 🎶`, anim: 'happy', ms: 4500, at: { x: 2, y: -6 }, fx: 'notes' };
      case 'easel': return { t: () => `${n} paints a picture 🎨`, anim: 'playful', ms: 4500, at: { x: 50, y: 0 }, fx: 'sparkles' };
      case 'aquarium': return { t: () => `${n} watches the fish 🐠`, anim: sp === 'cat' || sp === 'otter' ? 'playful' : 'idle', ms: 4500, at: { x: 48, y: 0 }, fx: 'thinkheart' };
      case 'throne': return { t: () => `${n} sits on the royal throne 👑`, anim: 'happy', ms: 5000, at: { x: 1, y: -14 }, fx: 'sparkles' };
      case 'fountain': return { t: () => `${n} tosses a coin and makes a wish ✨`, anim: 'happy', ms: 4000, at: { x: 52, y: 0 }, fx: 'coins' };
      case 'rocket': return { t: () => `${n} blasts off in the rocket! 🚀`, anim: 'happy', ms: 4200, path: (t) => (t < 0.25 ? { x: 56, y: 0 } : t < 0.75 ? { x: 56, y: -Math.round((t - 0.25) / 0.5 * 70), hide: t > 0.5 } : { x: 56, y: -Math.round((1 - t) / 0.25 * 70) }), fx: 'dust' };
      case 'slide': return { t: () => `Recess! ${n} goes down the slide. Wheee!`, anim: 'happy', ms: 4200,
        path: (t) => (t < 0.4 ? { x: 66, y: -Math.round(t / 0.4 * 30) } : t < 0.55 ? { x: 66, y: -30 } : { x: Math.round(66 - (t - 0.55) / 0.45 * 30), y: -Math.round(30 - (t - 0.55) / 0.45 * 30), flip: true }) };
    }
    return null;
  }
  // A piece placed on the other side is drawn mirrored, so its activity is mirrored too.
  function sideAct(a, k, side) {
    if (!a || !mirrored(k, side)) return a;
    const m = Object.assign({}, a, { mirror: true });
    if (a.at) m.at = { x: SW - FW - a.at.x, y: a.at.y };
    if (a.path) m.path = (t) => { const q = a.path(t); return Object.assign({}, q, { x: SW - FW - (q.x == null ? 32 : q.x), flip: !q.flip }); };
    return m;
  }
  const furnSide = (p, k) => { const f = placed(p); return f.L === k ? 'L' : f.R === k ? 'R' : ''; };
  // Where a sleeping pet curls up if the room has a comfy spot.
  function sleepSpot(p) {
    const f = placed(p), spot = (k, s) => { const sd = furnSide(p, k); return sd ? (mirrored(k, sd) ? { x: SW - FW - s.x, y: s.y } : s) : null; };
    const bed = spot('canopy', { x: 2, y: -6 }) || spot('beanbag', { x: 4, y: -4 }) || spot('cushion', { x: 3, y: -2 });
    if (bed) return bed;
    if (p.species === 'dragon' && furnSide(p, 'hoard')) return spot('hoard', { x: 62, y: -4 });
    if (FLYERS.has(p.species) && furnSide(p, 'tree')) return spot('tree', { x: 58, y: -27 });
    return null;
  }
  const FURN_COLORS = {
    blue: ['#7b8ce0', '#a6b2f0', '#6676cc'], pink: ['#f08bb0', '#f7b8cf', '#d96a93'], green: ['#7cc48a', '#a8deb2', '#5ea86d'],
    yellow: ['#f2c94c', '#f7dd8a', '#d9ac2c'], purple: ['#a77be0', '#c6a6f0', '#8a5fcc'], red: ['#e8665e', '#f29a94', '#c94a43'],
  };
  const furnColor = (p, side) => ((p && p.fcol && FURN_COLORS[p.fcol[side]]) ? p.fcol[side] : '');
  function drawFurniture(r, key, side, T, color) {
    const R = (c, x, y, w, h) => { r.fillStyle = c; r.fillRect(x, y, w, h); };
    const C = FURN_COLORS[color] || null;   // [main, light, dark]
    const E = (c, cx, cy, rx, ry) => { for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) R(c, x, y, 1, 1); };
    const O = '#42263a';
    switch (key) {
      case 'beanbag': { const c = C || FURN_COLORS.blue; E(O, 18, 55, 14, 7); E(c[0], 18, 55, 13, 6); E(c[1], 14, 52, 6, 2.5); E(c[2], 22, 58, 7, 2); break; }
      case 'cushion': { const c = C || FURN_COLORS.purple; E(O, 18, 58, 13, 4); E(c[0], 18, 58, 12, 3.2); E(c[1], 15, 57, 5, 1.2); for (const x of [5, 31]) R('#ffd24a', x, 58, 1, 2); break; }
      case 'plant': R(O, 9, 50, 14, 11); R('#d9784f', 10, 51, 12, 9); R('#b85f3c', 10, 51, 12, 2);
        for (const [x, y, rx, ry] of [[16, 40, 7, 6], [11, 44, 4, 4], [21, 43, 4, 4], [16, 33, 4, 4]]) { E(O, x, y, rx + 1, ry + 1); }
        for (const [x, y, rx, ry, c] of [[16, 40, 7, 6, '#5fae46'], [11, 44, 4, 4, '#79c35c'], [21, 43, 4, 4, '#4c9438'], [16, 33, 4, 4, '#79c35c']]) E(c, x, y, rx, ry);
        R('#3f7e30', 16, 36, 1, 14); break;
      case 'piano': { const c = C || FURN_COLORS.red; R(O, 3, 41, 30, 20); R(c[0], 4, 42, 28, 18); R(c[1], 4, 42, 28, 2); R('#ffffff', 5, 45, 26, 5);
        for (let x = 6; x < 31; x += 3) R('#c9c4d6', x, 45, 1, 5); for (const x of [7, 10, 16, 19, 22, 28]) R('#42263a', x, 45, 2, 3);
        for (const x of [6, 28]) { R(O, x, 60, 3, 2); } break; }
      case 'easel': R(O, 68, 24, 22, 18); R('#ffffff', 69, 25, 20, 16); E('#9fd6ff', 79, 30, 9, 4); R('#7dbb5a', 69, 35, 20, 6); E('#ffd24a', 84, 28, 2.5, 2.5); E('#e8455e', 74, 37, 2, 2);
        for (const [x1, x2] of [[70, 66], [88, 92]]) for (let i = 0; i < 20; i++) R('#a8703f', Math.round(x1 + (x2 - x1) * i / 20), 41 + i, 2, 1);
        R('#a8703f', 78, 41, 2, 20); R(O, 66, 41, 26, 2); break;
      case 'aquarium': R(O, 62, 49, 32, 12); R('#a8703f', 63, 50, 30, 10); R(O, 62, 30, 32, 20); R('#7cc8f0', 63, 31, 30, 18); R('#a6dcf6', 63, 31, 30, 3);
        R('#e8c87a', 63, 45, 30, 4); for (const x of [67, 85]) { R('#5fae46', x, 38, 1, 8); R('#5fae46', x + 1, 40, 1, 6); }
        E('#ff8f3d', 73, 38, 2.5, 1.5); R('#ff8f3d', 70, 37, 1, 3); E('#ffd24a', 82, 42, 2, 1.2); R('#ffd24a', 84, 41, 1, 3); R('#ffffff', 77, 34, 1, 1); R('#ffffff', 78, 32, 1, 1); break;
      case 'throne': { const c = C || FURN_COLORS.red; R(O, 5, 22, 24, 39); R('#e3b23c', 6, 23, 22, 37); R(c[0], 9, 26, 16, 20); R(c[1], 10, 27, 6, 3); R('#e3b23c', 6, 44, 22, 4); R(c[0], 8, 45, 18, 3);
        for (const x of [6, 26]) R('#c4922c', x, 48, 2, 12); E('#ffd24a', 17, 21, 3, 3); E('#e0405a', 17, 21, 1.4, 1.4); R('#fff1a8', 8, 24, 2, 2); R('#fff1a8', 24, 24, 2, 2); break; }
      case 'fountain': E(O, 80, 56, 15, 6); E('#c9c4d6', 80, 56, 14, 5.2); E('#7cc8f0', 80, 55, 11, 3.5); R(O, 77, 36, 6, 18); R('#d9d4e6', 78, 37, 4, 17);
        E(O, 80, 37, 8, 3); E('#c9c4d6', 80, 37, 7, 2.2); E('#7cc8f0', 80, 36.5, 5, 1.3); R('#a6dcf6', 79, 30, 2, 6);
        for (const [x, y] of [[74, 33], [86, 33], [72, 40], [88, 40]]) R('#a6dcf6', x, y, 1, 2); R('#f2c94c', 76, 55, 2, 1); R('#f2c94c', 84, 56, 2, 1); break;
      case 'rocket': R(O, 73, 9, 16, 46); R('#eef0f6', 74, 12, 14, 42); for (let i = 0; i < 6; i++) R('#eef0f6', 76 + i, 9 + (i > 2 ? 5 - i : i), 1, 3);
        R('#e8455e', 74, 12, 14, 4); E(O, 81, 27, 4.5, 4.5); E('#7cc8f0', 81, 27, 3.5, 3.5); R('#ffffff', 79, 25, 2, 1);
        for (const [x, d] of [[69, 1], [88, 0]]) { R(O, x, 42, 5, 15); R('#e8455e', x + d, 43, 4, 13); }
        R('#5a9cf0', 76, 54, 10, 3); R('#ffd24a', 78, 57, 6, 2); R('#ff8f3d', 79, 59, 4, 2); R('#e8455e', 74, 34, 14, 2); break;
      case 'canopy':
        R(O, 1, 21, 34, 4); R('#9a6ad0', 2, 22, 32, 2); for (const x of [2, 31]) { R(O, x - 1, 24, 4, 34); R('#d9b26a', x, 24, 2, 34); }
        R(O, 2, 46, 32, 12); R('#ff9ec0', 3, 47, 30, 6); R('#ffffff', 4, 47, 9, 3); R('#e07aa0', 3, 53, 30, 4);
        R('#ffd24a', 15, 17, 6, 3); R('#ffd24a', 15, 15, 1, 2); R('#ffd24a', 18, 15, 1, 2); R('#ffd24a', 20, 15, 1, 2);
        break;
      case 'tree':
        R(O, 77, 26, 9, 34); R('#8a5a3a', 78, 26, 7, 34); R('#6e4528', 83, 26, 2, 34);
        E(O, 82, 18, 15, 12); E('#5fae46', 82, 18, 14, 11); E('#79c35c', 78, 14, 7, 5); for (const [x, y] of [[74, 22], [88, 16], [84, 24]]) R('#4c9438', x, y, 3, 2);
        E(O, 74, 36, 9, 3.4); E('#a0703f', 74, 36, 8, 2.6); R('#7a5230', 67, 36, 14, 1);
        break;
      case 'post': R(O, 75, 56, 16, 5); R('#c9a7d8', 76, 57, 14, 3); R(O, 80, 26, 7, 31); R('#d9b98a', 81, 27, 5, 29); for (let y = 30; y < 56; y += 4) R('#b3925f', 81, y, 5, 1); R(O, 75, 24, 17, 4); R('#c9a7d8', 76, 25, 15, 2); break;
      case 'toybox': R(O, 4, 44, 26, 17); R(C ? C[0] : '#c48a5a', 5, 45, 24, 15); R(C ? C[2] : '#a8703f', 5, 45, 24, 3); R('#ffd24a', 15, 50, 4, 3); E('#5a9cf0', 9, 43, 3, 3); E('#e8455e', 24, 42, 3, 3); break;
      case 'pool': E(O, 80, 57, 15, 6); E('#f2f6fa', 80, 57, 14, 5.2); E('#7cc8f0', 80, 57, 12, 4); R('#d6f0ff', 74, 56, 5, 1); R('#d6f0ff', 84, 58, 4, 1); break;
      case 'tunnel': E(O, 16, 55, 13, 9); E('#5aa0e0', 16, 55, 12, 8); for (let x = 6; x < 28; x += 4) R('#3f86c8', x, 48, 1, 14); E('#1c2e52', 16, 56, 7, 6); R(T.floor, 2, 59, 30, 5); break;
      case 'lamp':
        r.fillStyle = 'rgba(255,236,160,0.22)'; r.beginPath(); r.ellipse(85, 22, 13, 12, 0, 0, Math.PI * 2); r.fill();
        R(O, 83, 26, 4, 31); R('#c6c2d6', 84, 26, 2, 31); E(O, 85, 58, 7, 2.6); E('#a6a2b8', 85, 58, 6, 1.8); E(O, 85, 21, 7, 7); E('#fff3c4', 85, 21, 6, 6); E('#ffe490', 87, 23, 3, 3);
        break;
      case 'hoard': E(O, 80, 56, 15, 8); E('#e3b23c', 80, 56, 14, 7); E('#f2c94c', 79, 54, 10, 5); for (const [x, y] of [[72, 52], [80, 50], [86, 53], [76, 56], [84, 58], [70, 58]]) R('#fff1a8', x, y, 2, 1); E('#e0405a', 82, 49, 2, 2); E('#5a9cf0', 75, 51, 1.5, 1.5); break;
      case 'flowers': R(O, 7, 49, 18, 12); R('#d9784f', 8, 50, 16, 10); R('#b85f3c', 8, 50, 16, 2); for (const [x, h] of [[11, 14], [16, 18], [21, 12]]) { R('#5a9e4a', x, 50 - h, 1, h); E('#ffd24a', x + 0.5, 50 - h, 3, 3); E('#8a5a2a', x + 0.5, 50 - h, 1.2, 1.2); } break;
      case 'desk':
        R(O, 2, 43, 32, 4); R('#c48a5a', 3, 44, 30, 2); for (const x of [5, 28]) { R(O, x, 47, 3, 14); R('#a8703f', x + 1, 47, 1, 13); }
        R(O, 6, 39, 11, 5); R('#5a9cf0', 7, 40, 9, 3); R('#ffffff', 8, 41, 7, 1); R('#ffd24a', 20, 42, 9, 1); R('#f08a8a', 28, 42, 1, 1); E('#e8455e', 31, 41, 1.6, 1.6);
        break;
      case 'bookshelf':
        R(O, 3, 23, 25, 38); R('#a8703f', 4, 24, 23, 36); for (const y of [35, 47, 59]) R('#7a5230', 4, y, 23, 2);
        for (const [y, h] of [[27, 8], [39, 8], [51, 8]]) { let x = 5; for (const c of ['#e8455e', '#5a9cf0', '#ffd24a', '#7dbb5a', '#b065d8', '#f0a050']) { const w = 2 + ((x + y) % 2); if (x + w > 26) break; R(c, x, y + (x % 3 === 0 ? 1 : 0), w, h - (x % 3 === 0 ? 1 : 0)); x += w + 1; } }
        break;
      case 'chalkboard':
        R(O, 59, 12, 35, 26); R('#c48a5a', 60, 13, 33, 24); R('#3f6b4f', 62, 15, 29, 20);
        for (const [x, y, w, h] of [[65, 19, 1, 5], [67, 19, 1, 5], [66, 18, 1, 1], [66, 21, 1, 1], [70, 18, 1, 6], [71, 18, 2, 1], [71, 21, 2, 1], [71, 23, 2, 1], [73, 19, 1, 2], [73, 22, 1, 1], [76, 18, 3, 1], [76, 19, 1, 4], [76, 23, 3, 1]]) R('#f2f2e8', x, y, w, h);
        R(O, 60, 37, 33, 3); R('#c48a5a', 61, 37, 31, 2); R('#ffffff', 66, 36, 3, 1); R('#ffd24a', 72, 36, 3, 1);
        break;
      case 'slide':
        for (const x of [86, 92]) { R(O, x, 26, 2, 35); R('#c6c2d6', x, 27, 1, 33); }
        for (let y = 30; y < 60; y += 5) R('#a6a2b8', 87, y, 5, 1);
        R(O, 74, 25, 20, 4); R('#5a9cf0', 75, 26, 18, 2);
        for (let i = 0; i <= 30; i++) { const x = Math.round(76 - i * 0.66), y = 28 + i; R(O, x - 1, y - 1, 8, 3); }
        for (let i = 0; i <= 30; i++) { const x = Math.round(76 - i * 0.66), y = 28 + i; R('#e8455e', x, y, 6, 1); R('#ffd24a', x, y - 1 + (i ? 0 : 1), 6, i % 6 === 0 ? 1 : 0); }
        break;
      case 'castle':
        for (const x of [66, 86]) { R(O, x - 1, 29, 10, 31); R('#c9c4d6', x, 30, 8, 30); for (let k = 0; k < 8; k += 3) R('#c9c4d6', x + k, 27, 2, 3); }
        R(O, 73, 37, 14, 23); R('#b6b0c6', 74, 38, 12, 22); E('#4a3a5a', 80, 52, 4, 6); R(T.floor, 74, 59, 12, 2);
        R('#7a5638', 90, 16, 1, 12); R('#e8455e', 91, 16, 5, 3);
        break;
    }
  }

  // ---------- coins ----------
  const COIN_CAP = 30;   // most coins a day from care, so tapping can't farm them (work and homework are where coins come from)
  function earn(n, uncapped) {
    const today = new Date().toDateString();
    if (!state.coinDay || state.coinDay.d !== today) state.coinDay = { d: today, n: 0 };
    let give = n;
    if (!uncapped) { give = Math.max(0, Math.min(Math.ceil(n / 2), COIN_CAP - state.coinDay.n)); state.coinDay.n += give; }   // care pays half
    state.coins = (state.coins || 0) + give;
    if (give) bumpCoins();
    return give;
  }
  function bumpCoins() { const el = $('coins'); if (el) el.textContent = `🪙 ${state.coins || 0}`; }

  // ---------- storage (localStorage with in-memory fallback) ----------
  let memSave = null;
  const PREVIEW = /[?&]preview=1/.test(location.search);
  const store = {
    get() { if (PREVIEW) return memSave; try { return localStorage.getItem(KEY); } catch { return memSave; } },
    set(v) { if (PREVIEW) { memSave = v; return; } try { localStorage.setItem(KEY, v); } catch { memSave = v; } },
  };
  const enc = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s) => JSON.parse(decodeURIComponent(escape(atob(s.trim().replace(/-/g, '+').replace(/_/g, '/')))));

  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v) => Math.max(0, Math.min(100, v));

  let atlas = null;   // pets/pets.json
  const SP = () => atlas.species;
  const helpers = () => !!state.helpers;   // hints about coats, likes and dislikes (off unless turned on in Settings; certificates always show them)
  const normalCoats = (sp) => Object.keys(SP()[sp].coats).filter((k) => SP()[sp].coats[k].kind === 'normal');

  const stageLength = (stage) => (STAGE_DAYS[stage] || STAGE_DAYS.baby) * DAY;
  const newId = () => Math.random().toString(36).slice(2, 10);
  function newEgg(species) {
    return {
      id: newId(), name: '', species, coat: pick(normalCoats(species)), adultCoat: null, stage: 'egg', age: 0,
      stageLen: 0, growAge: 0, room: habitatFor(species), furn: {},
      stats: { hunger: 80, energy: 80, hygiene: 85, fun: 75 },
      asleep: false, care: { sum: 0, time: 0 }, tricks: { roll: 0, dead: 0 }, foods: {},
      last: Date.now(), born: Date.now(),
    };
  }
  function freshState() {
    return { v: 3, speed: 1, hintDismissed: false, pets: [], active: 0, book: {}, meadow: [], gifts: [],
      coins: 0, furn: {}, plans: {}, packs: {}, redeemed: [], seasonFree: {}, eggGifts: [], classroom: { on: false, pin: '', names: [] },
      friends: [{ n: 'Bean', sp: 'puffling', c: 'mint', s: 'adult' }] };
  }
  // `state.pet` is always the pet whose room you're in. It is not saved; `pets` + `active` are.
  function wire(s) {
    Object.defineProperty(s, 'pet', { configurable: true, enumerable: false, get() { return this.pets[this.active] || null; } });
    return s;
  }

  // In the App Store / Google Play builds (Capacitor) the save is also mirrored into native storage,
  // which the system doesn't clear the way it can clear web storage.
  const NATIVE = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const prefs = () => (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Preferences) || null;
  // Links and QR codes always point at the game's real home (config.js publicUrl), even when this copy runs somewhere else.
  const shareBase = () => CFG0.publicUrl || location.href.split('#')[0];
  // The game used to live on GitHub Pages. Saves can't follow a web address on their own, so the old copy offers to carry them over.
  const OLD_HOME = !NATIVE && /\.github\.io$/.test(location.hostname) && !!CFG0.publicUrl && !CFG0.publicUrl.includes(location.hostname);
  let state;
  try { state = JSON.parse(store.get()) || freshState(); } catch { state = freshState(); }
  const save = () => {
    const v = JSON.stringify(state);
    store.set(v);
    try { const P = prefs(); if (P) P.set({ key: KEY, value: v }); } catch {}
  };

  // Bring older saves up to date: v1 only had Pufflings, v2 had one pet and a 3-day baby stage.
  function migrate() {
    for (const q of [...(state.pets || []), ...(state.meadow || []), ...(state.pet ? [state.pet] : [])]) if (q && q.personality === 'cuddly') q.personality = 'social';
    const raw = Object.prototype.hasOwnProperty.call(state, 'pet') ? state.pet : null;
    delete state.pet;
    if (!Array.isArray(state.pets)) state.pets = raw ? [raw] : [];
    state.active = Math.min(state.active || 0, Math.max(0, state.pets.length - 1));
    wire(state);
    state.book = state.book || {};
    state.meadow = state.meadow || [];
    state.gifts = state.gifts || [];
    for (const [k, v] of Object.entries({ coins: 0, furn: {}, plans: {}, packs: {}, redeemed: [], seasonFree: {}, eggGifts: [], classroom: { on: false, pin: '', names: [] } })) {
      if (state[k] == null) state[k] = v;
    }
    state.pets.forEach((p, i) => {
      if (!p.species) {
        p.species = 'puffling'; p.coat = p.variant || 'coral'; p.adultCoat = null; p.foods = {};
        delete p.variant;
      }
      if (!p.id) p.id = newId();
      if (!p.personality && p.stage !== 'egg') p.personality = pick(Object.keys(PERSONALITIES));
      ensureTastes(p);
      // a coat that was renamed or retired (Larry's sage/orchid, etc.): use the kind's first coat instead
      const S = SP()[p.species];
      if (S) {
        const first = Object.keys(S.coats).find((k) => S.coats[k].kind === 'normal') || Object.keys(S.coats)[0];
        if (p.coat && !S.coats[p.coat]) p.coat = first;
        if (p.adultCoat && !S.coats[p.adultCoat]) p.adultCoat = first;
      }
      if (!p.furn) p.furn = {};
      if (p.room == null || typeof p.room === 'number' || !HABITATS[p.room]) p.room = habitatFor(p.species);   // rooms now match the pet
      if (p.growAge == null) p.growAge = p.stage === 'baby' ? p.age : 0;
      if (GROWING.includes(p.stage)) p.stageLen = Math.max(Math.min(p.stageLen || Infinity, stageLength(p.stage)), Math.min(p.age + HOUR, stageLength(p.stage) + DAY));
      note2book(p.species, p.coat);
    });
    state.friends = (state.friends || []).map((f) => f.sp ? f : { n: f.n, sp: 'puffling', c: f.v || 'mint', s: f.s });
    state.v = 3;
  }
  function note2book(sp, c) { state.book[`${sp}:${c}`] = 1; }

  // ---------- sprite sheets (loaded on demand) ----------
  const sheets = {};
  function sheet(file) {
    if (!sheets[file]) {
      const i = new Image(); i.src = `pets/${file}`; sheets[file] = i;
    }
    const i = sheets[file];
    return i.complete && i.naturalWidth ? i : null;
  }
  const loadSheet = (file) => new Promise((ok) => {
    sheet(file); const i = sheets[file];
    if (i.complete && i.naturalWidth) return ok();
    i.addEventListener('load', ok, { once: true }); i.addEventListener('error', ok, { once: true });
  });
  const coatFile = (sp, c) => (SP()[sp].coats[c] || SP()[sp].coats[normalCoats(sp)[0]]).file;
  const coatOf = (p) => p.stage === 'adult' && p.adultCoat ? p.adultCoat : p.coat;
  const petFile = (p) => coatFile(p.species, coatOf(p));

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------- simulation ----------
  const wellness = (s) => (s.hunger + s.energy + s.hygiene + s.fun) / 4;
  const growDay = (p) => Math.floor((p.growAge || 0) / DAY);
  const isActive = (p) => p === state.pet;

  function simulate(p, dt) {
    if (p.away && p.away.th) return;      // at a student's house: the student's app takes care of them
    if (p.away) {
      p.away.left -= dt;
      if (p.away.left <= 0) comeHome(p);
      return;
    }
    if (p.stage === 'egg') {
      p.age += dt;
      // an egg waits until you're in its room, so nobody misses the hatching
      if (p.age >= EGG_MS && !hatching.has(p.id)) {
        if (canHatch(p)) startHatch(p);
        else if (!p.ready) {
          p.ready = true;
          if (!isActive(p)) toast(`🥚 ${eggLabel(p)} is ready to hatch! Go to its room in the 🏠 house to watch.`, 4500);
        }
      }
      return;
    }
    // walk through long gaps in chunks so sleep/wake transitions happen at the right time
    const chunk = Math.max(dt / 400, 5 * MIN);
    let left = dt;
    while (left > 0) {
      const step = Math.min(chunk, left); left -= step;
      const r = p.asleep ? RATES.asleep : RATES.awake;
      const pr = persona(p).rate, rm = p.room || habitatFor(p.species);
      const roomRate = !p.asleep ? (roomBad(p.species, rm).length ? 1.4 : rm === habitatFor(p.species) ? 0.85 : 1) : 1;
      for (const k in r) p.stats[k] = clamp(p.stats[k] + r[k] * (r[k] < 0 ? (pr[k] || 1) * (k === 'fun' ? roomRate : 1) : 1) * step / HOUR);
      feelStep(p, step);
      if (p.asleep && p.stats.energy >= 100 && !quietLeft()) { p.asleep = false; if (isActive(p)) note(`${p.name} woke up refreshed!`); }
      if (!p.asleep && p.stats.energy <= 0) { p.asleep = true; if (isActive(p)) note(`${p.name} was so tired they fell asleep.`); }
      p.age += step;
      if (!GROWING.includes(p.stage)) lifeCycle(p);
      if (GROWING.includes(p.stage)) {
        p.care.sum += wellness(p.stats) * step; p.care.time += step;
        p.growAge += step;
        if (p.age >= p.stageLen) { advance(p); if (!GROWING.includes(p.stage)) break; }
      }
    }
  }

  function tick() {
    const now = Date.now();
    for (const p of state.pets.slice()) {
      const span = classroomOn() ? classSpan(p.last, now) : now - p.last;
      const real = Math.min(Math.max(0, span), MAX_OFFLINE);
      p.last = now;
      if (real > 0) simulate(p, real * state.speed);
    }
  }

  // ---------- moods & animation ----------
  function mood(p = state.pet) {
    const s = p.stats;
    if (p.stage === 'egg') return 'idle';
    if (p.asleep) return 'sleep';
    if (s.hygiene < 30) return 'dirty';
    if (s.hunger < 40) return 'hungry';      // hungry from 40; super hungry below 12
    if (s.fun < 20 || s.energy < 15 || s.hunger < 12) return 'sad';
    if (p.feel && (p.feel.cheer < 30 || p.feel.friends < 30)) return 'sad';
    if (s.fun < 50) return 'playful';
    return 'idle';
  }
  const MOOD_TEXT = {
    sleep: (n) => `${n} is sleeping. Zzz…`,
    dirty: (n) => `${n} needs a bath!`,
    hungry: (n) => `${n} is hungry!`,
    sad: (n) => `${n} is feeling down…`,
    playful: (n) => `${n} wants to play!`,
    idle: (n) => `${n} is happy.`,
  };

  // ---------- feelings: happy, grumpy, lonely … ----------
  // Two meters sit beside the four needs. Friends drops slowly over time (faster for social pets, slower for shy
  // ones, and slower when another pet lives in the house); visits, playdates, playing together, walks and cuddles fill it.
  // Cheer drops while needs go unmet (twice as fast for a pet's "cranky" need: a foodie's hunger, a sleepy pet's
  // energy) and comes back once they're met, faster with snacks, baths and play. Grumpy and super hungry pets say no to tricks.
  const feelOf = (p) => p.feel || (p.feel = { friends: 85, cheer: 85 });
  function cheerUp(p, n) { if (p && p.stage !== 'egg') { const F = feelOf(p); F.cheer = clamp(F.cheer + n); } }
  function befriend(p, n) { if (p && p.stage !== 'egg') { const F = feelOf(p); F.friends = clamp(F.friends + n); } }
  const NEED_WORDS = { hunger: 'hungry', energy: 'tired', hygiene: 'dirty', fun: 'bored' };
  const unmetNeeds = (p) => Object.keys(NEED_WORDS).filter((k) => p.stats[k] < 30);
  const hasHousemate = (p) => state.pets.some((q) => q !== p && q.stage !== 'egg' && !q.away);
  function feelStep(p, step) {
    const F = feelOf(p), per = persona(p), h = step / HOUR;
    F.friends = clamp(F.friends - (p.asleep ? 1 : 4) * (per.lone || 1) * (hasHousemate(p) ? 0.6 : 1) * h);
    let unmet = 0;
    for (const k of unmetNeeds(p)) unmet += per.cranky === k ? 2 : 1;
    if (p.stats.hunger < 12) unmet += 1;
    F.cheer = clamp(F.cheer + (unmet ? -6 * unmet * (per.calm || 1) : p.asleep ? 10 : 5) * h);
  }
  const FEELINGS = {
    sleepy:   { e: '😴', n: 'Sleepy', t: (n) => `${n} is fast asleep.` },
    starving: { e: '😫', n: 'Super hungry', no: true, t: (n) => `${n} is super hungry! 🍓` },
    grumpy:   { e: '😠', n: 'Grumpy', no: true, t: (n) => `${n} is grumpy. Hmph! 😠` },
    tired:    { e: '😪', n: 'Tired', t: (n) => `${n} is tired and lying down. Time for a nap? 🌙` },
    lonely:   { e: '🥺', n: 'Lonely', t: (n) => `${n} is lonely and wants a friend. 💌` },
    bored:    { e: '🥱', n: 'Bored', t: (n) => `${n} is bored…` },
    overjoyed:{ e: '🤩', n: 'Super happy', t: (n) => `${n} is super happy! 🤩` },
    happy:    { e: '😊', n: 'Happy', t: (n) => `${n} is happy.` },
    okay:     { e: '🙂', n: 'Okay', t: (n) => `${n} is doing okay.` },
  };
  function feeling(p = state.pet, evenAsleep) {     // evenAsleep: how they'd feel awake (for the house view)
    if (!p || p.stage === 'egg' || p.away) return 'okay';
    const s = p.stats, F = feelOf(p), low = Math.min(s.hunger, s.energy, s.hygiene, s.fun);
    if (p.asleep && !evenAsleep) return 'sleepy';
    if (s.hunger < 12) return 'starving';
    if (F.cheer < 30) return 'grumpy';
    if (s.energy < 25) return 'tired';
    if (F.friends < 30) return 'lonely';
    if (s.fun < 20) return 'bored';
    if (low >= 70 && F.cheer >= 70 && F.friends >= 60) return 'overjoyed';
    if (low >= 40 && F.cheer >= 50) return 'happy';
    return 'okay';
  }
  // what would cheer them up, in a few words
  function feelFix(p, f = feeling(p)) {
    if (f === 'starving') return 'A snack will help! 🍓';
    if (f === 'grumpy') {
      const u = unmetNeeds(p).map((k) => NEED_WORDS[k]);
      return u.length ? `${p.name} is ${u.join(' and ')}. Take care of that, and the grumpies will pass.` : 'A snack, a bath or some play will cheer them up.';
    }
    if (f === 'lonely') return 'Visit a friend, have a playdate, go for a walk, or give lots of cuddles.';
    if (f === 'bored') return 'Play together, or throw the ball!';
    if (f === 'tired') return 'Tuck them in with 🌙 Sleep for a nap.';
    return '';
  }
  function trickRefusal(p) {
    const f = feeling(p);
    if (f === 'starving') return `😫 ${p.name} is too hungry for tricks. Snack first!`;
    if (f === 'grumpy') return `😠 ${p.name} shakes their head: no tricks right now!`;
    return '';
  }
  // Saying no: a head shake, then they turn and walk off. Asking again makes them a little grumpier each time.
  function refuse(p, msg) {
    const x0 = Math.round(petPos.x);
    stopWalking(); closeSheet();
    cheerUp(p, -3); save();
    play(`${p.stage}_sad`, 1600, { msg, keepPos: true, fx: 'grumpcloud', path: (t) => ({ x: x0 + Math.round(Math.sin(t * Math.PI * 8) * 2), y: 0, flip: Math.sin(t * Math.PI * 8) < 0 }),
      onEnd: () => { if (state.pet === p && !p.asleep) { walkTo(x0 < SW / 2 - FW / 2 ? SW - FW - 2 : 2, false); say(`${p.name} walks away. Hmph! 😤`, 2200); } } });
  }

  let action = null;      // { anim, start, until, msg, path, friend, onEnd }
  // touch play state (see "touch play" below)
  const HOME_X = 32, FLOOR = SH - 4;
  const petPos = { x: HOME_X, tx: HOME_X, flip: false, run: false, moving: false, moveT0: 0, onArrive: null };
  const toy = { x: 82, y: FLOOR, vx: 0, vy: 0, mode: 'rest', thrown: false };   // rest, held, fly, carry
  let ptr = null, hold = null, offered = null, lastFrame = 0;
  const hatching = new Set();   // ids of eggs mid-hatch
  let wiggleUntil = 0;

  // ---------- sounds ----------
  // Tiny synthesized blips, no sound files. Soft and short, only when someone taps (a pet doing things on its
  // own stays quiet), and off with the Sounds switch in Settings. On iPhone they follow the silent switch.
  let actx = null, master = null, lastSfx = '', lastSfxAt = 0;
  function audio() {
    if (actx) return actx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { if (navigator.audioSession) navigator.audioSession.type = 'ambient'; } catch (e) { /* older browsers */ }
    try { actx = new AC(); } catch (e) { return null; }
    master = actx.createGain(); master.gain.value = 0.16; master.connect(actx.destination);
    return actx;
  }
  function tone(f, t, dur, o = {}) {
    const osc = actx.createOscillator(), g = actx.createGain(), vol = o.vol || 1;
    osc.type = o.type || 'triangle';
    osc.frequency.setValueAtTime(f, t);
    if (o.to) osc.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g); g.connect(master); osc.start(t); osc.stop(t + dur + 0.03);
  }
  let noiseBuf = null;
  function hiss(t, dur, freq, vol = 0.6) {
    if (!noiseBuf) {
      noiseBuf = actx.createBuffer(1, Math.floor(actx.sampleRate * 0.3), actx.sampleRate);
      const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    const src = actx.createBufferSource(), bp = actx.createBiquadFilter(), g = actx.createGain();
    src.buffer = noiseBuf; bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.4;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(master); src.start(t); src.stop(t + dur + 0.02);
  }
  const notes = (fs, t, step, dur, o) => fs.forEach((f, i) => tone(f, t + i * step, dur, o));
  const SOUNDS = {
    happy:   (t) => { tone(880, t, 0.08, { vol: 0.7 }); tone(1175, t + 0.07, 0.12, { vol: 0.7 }); },
    sad:     (t) => { tone(523, t, 0.16, { type: 'sine' }); tone(415, t + 0.15, 0.26, { type: 'sine' }); },
    eat:     (t) => { for (let i = 0; i < 3; i++) hiss(t + i * 0.17, 0.07, 700 + i * 120); },
    bath:    (t) => { for (let i = 0; i < 6; i++) { const f = 700 + Math.random() * 700; tone(f, t + i * 0.1, 0.07, { type: 'sine', to: f * 1.6, vol: 0.6 }); } },
    play:    (t) => { tone(260, t, 0.22, { type: 'sine', to: 780 }); tone(390, t + 0.24, 0.16, { type: 'sine', to: 980, vol: 0.6 }); },
    walk:    (t) => { for (let i = 0; i < 4; i++) tone(i % 2 ? 247 : 220, t + i * 0.2, 0.05, { type: 'sine', vol: 0.6 }); },
    trick:   (t) => notes([523, 659, 784, 1047], t, 0.07, 0.16, { vol: 0.7 }),
    hatch:   (t) => { hiss(t, 0.05, 2400); hiss(t + 0.3, 0.05, 2600); hiss(t + 0.9, 0.08, 2200); notes([784, 988, 1175, 1568], t + 1.2, 0.08, 0.2, { type: 'sine', vol: 0.7 }); },
    grow:    (t) => { notes([523, 659, 784], t, 0.1, 0.14, { vol: 0.7 }); tone(1047, t + 0.32, 0.4, { vol: 0.7 }); },
    coins:   (t) => { tone(988, t, 0.07, { type: 'square', vol: 0.25 }); tone(1319, t + 0.07, 0.22, { type: 'square', vol: 0.25 }); },
    night:   (t) => notes([784, 659, 523], t, 0.2, 0.32, { type: 'sine', vol: 0.6 }),
    morning: (t) => notes([523, 659, 784], t, 0.12, 0.22, { type: 'sine', vol: 0.6 }),
    tok:     (t) => tone(640, t, 0.06, { type: 'sine', to: 420 }),
  };
  function sfx(name) {
    if (state.mute || PREVIEW || document.hidden || !SOUNDS[name]) return;
    const now = performance.now();
    if (name === lastSfx && now - lastSfxAt < 120) return;
    lastSfx = name; lastSfxAt = now;
    const a = audio(); if (!a) return;
    const go = () => { try { SOUNDS[name](a.currentTime + 0.01); } catch (e) { /* no sound is fine */ } };
    if (a.state === 'running') return go();
    // the first sound after the page wakes: only if it's still timely when audio starts
    a.resume().then(() => { if (performance.now() - now < 350) go(); }).catch(() => {});
  }
  addEventListener('pointerdown', () => { if (!state.mute && !PREVIEW) { const a = audio(); if (a && a.state !== 'running') a.resume().catch(() => {}); } }, true);
  const ANIM_SFX = { happy: 'happy', sad: 'sad', eat: 'eat', bath: 'bath', playful: 'play', walk: 'walk', hatch: 'hatch', trick_roll: 'trick', trick_dead: 'trick' };

  function play(anim, ms, extra = {}) {
    if (!extra.hw && !extra.bored && state.pet && state.pet.homework) state.pet.homework = 0;   // doing something else ends homework
    const snd = 'sfx' in extra ? extra.sfx : extra.bored ? null : extra.fx === 'coins' ? 'coins' : ANIM_SFX[anim.replace(/^[a-z]+_/, '')];
    if (snd) sfx(snd);
    if (extra.path && !extra.keepPos) { petPos.x = petPos.tx = HOME_X; petPos.moving = false; petPos.onArrive = null; if (toy.mode === 'carry') { toy.mode = 'rest'; toy.y = FLOOR; } }
    action = { anim, start: performance.now(), until: performance.now() + ms, ...extra };
  }

  // A pet can bring animations of its own (species.anims, extra rows at the bottom of its sheets), like Sam's teleport.
  // Darryl's flying magic (his flight.js): a figure eight around the room, one loop every 3.2 seconds.
  const flightAt = (ms) => { const a = ms * Math.PI / 1600; return { x: Math.round(32 + 26 * Math.sin(a)), y: Math.round(-14 + 10 * Math.sin(a * 2)) }; };
  function flightPath(t) { const p = flightAt(t * ACTS.flight.ms); return { x: p.x, y: p.y, flip: Math.cos(t * ACTS.flight.ms * Math.PI / 1600) < 0 }; }
  // Sam's teleport: each time the blink animation loops (4 frames at 2 fps), pop up somewhere new in the room.
  const tele = { pts: [], last: 2 };
  function telePath(t) {
    if (t < tele.last) tele.pts = [];
    tele.last = t;
    const f = Math.floor(t * ACTS.teleport.ms / 500), cycle = Math.floor((f + 1) / 4);
    while (tele.pts.length <= cycle) {
      const prev = tele.pts[tele.pts.length - 1] || { x: 32, y: 0 };
      let x = 32, y = 0;
      for (let i = 0; i < 40; i++) { x = Math.round(Math.random() * 64); y = -Math.round(Math.random() * 20); if (Math.hypot(x - prev.x, y - prev.y) >= 21) break; }
      tele.pts.push({ x, y, flip: Math.random() < 0.5 });
    }
    return tele.pts[cycle];
  }
  function animFrame(name, t0, now, fixed, file) {
    const own = file && FILE_SP && FILE_SP[file] && spInfo(FILE_SP[file]).anims;
    const a = (own && own[name]) || atlas.animations[name];
    if (!a) return null;
    if (fixed != null) return { row: a.row, f: Math.min(fixed, a.frames - 1) };
    let f = Math.floor(((now - t0) / 1000) * a.fps);
    f = a.loop ? f % a.frames : Math.min(f, a.frames - 1);
    return { row: a.row, f };
  }

  let FILE_SP = null;
  function resolveAnim(file, name) {
    if (!FILE_SP) { FILE_SP = {}; for (const [k, sp] of Object.entries(atlas.species)) for (const c of Object.values(sp.coats)) FILE_SP[c.file] = k; }
    const miss = spInfo(FILE_SP[file]).missing;
    if (!miss || !miss.length || !miss.includes(name)) return name;
    const idle = `${name.split('_')[0]}_idle`;
    return !miss.includes(idle) ? idle : !miss.includes('adult_idle') ? 'adult_idle' : name;
  }
  // Walk frames are drawn facing left (tail behind, on the right); everywhere else in the game "flip" means
  // "facing left", so walk frames get mirrored the other way. Pets made in the pet maker walk as they were drawn.
  function walkFacesLeft(file, name) {
    if (!/_walk$/.test(name)) return false;
    resolveAnim(file, name);
    return !spInfo(FILE_SP[file]).mine;
  }
  function drawFrame(c2d, file, name, t0, now, x, y, flip, fixed) {
    if (walkFacesLeft(file, name)) flip = !flip;
    name = resolveAnim(file, name);
    const fr = animFrame(name, t0, now, fixed, file), img = sheet(file);
    if (!fr || !img) return false;
    c2d.save();
    if (flip) { c2d.translate(x + FW, y); c2d.scale(-1, 1); x = 0; y = 0; }
    c2d.drawImage(img, fr.f * FW, fr.row * FH, FW, FH, x, y, FW, FH);
    c2d.restore();
    return true;
  }
  const drawSprite = (file, name, t0, now, x, y, flip) => drawFrame(ctx, file, name, t0, now, x, y, flip);

  // ---------- room ----------
  const room = document.createElement('canvas'); room.width = SW; room.height = SH;
  let roomKey = '';
  // Room styles: the favorite room of every pet you have had is unlocked (and Cozy, and any room a pet already uses);
  // any other style can be unlocked with coins.
  const ROOM_PRICE = (window.PUFFLING_CONFIG || {}).roomPrice || 500;
  function roomUnlocked(k) {
    if (k === 'cozy' || (state.roomsBought || []).includes(k)) return true;
    if (state.pets.some((q) => q.room === k || habitatFor(q.species) === k)) return true;
    if ((state.meadow || []).some((q) => habitatFor(q.species) === k)) return true;
    return Object.keys(state.book || {}).some((x) => SP()[x.split(':')[0]] && habitatFor(x.split(':')[0]) === k);
  }
  const themeOf = (p) => (p && HABITATS[p.room]) || HABITATS[p ? habitatFor(p.species) : 'cozy'];
  function skyFor(h) {
    if (h >= 7 && h < 17) return { sky: '#9fd6ff', stars: false };
    if ((h >= 17 && h < 20) || (h >= 5 && h < 7)) return { sky: '#ffb38a', stars: false };
    return { sky: '#2b2e5a', stars: true };
  }
  // During a QR playdate both phones show the room of the pet standing on the left (smaller id).
  function sharedRoom() {
    if (!visit || !visit.go || !state.pet) return '';
    const f = visit.friend;
    if ((state.pet.id || '') <= (f.i || '~')) return '';
    return HABITATS[f.r] ? f.r : habitatFor(f.sp);
  }
  function drawRoom() {
    const h = new Date().getHours(), shared = sharedRoom();
    const T = shared ? HABITATS[shared] : themeOf(state.pet), F = shared ? {} : placed(state.pet), key = String(skyFor(h).sky) + T.n + F.L + F.R + JSON.stringify((state.pet && state.pet.fcol) || '');
    if (key === roomKey) return;
    roomKey = key;
    const r = room.getContext('2d');
    let { sky, stars } = skyFor(h);
    const R = (c, x, y, w, hh) => { r.fillStyle = c; r.fillRect(x, y, w, hh); };
    const E = (c, cx, cy, rx, ry) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) {
        for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
          if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1) R(c, x, y, 1, 1);
        }
      }
    };
    const up = (c, x, y, w, hh) => { for (let i = 0; i < hh; i++) { const half = Math.max(1, Math.round((w / 2) * (i + 1) / hh)); R(c, x + Math.round(w / 2) - half, y + i, half * 2, 1); } };
    const down = (c, x, y, w, hh) => { for (let i = 0; i < hh; i++) { const half = Math.max(0.5, (w / 2) * (hh - i) / hh); R(c, Math.round(x + w / 2 - half), y + i, Math.max(1, Math.round(half * 2)), 1); } };
    const outdoor = T.walls === 'sky';
    if (T.walls === 'night') { sky = '#2f3366'; stars = true; }
    const WALL_H = T.ground ? 46 : 44;

    // ----- walls -----
    R(outdoor ? sky : T.wall, 0, 0, SW, WALL_H);
    if (T.walls === 'stripes') for (let x = 2; x < SW; x += 6) R(T.stripe, x, 0, 2, 40);
    if (T.walls === 'dots') for (let y = 3; y < 40; y += 6) for (let x = (y % 12 ? 2 : 5); x < SW; x += 6) R(T.stripe, x, y, 2, 2);
    if (T.walls === 'pebbles') for (const [x, y] of [[6, 8], [20, 30], [34, 14], [52, 6], [62, 34], [84, 12], [90, 30], [44, 26], [12, 22], [74, 22]]) R(T.stripe, x, y, 3, 2);
    if (T.walls === 'bricks') for (let y = 0; y < WALL_H; y += 6) { R(T.stripe, 0, y, SW, 1); for (let x = (y / 6) % 2 ? 0 : 6; x < SW; x += 12) R(T.stripe, x, y, 1, 6); }
    if (T.walls === 'planks') for (let x = 0; x < SW; x += 8) R(T.stripe, x, 0, 1, WALL_H);
    if (T.walls === 'sparkles') for (const [x, y] of [[10, 8], [30, 20], [50, 6], [70, 16], [88, 8], [40, 34], [80, 32], [18, 34]]) { R('#ffffff', x, y, 1, 1); R(T.stripe, x - 1, y, 1, 1); R(T.stripe, x + 1, y, 1, 1); R(T.stripe, x, y - 1, 1, 1); R(T.stripe, x, y + 1, 1, 1); }
    if (T.walls === 'snow') for (const [x, y] of [[8, 14], [22, 30], [40, 10], [58, 24], [72, 8], [86, 20], [30, 18], [66, 36], [14, 38]]) { R('#ffffff', x, y, 1, 1); R('#ffffff', x - 1, y, 3, 1); R('#ffffff', x, y - 1, 1, 3); }
    if (stars && (outdoor || T.walls === 'night')) for (const [x, y] of [[12, 6], [30, 14], [46, 4], [62, 12], [80, 6], [90, 18], [20, 24], [54, 22]]) R('#fff6c2', x, y, 1, 1);
    if (outdoor && !stars) { R('#ffffff', 14, 8, 12, 3); R('#ffffff', 17, 6, 6, 2); R('#ffffff', 60, 12, 10, 3); R('#ffffff', 62, 10, 5, 2); }
    if (T.trim && !T.ground) R(T.trim, 0, 40, SW, 4);

    // ----- floor -----
    R(T.floor, 0, WALL_H, SW, SH - WALL_H);
    if (!T.ground) {
      R(T.line, 0, 50, SW, 1); R(T.line, 0, 57, SW, 1);
      for (const [x, y] of [[14, 44], [40, 51], [70, 44], [22, 58], [60, 58], [86, 51]]) R(T.line, x, y, 1, 6);
    } else if (T.ground === 'grass') {
      for (let x = 1; x < SW; x += 4) R(T.line, x, WALL_H - 1, 1, 2);
      for (const [x, y] of [[8, 52], [26, 58], [44, 50], [70, 56], [88, 50], [58, 61], [16, 61]]) R(T.line, x, y, 1, 2);
    } else if (T.ground === 'stone') {
      for (const [x, y, w] of [[4, 50, 10], [30, 55, 8], [60, 49, 12], [80, 58, 9], [14, 60, 7]]) R(T.line, x, y, w, 1);
    } else if (T.ground === 'snow') {
      for (let x = 0; x < SW; x += 6) R(T.line, x, WALL_H, 4, 1);
      for (const [x, y] of [[10, 54], [36, 59], [66, 52], [84, 60]]) R(T.line, x, y, 6, 1);
    } else if (T.ground === 'hay') {
      for (const [x, y] of [[4, 50], [18, 55], [32, 49], [50, 58], [64, 51], [78, 56], [90, 50], [10, 60], [42, 54], [72, 61]]) { R(T.line, x, y, 4, 1); R(T.line, x + 2, y + 1, 3, 1); }
    } else if (T.ground === 'sand') {
      for (const [x, y] of [[6, 50], [22, 57], [38, 52], [54, 60], [70, 50], [86, 56], [14, 61], [62, 55], [30, 47], [78, 61]]) R(T.line, x, y, 1, 1);
    } else if (T.ground === 'cloud') {
      for (let x = 0; x < SW; x += 8) E('#ffffff', x + 4, WALL_H, 5, 2.5);
      for (const [x, y] of [[12, 54], [48, 58], [80, 53]]) R(T.line, x, y, 8, 1);
    }

    // ----- rug (indoor rooms) -----
    if (!T.ground) {
      for (let y = 54; y < 63; y++) for (let x = 18; x < 78; x++) {
        const d = ((x + .5 - 48) / 30) ** 2 + ((y + .5 - 58.5) / 4.5) ** 2;
        if (d <= 1) R(d > .7 ? T.edge : T.rug, x, y, 1, 1);
      }
    }

    // ----- window -----
    if (T.window) {
      R('#8a6152', 7, 7, 24, 18); R(sky, 9, 9, 20, 14);
      if (stars) for (const [x, y] of [[12, 11], [20, 13], [25, 10], [15, 17], [24, 19]]) R('#fff6c2', x, y, 1, 1);
      else { R('#ffffff', 12, 12, 6, 2); R('#ffffff', 13, 11, 3, 1); }
      R('#8a6152', 18, 9, 2, 14); R('#8a6152', 9, 15, 20, 1);
      R('#f2a7a0', 5, 25, 28, 2);
    }

    // ----- props -----
    for (const p of T.props) {
      if (PROP_SIDE[p] && F[PROP_SIDE[p]]) continue;   // furniture takes that spot
      switch (p) {
        case 'heart':
          R('#8a6152', 68, 10, 14, 12); R('#fff7ee', 69, 11, 12, 10);
          for (const [x, y, w] of [[72, 13, 2], [76, 13, 2], [71, 14, 8], [71, 15, 8], [72, 16, 6], [73, 17, 4], [74, 18, 2]]) R('#ff8f8f', x, y, w, 1);
          break;
        case 'fence':
          for (let x = 1; x < SW; x += 6) { R('#f3e2c4', x, 30, 4, 16); up('#f3e2c4', x, 27, 4, 3); R('#d9c3a0', x + 3, 30, 1, 16); }
          R('#e6d2ae', 0, 34, SW, 2); R('#e6d2ae', 0, 41, SW, 2);
          break;
        case 'doghouse':
          R('#42263a', 69, 31, 24, 20); R('#d98b5f', 70, 32, 22, 18);
          up('#b5483f', 66, 22, 30, 11);
          R('#4a2d24', 76, 39, 10, 11); E('#4a2d24', 81, 39, 5, 3);
          R('#fff1c9', 78, 28, 6, 3); R('#b5483f', 80, 29, 2, 1);
          break;
        case 'bone':
          R('#fff6e6', 9, 56, 10, 2); E('#fff6e6', 8, 55.5, 1.6, 1.6); E('#fff6e6', 8, 58.5, 1.6, 1.6); E('#fff6e6', 20, 55.5, 1.6, 1.6); E('#fff6e6', 20, 58.5, 1.6, 1.6);
          break;
        case 'catbed':
          E('#42263a', 80, 57, 13, 5.5); E('#b98ad0', 80, 57, 12, 4.5); E('#e6cdf0', 80, 57.5, 8.5, 2.6);
          break;
        case 'yarn':
          E('#42263a', 14, 56, 5, 5); E('#f08aa0', 14, 56, 4, 4); R('#d0607a', 11, 55, 6, 1); R('#d0607a', 12, 57, 5, 1); R('#f08aa0', 18, 60, 8, 1);
          break;
        case 'hole':
          E('#42263a', 80, 46, 11, 11); E('#6b4a36', 80, 46, 10, 10); E('#3e2a1f', 80, 47, 7, 8); R(T.floor, 68, 46, 24, 14);
          break;
        case 'carrots':
          for (const x of [6, 14, 22]) { down('#f0882f', x, 49, 5, 7); R('#5fae46', x + 1, 45, 1, 4); R('#5fae46', x + 3, 46, 1, 3); R('#5fae46', x + 2, 44, 1, 4); }
          R('#a8774f', 3, 56, 26, 3);
          break;
        case 'torch':
          R('#7a5638', 13, 18, 3, 12); R('#4a3626', 11, 29, 7, 2);
          E('#ff8c2a', 14.5, 15, 3, 4); E('#ffd24a', 14.5, 16, 1.8, 2.5); R('#fff3b0', 14, 16, 1, 2);
          E('rgba(255,180,80,0.18)', 14.5, 16, 10, 9);
          break;
        case 'treasure':
          E('#42263a', 80, 55, 13, 7); E('#e3b23c', 80, 55, 12, 6); E('#f2c94c', 79, 54, 9, 4.5);
          for (const [x, y] of [[74, 51], [80, 50], [85, 53], [77, 55], [83, 57]]) R('#fff1a8', x, y, 2, 1);
          E('#e0405a', 81, 50, 1.6, 1.6); R('#ffb3c1', 80, 49, 1, 1);
          break;
        case 'bamboo':
          for (const x of [3, 13, 79, 89]) {
            R('#7dbb5a', x, 0, 3, WALL_H); R('#5f9c42', x + 2, 0, 1, WALL_H);
            for (let y = 6; y < WALL_H; y += 9) R('#5f9c42', x, y, 3, 1);
            R('#8fcf6a', x + 3, (x * 3) % 20 + 8, 4, 2); R('#8fcf6a', x - 3, (x * 5) % 18 + 14, 3, 2);
          }
          break;
        case 'toadstool':
          R('#f7ecd6', 11, 50, 5, 8); E('#42263a', 13.5, 49, 8, 4.5); E('#e5484d', 13.5, 49, 7, 3.6);
          R('#ffffff', 10, 47, 2, 1); R('#ffffff', 15, 48, 2, 1); R('#ffffff', 12, 50, 1, 1);
          R('#f7ecd6', 23, 54, 3, 5); E('#e5484d', 24.5, 53.5, 4, 2.2); R('#ffffff', 23, 53, 1, 1);
          break;
        case 'flowers':
          for (const [x, c] of [[74, '#ff9ec0'], [82, '#ffffff'], [90, '#ffd24a']]) { R('#6bb36b', x, 50, 1, 8); E(c, x + 0.5, 49, 2, 2); R('#ffd24a', x, 49, 1, 1); }
          break;
        case 'clouds':
          for (const [x, y, w] of [[8, 30, 10], [72, 24, 12], [40, 8, 8]]) { E('#ffffff', x, y, w / 2, 2.5); E('#ffffff', x + w / 3, y - 2, w / 3, 2.5); }
          break;
        case 'rainbow':
          [['#ff8a8a', 14], ['#ffc178', 12.5], ['#ffe88a', 11], ['#9fe08f', 9.5], ['#8cc4ff', 8], ['#c3a6ff', 6.5]].forEach(([c, rr]) => {
            for (let a = 0; a <= 180; a += 3) { const t = a * Math.PI / 180; R(c, Math.round(80 + Math.cos(t) * rr), Math.round(38 - Math.sin(t) * rr), 2, 1); }
          });
          break;
        case 'moon':
          E('#fff3c4', 80, 12, 6, 6); E('#2f3366', 83, 10, 5, 5);
          break;
        case 'lanterns':
          for (const [x, len] of [[14, 10], [26, 16]]) {
            R('#8a8fb8', x, 0, 1, len);
            E('rgba(255,216,107,0.25)', x + 0.5, len + 4, 6, 6);
            R('#42263a', x - 2, len, 6, 8); R('#ffd86b', x - 1, len + 1, 4, 6); R('#fff3b0', x, len + 2, 2, 3);
          }
          break;
        case 'crystals':
          for (const [x, y, w, hh] of [[6, 44, 5, 12], [11, 47, 4, 9], [16, 49, 4, 7], [82, 30, 4, 10], [87, 33, 3, 7]]) { up('#42263a', x - 1, y - 1, w + 2, hh + 1); up('#b48cf0', x, y, w, hh); R('#e2d2ff', x + 1, y + Math.floor(hh / 2), 1, 2); }
          break;
        case 'moss':
          E('#8fb47a', 80, 58, 9, 2.5); E('#a8cf8f', 78, 57, 4, 1.4); E('#8fb47a', 22, 61, 6, 1.6);
          break;
        case 'icicles':
          R('#cfe8f7', 0, 0, SW, 2);
          for (let x = 2; x < SW; x += 7) down('#bfe3f7', x, 2, 3, 3 + (x * 7) % 5);
          break;
        case 'igloo':
          E('#42263a', 14, 46, 13, 11); E('#ffffff', 14, 46, 12, 10); R(T.floor, 0, 46, 30, 13);
          for (const y of [40, 44]) R('#cfe1ee', 3, y, 22, 1);
          for (const [x, y] of [[8, 37], [16, 41], [10, 45], [20, 37]]) R('#cfe1ee', x, y, 1, 3);
          E('#42263a', 14, 46, 4.5, 5); E('#5b7a96', 14, 46.5, 3.5, 4); R(T.floor, 9, 46, 11, 6);
          break;
        case 'pines':
          for (const [x, h] of [[8, 30], [24, 22], [86, 28]]) { R('#7a5238', x - 1, WALL_H - 6, 3, 6); for (let i = 0; i < 3; i++) up(i % 2 ? '#3f8a55' : '#4f9e62', x - 7 + i, WALL_H - 6 - h + i * (h / 3), 15 - i * 2, Math.round(h / 2)); }
          break;
        case 'stump':
          R('#42263a', 69, 50, 14, 8); R('#9b6b4a', 70, 51, 12, 6); E('#42263a', 76, 50, 7, 2.5); E('#e2b884', 76, 50, 6, 1.8); R('#c99a6a', 74, 50, 4, 1);
          break;
        case 'sea':
          R('#6cc4ea', 0, WALL_H - 9, SW, 9); R('#4aa8d6', 0, WALL_H - 3, SW, 3);
          for (let x = 0; x < SW; x += 8) { R('#ffffff', x + 1, WALL_H - 9, 4, 1); R('#bfe8fa', x + 5, WALL_H - 6, 3, 1); }
          break;
        case 'umbrella':
          R('#8a6152', 79, 26, 1, 22);
          for (let i = 0; i < 6; i++) R(i % 2 ? '#ffffff' : '#ff7a8a', 68 + i * 4, 24 - (i === 0 || i === 5 ? 0 : i === 1 || i === 4 ? 1 : 2), 4, 3 + (i === 0 || i === 5 ? 0 : i === 1 || i === 4 ? 1 : 2));
          R('#42263a', 68, 27, 24, 1);
          break;
        case 'shells':
          for (const [x, y, c] of [[10, 55, '#ffb8c8'], [22, 60, '#ffe0b0'], [88, 59, '#ffd0e0']]) { R('#42263a', x - 1, y - 1, 5, 4); R(c, x, y, 3, 2); R('#ffffff', x + 1, y, 1, 1); }
          break;
        case 'iceblocks':
          for (const [x, y] of [[74, 52], [84, 52], [79, 45]]) { R('#42263a', x - 1, y - 1, 11, 8); R('#cdeaf8', x, y, 9, 6); R('#ffffff', x + 1, y + 1, 3, 1); }
          break;
        case 'vines':
          for (let x = 0; x < SW; x += 2) R('#6bb36b', x, 2 + Math.round(Math.sin(x / 5) * 1.5), 2, 1);
          for (const x of [6, 22, 40, 58, 76, 90]) { R('#8fd08a', x, 3 + Math.round(Math.sin(x / 5) * 1.5), 2, 2); R('#6bb36b', x, 4, 1, 4); }
          break;
        case 'tallflowers':
          for (const [x, hh] of [[6, 24], [14, 18], [22, 22]]) {
            R('#5a9e4a', x, WALL_H + 12 - hh, 1, hh);
            R('#7dc06a', x + 1, WALL_H + 4 - hh / 2, 3, 1);
            down('#e8455e', x - 2, WALL_H + 9 - hh, 5, 5); R('#ffb0bd', x - 1, WALL_H + 9 - hh, 1, 1);
          }
          break;
        case 'feeder':
          R('#8a8fb8', 81, 0, 1, 10);
          R('#42263a', 77, 10, 9, 14); R('#e04a5a', 78, 11, 7, 12); R('#ff9aa6', 79, 12, 1, 9);
          R('#42263a', 74, 23, 15, 4); R('#ffd24a', 75, 24, 13, 2); for (const x of [76, 81, 86]) R('#e04a5a', x, 23, 1, 1);
          break;
        case 'hidey':
          R('#42263a', 3, 41, 26, 16); R('#c48a5a', 4, 42, 24, 14); up('#a8703f', 1, 34, 30, 8);
          E('#5a3a22', 16, 52, 6, 6); R('#c48a5a', 9, 56, 14, 1); R(T.floor, 4, 56, 24, 2);
          for (const x of [7, 25]) R('#a8703f', x, 43, 1, 12);
          break;
        case 'bottle':
          R('#42263a', 80, 8, 7, 22); R('#9fd0f0', 81, 9, 5, 20); R('#d6eefb', 82, 10, 1, 14);
          R('#b7bcc6', 82, 30, 2, 6); R('#8a8f99', 82, 35, 2, 1);
          break;
        case 'bowl':
          E('#42263a', 82, 58, 9, 3.5); E('#e0705a', 82, 57.5, 8, 2.6); E('#f6d36b', 82, 56.5, 6, 1.4); R('#6bb36b', 80, 55, 2, 1); R('#f0882f', 84, 55, 2, 1);
          break;
      }
    }
    for (const side of ['L', 'R']) if (F[side]) {
      const flipIt = mirrored(F[side], side);       // drawn for the other side: mirror the whole piece
      if (flipIt) { r.save(); r.translate(SW, 0); r.scale(-1, 1); }
      drawFurniture(r, F[side], side, T, shared ? '' : furnColor(state.pet, side));
      if (flipIt) r.restore();
    }

  }

  function render(now) {
    drawRoom();
    ctx.clearRect(0, 0, SW, SH);
    ctx.drawImage(room, 0, 0);
    const p = state.pet;
    if (!p) return;
    const y = SH - FH - 1, file = petFile(p), prefix = p.stage;
    if (action && now > action.until) {
      const done = action; action = null;
      if (done.onEnd) done.onEnd();
    }
    if (visit) { renderVisit(now, p, file, y); return; }
    updateTouch(now);
    if (action) {
      const t = Math.min(1, (now - action.start) / (action.until - action.start));
      let x = Math.round(petPos.x), yo = 0, flip = false, hide = false;
      if (action.path) ({ x = 32, y: yo = 0, flip = false, hide = false } = action.path(t));
      else if (action.at) ({ x, y: yo } = action.at);
      const py = y + Math.round(yo);
      if (!hide) drawFrame(ctx, file, action.anim, action.start, now, x, py, flip, action.frame);
      for (const k of [action.fx, action.front]) {
        if (!k) continue;
        if (action.mirror) { ctx.save(); ctx.translate(SW, 0); ctx.scale(-1, 1); drawFx(ctx, k, t, SW - FW - x, py, now); ctx.restore(); }
        else drawFx(ctx, k, t, x, py, now);
      }
    } else if (p.away) {
      drawPostcard(ctx, 42, 50);
    } else if (p.stage === 'egg') {
      drawSprite(file, 'egg_idle', now < wiggleUntil ? -now * 1.5 : 0, now, 32, y, false); // wiggles faster after a tap
    } else if (p.asleep) {
      const spot = sleepSpot(p) || { x: 32, y: 0 };    // curls up on a beanbag, in a nest, on the hoard…
      drawSprite(file, `${prefix}_sleep`, 0, now, spot.x, y + spot.y, false);
    } else {
      drawPetNow(now, file, prefix, y);
    }
    if (p.stage !== 'egg' && !p.away) drawToy();
    if (p.asleep && !action) { ctx.fillStyle = 'rgba(25, 20, 70, 0.45)'; ctx.fillRect(0, 0, SW, SH); }
  }

  function drawPostcard(c2d, x, y) {
    c2d.fillStyle = '#42263a'; c2d.fillRect(x - 1, y - 1, 14, 10);
    c2d.fillStyle = '#fffaf2'; c2d.fillRect(x, y, 12, 8);
    c2d.fillStyle = '#e0cfc0'; c2d.fillRect(x + 1, y + 1, 5, 1); c2d.fillRect(x + 1, y + 3, 4, 1); c2d.fillRect(x + 1, y + 5, 5, 1);
    c2d.fillStyle = '#f04262'; c2d.fillRect(x + 8, y + 2, 1, 1); c2d.fillRect(x + 10, y + 2, 1, 1); c2d.fillRect(x + 8, y + 3, 3, 1); c2d.fillRect(x + 9, y + 4, 1, 1);
  }

  function drawHeart(x, y) {
    ctx.fillStyle = '#f04262';
    for (const [dx, dy, w] of [[0, 0, 2], [3, 0, 2], [0, 1, 5], [1, 2, 3], [2, 3, 1]]) ctx.fillRect(x + dx, y + dy, w, 1);
  }

  // ---------- life events ----------
  function hatchNow(p) {
    p.stage = 'baby'; p.age = 0; p.growAge = 0; p.stageLen = stageLength('baby'); p.last = Date.now();
    p.name = p.name || spInfo(p.species).defaultName || DEFAULT_NAMES[p.species] || pick(NAMES);
    p.personality = p.personality || pick(Object.keys(PERSONALITIES));
    p.hatched = p.hatched || Date.now(); ensureTastes(p); p.certPending = true;
    hatching.delete(p.id);
    earn(5);
    note2book(p.species, p.coat);
    save(); syncUI();
  }
  function canHatch(p) {
    return isActive(p) && !document.hidden && sheetWrap.hidden && $('scanner').hidden && !visit && !announcing;
  }
  function startHatch(p) {
    hatching.add(p.id); delete p.ready;
    play('egg_hatch', 1900, {
      msg: 'Something is happening…',
      onEnd: () => {
        hatchNow(p);
        play('baby_happy', 1500, { msg: 'It hatched!' });
        openName(true);
      },
    });
  }

  // Some pets (the Phoenix) live a full life, turn scruffy for a couple of days, then burst into flame
  // and start again as a baby. Pets made in the editor can choose this too (species.rebirth).
  const REBIRTH = { phoenix: { adultDays: 10, fadeDays: 2 } };
  const rebirthOf = (sp) => spInfo(sp).rebirth || REBIRTH[sp] || null;
  function lifeCycle(p) {
    const rb = rebirthOf(p.species);
    if (!rb || !(p.stage === 'adult' || p.stage === 'scruffy')) return;
    if (!p.fading && p.age >= rb.adultDays * DAY) {
      p.fading = true; p.stage = 'scruffy'; p.age = 0;
      if (isActive(p)) play('scruffy_sad', 2600, { msg: `${p.name} is getting old and scruffy… something magical is coming.` });
      toast(`🪶 ${p.name} is getting old and scruffy. In 2 days, something magical will happen!`, 4500);
      save(); syncUI();
    } else if (p.fading && p.age >= rb.fadeDays * DAY) {
      reborn(p);
    }
  }
  function reborn(p) {
    Object.assign(p, { stage: 'baby', age: 0, growAge: 0, stageLen: stageLength('baby'), adultCoat: null, foods: {}, care: { sum: 0, time: 0 }, fading: false });
    p.rebirths = (p.rebirths || 0) + 1;
    p.stats = { hunger: 80, energy: 90, hygiene: 100, fun: 80 };
    const msg = `🔥 ${p.name} burst into flames… and was reborn as a baby!`;
    if (isActive(p)) play('baby_happy', 4200, { msg, front: 'rebirth' });
    toast(msg, 5000);
    earn(10, true); save(); syncUI();
  }

  // baby -> teen -> adult (or scruffy)
  function advance(p) {
    if (p.stage === 'baby') {
      p.stage = 'teen'; p.age = 0; p.stageLen = stageLength('teen');
      const msg = `${p.name} is growing up! Say hi to teen ${p.name}.`;
      if (isActive(p)) play('teen_happy', 2400, { msg, sfx: 'grow' });
      toast(`🌱 ${msg}`, 3500);
      save(); syncUI();
      return;
    }
    grow(p);
  }

  // Which coat food (if any) was fed on enough of the growing days? The most-fed one wins a tie.
  function rareFood(p, days) {
    const coats = SP()[p.species].coats, need = Math.max(1, Math.ceil(days * RARE_SHARE));
    let best = null, bestCount = 0;
    for (const [food, log] of Object.entries(p.foods || {})) {
      if (!Object.values(coats).some((c) => c.food === food)) continue;
      if ((log.d || []).length >= need && log.n > bestCount) { best = food; bestCount = log.n; }
    }
    return best;
  }

  function grow(p) {
    const sp = SP()[p.species];
    const avg = p.care.time ? p.care.sum / p.care.time : 0;
    p.stage = avg >= GOOD_CARE ? 'adult' : 'scruffy';
    p.age = 0;
    let msg;
    if (p.stage === 'adult') {
      const food = rareFood(p, Math.max(1, growDay(p)));
      let coatKey = food && Object.keys(sp.coats).find((k) => sp.coats[k].food === food);
      if (!coatKey && p.gift && p.gift.coat && sp.coats[p.gift.coat]) coatKey = p.gift.coat;   // a family coat from the pet who gave the egg
      if (coatKey) {
        p.adultCoat = coatKey; note2book(p.species, coatKey);
        const kind = sp.coats[coatKey].kind === 'signature' ? 'super rare' : 'rare';
        msg = `✨ ${p.name} grew up with a ${kind} ${sp.coats[coatKey].name} coat!`;
      } else {
        msg = `${p.name} grew up into a happy Adult!`;
      }
    } else {
      msg = `${p.name} grew up a little Scruffy. Lots of love will help!`;
    }
    earn(25, true);
    save();
    if (isActive(p)) play(`${p.stage}_happy`, 2800, { msg, sfx: 'grow' });
    toast(msg, 4500);
    syncUI();
  }

  // ---------- actions ----------
  const ACT_MS = { feed: 2400, bath: 3200, play: 3000, walk: 4400, trick: 2600, visit: 4000, pet: 1400 };
  function bump(changes) { const s = state.pet.stats; for (const k in changes) s[k] = clamp(s[k] + changes[k]); }

  function doAction(kind) {
    tick();
    const p = state.pet;
    if (kind === 'book') return openBook();
    if (!p || p.stage === 'egg' || hatching.has(p.id)) return;
    if (p.away) return openProfile();
    const s = p.stats, st = p.stage, n = p.name;
    if (quietLeft()) return say(`🤫 Shh… it's quiet time. ${n} is napping.`);
    if (kind === 'sleep') {
      const woken = p.asleep && s.energy < 90;
      p.asleep = !p.asleep; p.homework = 0;
      action = null; sfx(p.asleep ? 'night' : 'morning');
      if (woken) cheerUp(p, -(persona(p).wake || 12));
      say(p.asleep ? `Goodnight, ${n}.` : woken && persona(p).wake ? `😠 ${n} is grumpy about being woken up!` : woken ? `${n} yawns. Still a bit sleepy…` : `Good morning, ${n}!`);
      save(); syncUI(); return;
    }
    if (p.asleep) { say(`Shh… ${n} is sleeping. Wake them first.`); return; }
    if (kind === 'tricks') return openTricks();
    if (kind === 'visit') return openVisit();
    if (kind === 'feed') return openFood();
    const tired = () => say(`${n} is too tired. Try a nap.`);
    switch (kind) {
      case 'bath':
        bump({ hygiene: 100, fun: 4 }); cheerUp(p, 12); earn(2); jobDone('bath');
        play(`${st}_bath`, ACT_MS.bath, { msg: 'Squeaky clean!' }); break;
      case 'play':
        if (s.energy < 10) return tired();
        if (playmates().length && !playFetch) return openPlay();
        playFetch = false;
        bump({ fun: 25, energy: -8, hunger: -3, hygiene: -4 }); cheerUp(p, 12); earn(2); jobDone('play');
        play(`${st}_playful`, ACT_MS.play, { msg: (spInfo(p.species).play || {}).msg || 'Fetch! Again! Again!' }); break;
      case 'walk':
        if (s.energy < 15) return tired();
        bump({ fun: 15, energy: -12, hunger: -6, hygiene: -10 }); cheerUp(p, 10); befriend(p, 12); earn(2); jobDone('walk');
        play(`${st}_walk`, ACT_MS.walk, {
          msg: 'Out for a walk…',
          path: (t) => ({ x: Math.round(32 + 26 * Math.sin(t * Math.PI * 2)), flip: Math.cos(t * Math.PI * 2) < 0 }),
        }); break;
      case 'pet':
        bump({ fun: 3 + (persona(p).pet || 0) });
        play(`${st}_happy`, ACT_MS.pet, { msg: persona(p).pet ? `${n} snuggles right up to you 🤗` : `${n} loves that!` }); break;
    }
    save(); syncUI();
  }

  // Other pets in the house who are awake and hatched can play together.
  const playmates = () => state.pets.filter((q) => q !== state.pet && q.stage !== 'egg' && !q.asleep && !q.away);
  let playFetch = false;
  function openPlay() {
    const p = state.pet;
    const rows = playmates().map((q) => `<div class="row"><canvas width="32" height="32" data-mate="${q.id}"></canvas>
      <div class="grow"><strong>${esc(q.name)}</strong><div class="sub">${esc(STAGE_LABEL[q.stage])} ${esc(SP()[q.species].name)}</div></div>
      <button class="btn primary" data-with="${q.id}">Play</button></div>`).join('');
    const pl = spInfo(p.species).play || {};
    openSheet('Play', `<button class="btn" id="fetch">${esc(pl.label || '🎾 Play fetch')}</button><h3>Play with a housemate</h3>${rows}`, (b) => {
      b.querySelector('#fetch').onclick = () => { closeSheet(); playFetch = true; doAction('play'); };
      b.querySelectorAll('[data-mate]').forEach((c) => { const q = state.pets.find((x) => x.id === c.dataset.mate); thumb(c, petFile(q), `${q.stage}_idle`); });
      b.querySelectorAll('[data-with]').forEach((el) => { el.onclick = () => playTogether(el.dataset.with); });
    });
  }
  function playTogether(id) {
    const p = state.pet, q = state.pets.find((x) => x.id === id);
    closeSheet();
    if (!q) return;
    if (p.stats.energy < 8) return say(`${p.name} is too tired to play.`);
    for (const pet of [p, q]) for (const [k, v] of Object.entries({ fun: 22, energy: -6, hunger: -3, hygiene: -3 })) pet.stats[k] = clamp(pet.stats[k] + v);
    for (const pet of [p, q]) { befriend(pet, 25); cheerUp(pet, 12); }
    jobDone('play');
    const friend = { n: q.name, sp: q.species, c: coatOf(q), s: q.stage };
    startVisit(friend, { mate: q, mode: 'play' });
  }

  function doFeed(food) {
    const p = state.pet, F = FOODS[food], n = p.name;
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    if (p.stats.hunger >= 95 && !persona(p).neverFull) return say(`${n} is too full!`);
    ensureTastes(p);
    const yuck = p.tastes && p.tastes.dislikes === food, yum = p.tastes && p.tastes.likes === food;
    bump({ hunger: yuck ? Math.round(F.hunger * 0.8) : F.hunger, fun: yuck ? -3 : F.fun + (persona(p).food || 0) + (yum ? 4 : 0), hygiene: -3 }); earn(1);
    if (GROWING.includes(p.stage)) {
      const log = p.foods[food] || (p.foods[food] = { n: 0, d: [] });
      log.n++;
      const d = growDay(p);
      if (!log.d.includes(d)) log.d.push(d);
    }
    const fav = food === SP()[p.species].special;
    cheerUp(p, yuck ? (persona(p).neverFull ? -30 : -10) : fav ? 25 : yum ? 20 : 15);
    jobDone('feed');
    if (yuck) play(`${p.stage}_sad`, ACT_MS.feed, { msg: `Bleh! ${n} doesn't like ${plural(F.n.toLowerCase())} 😝` });
    else play(`${p.stage}_eat`, ACT_MS.feed, { msg: F.msg || (fav ? `${F.e} ${n}'s favorite!` : yum ? `${F.e} Yum! ${n} likes ${plural(F.n.toLowerCase())}` : `Nom nom ${F.e}`) });
    save(); syncUI();
  }

  function doTrick(key) {
    const p = state.pet, n = p.name, name = TRICKS[key];
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    const no = trickRefusal(p);
    if (no) return refuse(p, no);
    if (p.stats.energy < 5) return say(`${n} is too tired to practice.`);
    bump({ energy: -4 }); cheerUp(p, 3);
    const learned = p.tricks[key] >= 3;
    if (learned) {
      bump({ fun: 10 }); earn(3);
      play(`${p.stage}_trick_${key}`, ACT_MS.trick, { msg: `${name}! Ta-da!` });
    } else if (Math.random() < (persona(p).trick || 0.6)) {
      p.tricks[key]++;
      bump({ fun: 6 }); earn(2);
      const now = p.tricks[key] >= 3;
      play(`${p.stage}_trick_${key}`, ACT_MS.trick, { msg: now ? `${n} learned ${name}!` : `Getting it! (${p.tricks[key]}/3)` });
      if (now) toast(`🎉 ${n} learned ${name}!`, 3000);
    } else {
      play(`${p.stage}_sad`, 1600, { msg: 'Hmm… not quite. Try again!' });
    }
    save(); syncUI();
  }

  function doVisit(f) { startVisit(f, { mode: 'hang' }); }

  // ---------- phone extras (App Store / Google Play builds only) ----------
  // Reminders (local notifications, no server), the Home Screen widget, and on Android the wandering pet.
  const NP = () => (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.PufflingNative) || null;
  const LN = () => (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.LocalNotifications) || null;
  let nativeInfo = null;
  // When will this pet next be hungry or bored if nobody visits? A side-effect-free copy of simulate().
  function predict(p) {
    if (!p || p.stage === 'egg' || p.away) return { hungryAt: 0, boredAt: 0 };
    const s = Object.assign({}, p.stats), pr = persona(p).rate, step = 10 * MIN;
    let asleep = p.asleep, t = Date.now(), hungryAt = s.hunger < 30 ? t : 0, boredAt = s.fun < 30 && !asleep ? t : 0;
    for (let i = 0; i < 6 * 48 && !(hungryAt && boredAt); i++) {
      const r = asleep ? RATES.asleep : RATES.awake;
      for (const k in r) s[k] = clamp(s[k] + r[k] * (r[k] < 0 ? (pr[k] || 1) : 1) * step / HOUR);
      if (asleep && s.energy >= 100) asleep = false;
      if (!asleep && s.energy <= 0) asleep = true;
      t += step;
      if (!hungryAt && s.hunger < 30) hungryAt = t;
      if (!boredAt && !asleep && s.fun < 30) boredAt = t;
    }
    return { hungryAt, boredAt };
  }
  function petLine(p) {
    if (p.stage === 'egg') return 'Keep me warm! 🥚';
    if (p.away) return p.away.th ? 'Weekend sleepover 🎒' : 'Visiting Grandma 💌';
    const m = mood(p), f = feeling(p);
    if (f === 'grumpy') return 'Hmph! 😠';
    if (f === 'lonely') return 'I miss my friends 🥺';
    return { sleep: 'Zzz… 💤', hungry: "I'm hungry! 🍎", dirty: 'I need a bath! 🛁', sad: 'I miss you! 💛', playful: "Let's play! 🎾" }[m] || "I'm happy! 💛";
  }
  function spritePng(p, anim, n) {
    const file = petFile(p), img = sheet(file);
    if (!img) return '';
    const a = atlas.animations[resolveAnim(file, anim)];
    if (!a) return '';
    const c = document.createElement('canvas'); c.width = FW * n; c.height = FH;
    const x = c.getContext('2d'), mirror = walkFacesLeft(file, anim);  // the Android wanderer walks left to right
    for (let i = 0; i < n; i++) {
      x.save();
      if (mirror) { x.translate((i + 1) * FW, 0); x.scale(-1, 1); x.drawImage(img, (i % a.frames) * FW, a.row * FH, FW, FH, 0, 0, FW, FH); }
      else x.drawImage(img, (i % a.frames) * FW, a.row * FH, FW, FH, i * FW, 0, FW, FH);
      x.restore();
    }
    return c.toDataURL('image/png').split(',')[1];
  }
  let lastNativeSync = 0, lastNativeKey = '';
  function syncNative(force) {
    if (!NP() && !LN()) return;
    const now = Date.now();
    if (!force && now - lastNativeSync < 20000) return;
    lastNativeSync = now;
    const p = state.pet, np = NP();
    if (np && p) {
      const pr = predict(p), key = `${p.id}|${coatOf(p)}|${p.stage}`;
      const data = { name: p.stage === 'egg' ? eggLabel(p) : p.name, line: petLine(p), hungryAt: pr.hungryAt, boredAt: pr.boredAt };
      if (key !== lastNativeKey) {
        data.idle = spritePng(p, p.stage === 'egg' ? 'egg_idle' : `${p.stage}_idle`, 1);
        data.walk = p.stage === 'egg' ? data.idle : spritePng(p, `${p.stage}_walk`, 4);
        if (data.idle) lastNativeKey = key;
      }
      Promise.resolve(np.setPet(data)).catch(() => {});
    }
    scheduleReminders();
  }
  const REMIND_IDS = [4101, 4102, 4103];
  function daytime(t) {                 // never between 8 pm and 8:30 am
    const d = new Date(t);
    if (d.getHours() >= 20) { d.setDate(d.getDate() + 1); d.setHours(8, 30, 0, 0); } else if (d.getHours() < 8 || (d.getHours() === 8 && d.getMinutes() < 30)) d.setHours(8, 30, 0, 0);
    return +d;
  }
  async function scheduleReminders() {
    const ln = LN();
    if (!ln) return;
    try { await ln.cancel({ notifications: REMIND_IDS.map((id) => ({ id })) }); } catch (e) { /* nothing scheduled */ }
    if (!state.remind || classroomOn()) return;
    const list = [];
    state.pets.slice(0, REMIND_IDS.length).forEach((p, i) => {
      const pr = predict(p);
      const opts = [];
      if (pr.hungryAt) opts.push({ t: pr.hungryAt, body: `${p.name} is getting hungry! 🍎 Come feed them.` });
      if (pr.boredAt) opts.push({ t: pr.boredAt, body: `${p.name} misses you! 🎾 Come play.` });
      if (p.stage === 'egg') opts.push({ t: Date.now() + Math.max(0, EGG_MS - p.age) / (state.speed || 1), body: '🥚 Your egg is ready to hatch! Come watch it.' });
      opts.sort((a, b) => a.t - b.t);
      if (!opts.length) return;
      list.push({ id: REMIND_IDS[i], title: 'Pufflings', body: opts[0].body, schedule: { at: new Date(daytime(Math.max(opts[0].t, Date.now() + 15 * MIN))), allowWhileIdle: true } });
    });
    if (list.length) { try { await ln.schedule({ notifications: list }); } catch (e) { /* notifications off */ } }
  }
  function phoneSettings() {
    if (!NATIVE) return '';
    const ios = nativeInfo && nativeInfo.platform === 'ios';
    const wander = nativeInfo && nativeInfo.wander;
    const mins = state.wanderMin || 60;
    return `<h3>On this phone</h3>
      <div class="row"><div class="grow"><strong>🔔 Pet reminders</strong><div class="sub">A gentle note when a pet gets hungry or bored. Never at night (8 pm to 8:30 am).</div></div>
        <button class="btn ${state.remind ? 'on' : ''}" id="remindBtn">${state.remind ? 'On' : 'Off'}</button></div>
      ${wander ? `<div class="row"><div class="grow"><strong>🚶 Wandering pet</strong><div class="sub">Every so often your pet strolls across the screen to say hi, from 8 am to 8 pm. Tap it to visit.</div></div>
        <button class="btn ${state.wander ? 'on' : ''}" id="wanderBtn">${state.wander ? 'On' : 'Off'}</button></div>
        ${state.wander ? `<div class="seg">${[30, 60, 120].map((m) => `<button class="btn ${mins === m ? 'on' : ''}" data-wmin="${m}">Every ${m < 60 ? `${m} min` : m === 60 ? 'hour' : '2 hours'}</button>`).join('')}</div>
        <button class="btn" id="wanderNow">👀 Show me now</button>` : ''}` : ''}
      <p class="small">📱 <strong>Home Screen widget:</strong> long-press an empty spot on your Home Screen, tap ${ios ? '<strong>+</strong> (or Edit → Add Widget)' : '<strong>Widgets</strong>'}, and choose Pufflings.</p>`;
  }
  function bindPhoneSettings(b) {
    const rb = b.querySelector('#remindBtn');
    if (rb) rb.onclick = () => {
      if (state.remind) { state.remind = false; save(); scheduleReminders(); return openSettings(); }
      gate(async () => {
        try {
          const perm = await LN().requestPermissions();
          if (perm.display !== 'granted') { toast('Notifications are turned off for Pufflings in the phone settings.', 4000); return openSettings(); }
          state.remind = true; save(); await scheduleReminders(); toast('🔔 Reminders on!');
        } catch (e) { toast("Couldn't turn on reminders on this phone."); }
        openSettings();
      });
    };
    const wb = b.querySelector('#wanderBtn');
    if (wb) wb.onclick = () => {
      if (state.wander) { state.wander = false; save(); Promise.resolve(NP().setWander({ on: false })).catch(() => {}); return openSettings(); }
      gate(async () => {
        const inf = await NP().info();
        if (!inf.overlayAllowed) {
          return openSheet('Wandering pet', `<p class="small">To let your pet walk across the screen, Android needs a grown-up to allow <strong>Display over other apps</strong> for Pufflings.</p>
            <ol class="small"><li>Tap the button below.</li><li>Find Pufflings and switch it on.</li><li>Come back and turn on the wandering pet again.</li></ol>
            <button class="btn primary" id="ovGo">Open phone settings</button>`, (bb) => { bb.querySelector('#ovGo').onclick = () => { NP().openOverlaySettings(); closeSheet(); }; });
        }
        state.wander = true; state.wanderMin = state.wanderMin || 60; save(); syncNative(true);
        await NP().setWander({ on: true, minutes: state.wanderMin, now: true });
        closeSheet(); toast(`🚶 ${state.pet ? state.pet.name : 'Your pet'} will wander by now and then!`, 3500);
      });
    };
    b.querySelectorAll('[data-wmin]').forEach((el) => { el.onclick = () => {
      state.wanderMin = +el.dataset.wmin; save(); Promise.resolve(NP().setWander({ on: true, minutes: state.wanderMin })).catch(() => {}); openSettings();
    }; });
    const wn = b.querySelector('#wanderNow');
    if (wn) wn.onclick = () => { syncNative(true); Promise.resolve(NP().setWander({ on: true, minutes: state.wanderMin || 60, now: true })).catch(() => {}); closeSheet(); };
  }

  // ---------- computer job ----------
  // The pet does a little job at a laptop and earns coins. If a grown-up has allowed reward videos (and an ad
  // provider is installed, which only the app store builds can have), a short kid-safe video at the end pays more.
  // Videos are never forced: skipping one still pays, members never see them, and there are only a few jobs a day.
  const ADS = Object.assign({ provider: null, perDay: 3, reward: 15, noAdReward: 5, maxSeconds: 30 }, CFG0.ads || {});
  function adProvider() {
    const a = window.PufflingAds;
    try { return a && a.available && a.available() ? a : null; } catch { return null; }
  }
  function workLeft() {
    const today = new Date().toDateString();
    if (!state.workDay || state.workDay.d !== today) state.workDay = { d: today, n: 0 };
    return 1;   // no daily limit on jobs or homework any more; workDay.n still counts them, for the video limit
  }
  function askAds(then) {
    gate(() => openSheet('Reward videos', `
      <p class="small">When your child's pet works on the computer, Pufflings can show one short video (${ADS.maxSeconds} seconds or less) from a kid-safe ad network, then give ${ADS.reward} coins instead of ${ADS.noAdReward}.</p>
      <ul class="small"><li>Always optional: kids can skip, and still get coins.</li><li>No personal information is collected or shared.</li><li>Members never see videos.</li></ul>
      <p class="small">You can change this any time in ⚙️ Settings.</p>
      <div class="seg"><button class="btn primary" id="adsYes">Allow videos</button><button class="btn" id="adsNo">No thanks</button></div>`, (b) => {
      b.querySelector('#adsYes').onclick = () => { state.adsOk = true; save(); closeSheet(); if (then) then(); };
      b.querySelector('#adsNo').onclick = () => { state.adsOk = false; save(); closeSheet(); if (then) then(); };
    }));
  }
  function doWork() {
    const p = state.pet, n = p.name;
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    if (!workLeft()) return say(`${n} is done working for today. More jobs tomorrow!`);
    if (p.stats.energy < 8) return say(`${n} is too tired to work.`);
    const ads = !isMember() && adProvider();
    if (ads && state.adsOk == null) return askAds(doWork);   // a grown-up decides once
    const video = !!ads && state.adsOk === true;
    state.workDay.n++;
    bump({ energy: -6 });
    const pay = (coins, msg) => {
      earn(coins, true); bump({ fun: 8 }); save(); syncUI(); toast(msg, 3500);
      play(`${p.stage}_happy`, 2400, { msg: `${n} earned ${coins} coins!`, fx: 'coins' });
    };
    const base = isMember() ? ADS.reward : ADS.noAdReward;
    play(`${p.stage}_idle`, video ? 4000 : 8000, { msg: `${n} is working on the computer… tap tap tap`, at: { x: 18, y: 0 }, front: 'laptop', onEnd: () => {
      if (!video) return pay(base, `💻 Job done! +${base} coins${isMember() ? ' (member bonus)' : ''}`);
      say('Break time! Here is a short video…', 2500);
      Promise.resolve().then(() => ads.show({ maxSeconds: ADS.maxSeconds }))
        .then((r) => (r && r.completed ? pay(ADS.reward, `📺 Thanks for watching! +${ADS.reward} coins`) : pay(base, `💻 Job done! +${base} coins`)))
        .catch(() => pay(base, `💻 Job done! +${base} coins`));
    } });
    save(); syncUI();
  }

  // ---------- sheets ----------
  const sheetWrap = $('sheetWrap');
  let sheetLocked = false;
  function openSheet(title, html, bind, locked = false) {
    $('sheetTitle').textContent = title;
    $('sheetBody').innerHTML = html;
    $('closeSheet').hidden = locked;
    sheetLocked = locked;
    sheetWrap.hidden = false;
    if (bind) bind($('sheetBody'));
  }
  function closeSheet() { sheetWrap.hidden = true; sheetLocked = false; }
  $('closeSheet').onclick = closeSheet;
  sheetWrap.addEventListener('click', (e) => { if (e.target === sheetWrap && !sheetLocked) closeSheet(); });

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // Draw one sprite frame into a small canvas; `silhouette` hides undiscovered coats.
  function thumb(c, file, anim, silhouette) {
    const draw = () => {
      const x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      x.clearRect(0, 0, FW, FH);
      if (!drawFrame(x, file, anim, 0, 0, 0, 0, false)) return false;
      if (silhouette) { x.globalCompositeOperation = 'source-in'; x.fillStyle = 'rgba(120,100,115,.35)'; x.fillRect(0, 0, FW, FH); x.globalCompositeOperation = 'source-over'; }
      return true;
    };
    if (!draw()) { const i = sheets[file]; if (i) i.addEventListener('load', draw, { once: true }); }
  }

  // Pets are grouped into categories (pets.json "categories"), so new groups can be added over time.
  // The owner pass (a code made on the admin page) can hatch any seasonal or secret pet, anytime.
  const isOwner = () => (!!(state.owner && state.owner.id) || isAdmin()) && !viewAs();   // viewing as another plan hides owner extras too
  const isAdmin = () => !!(state.admin && state.admin.id);
  function ownerEggs() {
    if (!isOwner()) return '';
    const keys = Object.keys(SP()).filter((k) => ['seasonal', 'secret'].includes(SP()[k].group));
    if (!keys.length) return '';
    const cell = (k) => `<button class="egg-pick seasonal" data-owner="${k}"><canvas width="32" height="32" data-egg="${k}"></canvas><span>${esc(SP()[k].name)}</span><em>${SP()[k].group === 'secret' ? '🤫 Secret' : '🔑'}</em></button>`;
    return `<h3>🔑 Owner eggs · any time</h3><div class="egg-grid">${keys.map(cell).join('')}</div>`;
  }
  function classEggs() {
    if (!isClassroom()) return '';
    return `<h3>🍎 Classroom pets</h3><p class="small">Only for classrooms!</p><div class="egg-grid">${CLASS_EGGS().map((k) => `<button class="egg-pick seasonal" data-sp="${k}"><canvas width="32" height="32" data-egg="${k}"></canvas><span>${esc(SP()[k].name)}</span><em>🍎</em></button>`).join('')}</div>`;
  }
  function openEggPicker(first) {
    const cats = atlas.categories || { all: 'Pets' };
    if (!state.seenSeasons) state.seenSeasons = {};
    activeSeasons().forEach((x) => { if (!state.seenSeasons[x.key]) state.seenSeasons[x.key] = Date.now(); });   // they're seeing the eggs right here
    const seasonal = activeSeasons().map((s) => {
      const open = seasonOpen(s), freeUsed = state.seasonFree[s.key];
      const cells = s.eggs.map((k) => {
        const tag = open ? '' : !freeUsed ? '<em>Free pick!</em>' : freeUsed === k ? '<em>Yours</em>' : '<em>👑 Members</em>';
        return `<button class="egg-pick seasonal" data-season="${s.key}" data-seasonsp="${k}"><canvas width="32" height="32" data-egg="${k}"></canvas><span>${esc(SP()[k].name)}</span>${tag}</button>`;
      }).join('');
      return `<h3>${s.e} ${esc(s.n)} eggs · until ${s.end.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</h3>
        <p class="small">${open ? 'You can hatch every egg this season.' : freeUsed ? 'You picked your free egg this season. Members can hatch them all.' : 'Pick one seasonal egg for free!'}</p>
        <div class="egg-grid">${cells}</div>`;
    }).join('');
    const gifts = state.eggGifts.map((g, i) => `<button class="egg-pick" data-gift="${i}"><canvas width="32" height="32" data-egg="${g.sp}"></canvas><span>${esc(SP()[g.sp].name)}</span><em>🎁 Gift</em></button>`).join('');
    const groups = Object.entries(cats).filter(([g]) => !SPECIAL_GROUPS.includes(g)).map(([g, label]) => {
      const keys = Object.keys(SP()).filter((k) => (SP()[k].group || 'all') === g);
      if (!keys.length) return '';
      const cells = keys.map((k) => `<button class="egg-pick" data-sp="${k}"><canvas width="32" height="32" data-egg="${k}"></canvas><span>${esc(SP()[k].name)}</span></button>`).join('');
      return `<h3>${esc(label)}</h3><div class="egg-grid">${cells}</div>`;
    }).join('');
    const adding = state.pets.length > 0;
    openSheet(first ? 'Choose your egg' : adding ? 'A new room, a new egg' : 'Choose a new egg', `
      <p class="small">${adding ? 'Your new pet gets its own room in the house. ' : ''}Each egg hatches into a different pet. Its color is a surprise!</p>
      <div class="seg"><button class="btn" id="eggRedeem">🔑 Redeem a code</button><button class="btn" id="eggScan">📷 Scan a QR code</button></div>
      ${gifts ? `<h3>🎁 Egg gifts for you</h3><div class="egg-grid">${gifts}</div>` : ''}${ownerEggs()}${classEggs()}${seasonal}
      <button class="btn" data-sp="mystery">🎲 Mystery egg: let it be a surprise!</button>
      <button class="btn" id="addMade">🎨 Add a pet you made</button>${groups}`, (b) => {
      b.querySelector('#addMade').onclick = openMadeImport;
      b.querySelector('#eggScan').onclick = openScanner;
      b.querySelector('#eggRedeem').onclick = () => openSheet('🔑 Redeem a code', `<p class="small">Got a gift, a secret pet or a membership code? Paste it here, or scan its QR code.</p>
        <textarea class="field" id="code" placeholder="Paste a code or link" autocomplete="off"></textarea>
        <div class="seg"><button class="btn primary" id="redeem">Redeem</button><button class="btn" id="scanRedeem">📷 Scan</button></div>
        <button class="btn" id="backEggs">← Back to the eggs</button>`, (b2) => {
        b2.querySelector('#redeem').onclick = () => redeem(b2.querySelector('#code').value);
        b2.querySelector('#scanRedeem').onclick = openScanner;
        b2.querySelector('#backEggs').onclick = () => openEggPicker(first);
      });
      const add = (e) => { state.pets.push(e); state.active = state.pets.length - 1; action = null; save(); closeSheet(); syncUI(); };
      b.querySelectorAll('[data-owner]').forEach((el) => { el.onclick = () => {
        const k = el.dataset.owner; add(newEgg(k)); say(`🔑 A ${SP()[k].name} egg! Keep it warm.`, 3000);
      }; });
      b.querySelectorAll('[data-gift]').forEach((el) => { el.onclick = () => {
        const g = state.eggGifts.splice(+el.dataset.gift, 1)[0], e = newEgg(g.sp);
        e.gift = { from: 'Pufflings', coat: null }; add(e); say(`🎁 A ${SP()[g.sp].name} egg! Keep it warm.`, 3000);
      }; });
      b.querySelectorAll('[data-seasonsp]').forEach((el) => { el.onclick = () => {
        const s = activeSeasons().find((x) => x.key === el.dataset.season), k = el.dataset.seasonsp;
        if (!s) return;
        if (!seasonOpen(s)) {
          const used = state.seasonFree[s.key];
          if (used && used !== k) return toast(`👑 You already picked your free ${s.n} egg. Members can hatch them all. Ask a grown-up!`, 4000);
          state.seasonFree[s.key] = k;
        }
        add(newEgg(k)); say(`${s.e} A ${SP()[k].name} egg! Keep it warm.`, 3000);
      }; });
      b.querySelectorAll('[data-egg]').forEach((c) => thumb(c, coatFile(c.dataset.egg, normalCoats(c.dataset.egg)[0]), 'egg_idle'));
      b.querySelectorAll('button[data-sp]').forEach((el) => {
        el.onclick = () => {
          const mystery = el.dataset.sp === 'mystery', sp = mystery ? pickMystery() : el.dataset.sp;
          const e = newEgg(sp); if (mystery) e.mystery = true;
          state.pets.push(e); state.active = state.pets.length - 1; action = null;
          save(); closeSheet(); syncUI(); say(mystery ? 'A mystery egg! Who could be inside?' : `A ${SP()[sp].name} egg! Keep it warm.`, 3000);
        };
      });
    }, first);
  }

  const canAddRoom = () => state.pets.filter((q) => !q.guest).length < maxRooms();
  function needsCare(p) {
    if (p.stage === 'egg') return !!p.ready;
    if (p.away) return false;
    return ['hungry', 'dirty', 'sad'].includes(mood(p));
  }
  function switchTo(i) {
    if (i === state.active || !state.pets[i]) return;
    endVisit(true);
    tick(); state.active = i; action = null; wiggleUntil = 0; roomKey = ''; resetTouch();
    save(); syncUI(); closeSheet();
    const p = state.pet;
    say(p.stage === 'egg' ? `${eggLabel(p)}'s room` : `${p.name}'s room`, 1800);
    showCertIfPending(p);
  }
  function showCertIfPending(p) {
    if (!p || !p.certPending || p.stage === 'egg') return;
    delete p.certPending; save();
    setTimeout(() => openCertificate(p, true), 250);
  }

  // A dollhouse: two rooms per floor, a new floor whenever it fills up.
  const RW = 48, RH = 36, WALL = 2, ROOF = 24;
  let houseLoop = 0;
  function openHouse() {
    const n = state.pets.length, slots = n + (canAddRoom() ? 1 : 0), floors = Math.max(1, Math.ceil(slots / 2));
    const W = WALL * 3 + RW * 2 + 12, H = ROOF + floors * (RH + WALL) + WALL + 6;
    openSheet(state.houseName ? `🏡 ${state.houseName}` : 'Your house', `
      <p class="small">Every pet has its own room. Tap a room to go there.</p>
      <div class="house-wrap"><canvas id="house" width="${W}" height="${H}" class="house" aria-label="Your house"></canvas><div id="houseTags"></div></div>
      ${canAddRoom() ? `<button class="btn primary" id="addRoom">➕ Add a room (${n} of ${maxRooms()})</button>` : `<p class="small center">Your house is full: ${maxRooms()} rooms! A grown-up pet can retire to the Meadow to make room.${maxRooms() < MAX_ROOMS ? ` Grown-ups can add rooms (up to ${MAX_ROOMS}) with a membership or a room pack.` : ''}</p>`}
      <button class="btn" id="toMeadow">🌼 The Meadow${state.meadow.length ? ` (${state.meadow.length})` : ''}</button>`, (b) => {
      b.querySelector('#toMeadow').onclick = openMeadow;
      const c = b.querySelector('#house'), x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      const cell = (i) => {
        const floor = Math.floor(i / 2), col = i % 2;
        return { x: 6 + WALL + col * (RW + WALL), y: H - 6 - (floor + 1) * (RH + WALL) };
      };
      // each room's corner: a status dot (green fine, yellow could use care, red needs care) and how the pet feels
      let tagsAt = 0, tagsHtml = '';
      const tags = (now) => {
        if (now - tagsAt < 1000) return;
        tagsAt = now;
        const html = state.pets.map((p, i) => {
          const { x: cx, y: cy } = cell(i), pos = `left:${(cx + 2) / W * 100}%;top:${(cy + 2) / H * 100}%`;
          if (p.stage === 'egg') return `<span class="room-tag" style="${pos}">🥚</span>`;
          if (p.away) return `<span class="room-tag" style="${pos}">${p.away.th ? '🎒' : '🧳'}</span>`;
          const f = feeling(p, true), low = Math.min(p.stats.hunger, p.stats.energy, p.stats.hygiene, p.stats.fun);
          const dot = needsCare(p) || FEELINGS[f].no ? 'bad' : low < 50 || ['bored', 'lonely', 'okay'].includes(f) ? 'meh' : 'good';
          return `<span class="room-tag" style="${pos}" title="${esc(p.name)}: ${FEELINGS[f].n}"><i class="dot ${dot}"></i>${FEELINGS[f].e}</span>`;
        }).join('');
        if (html !== tagsHtml) { tagsHtml = html; b.querySelector('#houseTags').innerHTML = html; }
      };
      const draw = (now) => {
        if (sheetWrap.hidden || !document.body.contains(c)) { houseLoop = 0; return; }
        tags(now);
        x.clearRect(0, 0, W, H);
        const top = H - 6 - floors * (RH + WALL) - WALL;
        // roof + chimney
        x.fillStyle = '#7a4e44'; x.fillRect(W - 30, top - ROOF + 4, 7, 14);
        for (let r = 0; r < ROOF; r++) {
          const inset = Math.round((ROOF - r) * ((W / 2 - 4) / ROOF));
          x.fillStyle = r % 4 === 0 ? '#9c5f4f' : '#b8705c';
          x.fillRect(inset, top - ROOF + r, W - inset * 2, 1);
        }
        // walls
        x.fillStyle = '#c98b6b'; x.fillRect(6, top, W - 12, H - 6 - top);
        x.fillStyle = '#8fbf6a'; x.fillRect(0, H - 6, W, 6);
        for (let i = 0; i < floors * 2; i++) {
          const { x: cx, y: cy } = cell(i), p = state.pets[i];
          if (p) {
            const T = themeOf(p);
            x.fillStyle = T.wall; x.fillRect(cx, cy, RW, RH);
            x.fillStyle = T.stripe; for (let k = 2; k < RW; k += 5) x.fillRect(cx + k, cy, 2, RH - 9);
            x.fillStyle = T.floor; x.fillRect(cx, cy + RH - 7, RW, 7);
            x.fillStyle = T.rug; x.fillRect(cx + 10, cy + RH - 4, RW - 20, 2);
            const anim = p.stage === 'egg' ? 'egg_idle' : p.asleep ? `${p.stage}_sleep` : `${p.stage}_${mood(p)}`;
            if (p.away) drawPostcard(x, cx + 18, cy + RH - 16);
            else if (onHomework(p)) {      // at a little desk, pencil going
              drawFrame(x, petFile(p), `${p.stage}_idle`, i * 300, now, cx + 8, cy + RH - FH - 8, false);
              const O = '#42263a', dx = cx + 6, dy = cy + RH - 13;
              x.fillStyle = O; x.fillRect(dx, dy, 36, 3); x.fillRect(dx + 2, dy + 3, 2, 8); x.fillRect(dx + 32, dy + 3, 2, 8);
              x.fillStyle = '#c48a5a'; x.fillRect(dx + 1, dy + 1, 34, 1);
              x.fillStyle = '#ffffff'; x.fillRect(dx + 12, dy - 2, 9, 2);
              x.fillStyle = '#ffd24a'; x.fillRect(dx + 16 + Math.round(Math.sin(now / 120 + i) * 2), dy - 4, 1, 3);
            } else drawFrame(x, petFile(p), anim, i * 300, now, cx + 8, cy + RH - FH - 1, false);
            if (p.asleep) { x.fillStyle = 'rgba(25,20,70,.4)'; x.fillRect(cx, cy, RW, RH); }
            if (i === state.active) { x.strokeStyle = '#ffd24a'; x.lineWidth = 1; x.strokeRect(cx + 0.5, cy + 0.5, RW - 1, RH - 1); }
          } else if (i === n && canAddRoom()) {
            x.fillStyle = '#e8c3ab'; x.fillRect(cx, cy, RW, RH);
            x.fillStyle = '#fff6ee';
            x.fillRect(cx + RW / 2 - 1, cy + RH / 2 - 7, 3, 14); x.fillRect(cx + RW / 2 - 7, cy + RH / 2 - 1, 14, 3);
          } else {
            x.fillStyle = '#b9785b'; x.fillRect(cx, cy, RW, RH);
          }
        }
        houseLoop = requestAnimationFrame(draw);
      };
      if (!houseLoop) houseLoop = requestAnimationFrame(draw);
      c.onclick = (e) => {
        const r = c.getBoundingClientRect(), px = (e.clientX - r.left) * (W / r.width), py = (e.clientY - r.top) * (H / r.height);
        for (let i = 0; i < slots; i++) {
          const { x: cx, y: cy } = cell(i);
          if (px >= cx && px < cx + RW && py >= cy && py < cy + RH) {
            if (i < n) { if (pr) closePlayroom(); closeSheet(); switchTo(i); } else openEggPicker(false);   // tapping a room leaves the playroom too
            return;
          }
        }
      };
      const add = b.querySelector('#addRoom'); if (add) add.onclick = () => openEggPicker(false);
    });
  }

  function openName(first) {
    const p = state.pet;
    openSheet(first ? `Your ${SP()[p.species].name} hatched!` : 'Rename your pet', `
      <p class="small">${first ? 'What will you call them?' : ''}</p>
      <input class="field" id="nameIn" maxlength="16" value="${esc(p.name)}" autocomplete="off">
      <button class="btn primary" id="nameOk">${first ? 'Say hello' : 'Save'}</button>`, (b) => {
      const go = () => {
        const v = b.querySelector('#nameIn').value.trim().slice(0, 16);
        if (v) p.name = v;
        save(); syncUI(); closeSheet();
        if (first || p.certPending) showCertIfPending(p);
      };
      b.querySelector('#nameOk').onclick = go;
      b.querySelector('#nameIn').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    });
  }

  function openFood() {
    ensureTastes(state.pet);
    const p = state.pet, special = SP()[p.species].special;
    const list = [...MENU, special];
    const growing = GROWING.includes(p.stage), day = growing ? growDay(p) : 0;
    const rows = list.map((k) => {
      const F = FOODS[k], log = (p.foods || {})[k], today = growing && log && log.d.includes(day);
      const t = p.tastes || {};
      return `<button class="food" data-food="${k}"><span class="fe">${F.e}</span><span class="grow"><strong>${F.n}</strong>${!helpers() ? '' : k === special ? ` <span class="tag">favorite</span>` : t.likes === k ? ' <span class="tag">likes</span>' : t.dislikes === k ? ' <span class="tag no">yuck</span>' : ''}
        ${growing && k !== 'apple' && helpers() ? `<span class="sub">${log ? `Fed on ${log.d.length} of ${day + 1} days` : 'Not tried yet'}${today ? ' · ✓ today' : ''}</span>` : ''}</span></button>`;
    }).join('');
    openSheet('Feed', `${growing && helpers() ? `<p class="small">Growing-up day ${day + 1}. Some foods change the color your pet grows into… if you feed them almost every day until they're grown.</p>` : ''}${rows}`, (b) => {
      b.querySelectorAll('[data-food]').forEach((el) => { el.onclick = () => offerFood(el.dataset.food); });
    });
  }

  // Everything a pet does on its own when bored, it can also show off when you ask.
  function petSkills(p) {
    const swap = spInfo(p.species).swap || {};
    const keys = [...speciesActs(p.species), ...persona(p).acts.map((a) => swap[a] || a)];
    return [...new Set(keys)].filter((k) => ACTS[k] && !['sleep', 'hungry'].includes(ACTS[k].anim));
  }
  function skillName(k) {
    let t = ACTS[k].t('\u0001').replace(/^\u0001\s*/, '').split(/\.\s/)[0];
    t = t.replace(/^(is|has)\s+/, '').replace(/^the zoomies/, 'Zoomies').replace(/!$/, '');
    return t.charAt(0).toUpperCase() + t.slice(1);
  }
  function doSkill(k) {
    const p = state.pet, a = ACTS[k];
    closeSheet();
    if (!p || !a || p.stage === 'egg') return;
    if (p.asleep) return say(`Shh… ${p.name} is sleeping.`);
    const no = trickRefusal(p);
    if (no) return refuse(p, no);
    if (p.stats.energy < 5) return say(`${p.name} is too tired to show off. Try a nap.`);
    stopWalking(); resetTouch();
    bump({ energy: -3, fun: 5 }); cheerUp(p, 2); earn(1);
    const lonely = feeling(p) === 'lonely';
    play(`${p.stage}_${a.anim}`, a.ms, { msg: lonely ? `${a.t(p.name)} …wishing a friend could see 🥺` : `✨ ${a.t(p.name)}`, path: a.path, at: a.at, fx: a.fx || 'sparkles', front: a.front, frame: a.frame });
    save(); syncUI();
  }
  function openFeel() {
    const p = state.pet;
    if (!p || p.stage === 'egg') return;
    tick();
    const f = feeling(p), F = feelOf(p), per = persona(p), fix = feelFix(p, f);
    const bar = (lbl, v) => `<div class="stat"><label>${lbl}</label><div class="bar"><span style="width:${Math.max(3, v)}%;background:${v < 30 ? 'var(--bad)' : v < 55 ? 'var(--warn)' : 'var(--good)'}"></span></div></div>`;
    const traits = [per.cranky ? `gets grumpy fast when ${NEED_WORDS[per.cranky]}` : '', per.lone > 1 ? 'gets lonely faster' : per.lone < 1 ? 'hardly ever gets lonely' : '',
      per.calm < 1 ? "doesn't get grumpy easily" : '', per.wake ? 'hates being woken up' : '', per.social ? 'visits with friends cheer them up most' : '', per.neverFull ? 'never too full for a snack, but a food they dislike makes them really grumpy' : ''].filter(Boolean);
    openSheet(`How ${p.name} feels`, `<p class="feel-big">${FEELINGS[f].e}<strong>${FEELINGS[f].n}</strong></p>
      ${fix ? `<p class="center">${esc(fix)}</p>` : ''}
      <div class="stats">${bar('😊 Cheer', F.cheer)}${bar('💞 Friends', F.friends)}</div>
      <p class="small">${per.e} <strong>${per.n}</strong>${traits.length ? `: ${traits.join(', ')}.` : '.'} ${hasHousemate(p) ? 'Having a housemate keeps loneliness away.' : ''}</p>
      <p class="small">Cheer drops when ${esc(p.name)} is hungry, tired, dirty or bored, and comes back once they're cared for. Snacks, baths and play help fast. Grumpy or super hungry pets say no to tricks.</p>
      <p class="small">Friends drops slowly over time. Visits, playdates, playing together, walks and cuddles fill it back up.</p>`);
  }
  $('feelChip').onclick = openFeel;
  function openTricks() {
    const p = state.pet, f = feeling(p), no = FEELINGS[f].no;
    const banner = f === 'lonely' ? `<p class="feel-banner">🥺 ${esc(p.name)} will do tricks, but would love a friend to watch. ${esc(feelFix(p, f))}</p>` : '';
    const skills = petSkills(p).map((k) => `<div class="row"><div class="grow"><div><strong>${esc(skillName(k))}</strong></div><div class="sub">Knows it already</div></div>
        <button class="btn primary" data-skill="${k}">Show off</button></div>`).join('');
    const rows = Object.entries(TRICKS).map(([k, name]) => {
      const lvl = Math.min(p.tricks[k], 3), learned = lvl >= 3;
      return `<div class="row"><div class="grow"><div><strong>${name}</strong></div>
        <div class="sub dots">${'●'.repeat(lvl)}${'○'.repeat(3 - lvl)} ${learned ? 'Learned' : 'Practicing'}</div></div>
        <button class="btn ${learned ? '' : 'primary'}" data-trick="${k}">${learned ? 'Perform' : 'Practice'}</button></div>`;
    }).join('');
    const left = workLeft(), vids = !isMember() && adProvider() && state.adsOk === true;
    const pays = isMember() ? `Earns ${ADS.reward} coins` : vids ? `Earns ${ADS.noAdReward} coins, or ${ADS.reward} after a short video` : `Earns ${ADS.noAdReward} coins`;
    const hw = classroomOn();
    const work = hw ? `<div class="row work"><span class="fe">📚</span><div class="grow"><div><strong>Homework</strong></div>
      <div class="sub">${onHomework(p) ? `Studying now: ${Math.ceil((p.homework - Date.now()) / MIN)} min left` : `Up to 30 minutes of study · earns ${isMember() ? ADS.reward : ADS.noAdReward} coins`}</div></div>
      <button class="btn primary" data-work ${p.asleep || onHomework(p) ? 'disabled' : ''}>Start</button></div>`
      : `<div class="row work"><span class="fe">💻</span><div class="grow"><div><strong>Work on the computer</strong></div>
      <div class="sub">${pays} · as often as you like${left ? '' : ''}</div></div>
      <button class="btn primary" data-work ${left && !p.asleep ? '' : 'disabled'}>Work</button></div>`;
    openSheet('Tricks', `${banner}<h3>✨ Show off</h3><p class="small">Things ${esc(p.name)} already knows how to do. Pick one!</p>${skills}
      <h3>⭐ Learn tricks</h3><p class="small">Practice a trick 3 times to learn it. Practicing uses a little energy.</p>${rows}<h3>${hw ? '📚 Homework' : '💻 Earn coins'}</h3>${work}`, (b) => {
      b.querySelector('[data-work]').onclick = hw ? doHomework : doWork;
      b.querySelectorAll('[data-trick]').forEach((el) => { el.onclick = () => doTrick(el.dataset.trick); });
      b.querySelectorAll('[data-skill]').forEach((el) => { el.onclick = () => doSkill(el.dataset.skill); });
    });
  }

  // Seasonal pets are a surprise: they only show up in the book once you've hatched (or been given) one.
  function hadSpecies(k) {
    return Object.keys(state.book).some((x) => x.startsWith(`${k}:`)) || state.pets.some((q) => q.species === k)
      || (state.meadow || []).some((q) => q.species === k);
  }
  const SPECIAL_GROUPS = ['seasonal', 'secret', 'visiting', 'classroom'];
  // Classroom pets hatch only with the Classroom membership. The Bookworm (a September pet) is a classroom pet all year.
  const CLASS_EGGS = () => [...Object.keys(SP()).filter((k) => SP()[k].group === 'classroom'), 'bookworm'].filter((k) => SP()[k]);
  const inBook = (k) => !SPECIAL_GROUPS.includes(SP()[k].group) || hadSpecies(k) || (SP()[k].group === 'classroom' && isClassroom());
  function openBook() {
    const html = Object.entries(SP()).filter(([k]) => inBook(k)).map(([k, sp]) => {
      const cells = Object.entries(sp.coats).map(([ck, c]) => {
        const got = state.book[`${k}:${ck}`];
        const clue = c.food ? FOODS[c.food].e : '';
        return `<div class="coat ${c.kind} ${got ? 'tappable' : ''}" ${got ? `data-card="${k}:${ck}" role="button" tabindex="0"` : ''}><canvas width="32" height="32" data-file="${c.file}" data-got="${got ? 1 : 0}"></canvas>
          <span>${got ? esc(c.name) : '???'}</span>${!got && clue && helpers() ? `<span class="clue">${clue}</span>` : ''}</div>`;
      }).join('');
      return `<h3>${esc(sp.name)}</h3><div class="coats">${cells}</div>`;
    }).join('');
    const shown = Object.keys(SP()).filter(inBook);
    const total = shown.reduce((a, k) => a + Object.keys(SP()[k].coats).length, 0);
    const found = Object.keys(state.book).filter((x) => shown.includes(x.split(':')[0])).length;
    openSheet('Pet book', `<p class="small">${found} of ${total} coats discovered. Tap one you've found to see its certificate 📜. 🎁 Seasonal pets appear here once you hatch one. ${helpers() ? 'The emoji under a mystery coat is a clue: feed that food almost every day while your pet is growing up.' : 'Some coats come from feeding a certain food almost every day while your pet grows up. (Turn on helpers in Settings for clues.)'}</p>${html}`, (b) => {
      b.querySelectorAll('[data-file]').forEach((c) => thumb(c, c.dataset.file, 'adult_idle', c.dataset.got !== '1'));
      b.querySelectorAll('[data-card]').forEach((el) => {
        const [k, ck] = el.dataset.card.split(':');
        el.onclick = () => openBookCard(k, ck);
        el.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openBookCard(k, ck); } };
      });
    });
  }

  function openVisit() {
    const rows = state.friends.map((f, i) => `<div class="row"><canvas width="32" height="32" data-thumb="${i}"></canvas>
      <div class="grow"><strong>${esc(f.n)}</strong><div class="sub">${esc(STAGE_LABEL[f.s] || '')} ${esc((SP()[f.sp] || {}).name || '')}${f.h ? ` · ❤️ ${f.h}` : ''}</div></div>
      <button class="btn primary" data-visit="${i}">Visit</button></div>`).join('');
    const meadowRows = state.meadow.map((m, i) => `<div class="row"><canvas width="32" height="32" data-mthumb="${i}"></canvas>
      <div class="grow"><strong>${esc(m.name)}</strong><div class="sub">Resting in the Meadow</div></div>
      <button class="btn" data-mvisit="${i}">Visit</button></div>`).join('');
    openSheet('Visit a friend', `
      <h3>Playdate (when you're together)</h3>
      <p class="small">Show your code, or scan your friend's. A playdate gives a big happiness boost and a friendship heart ❤️.</p>
      <div class="seg"><button class="btn" id="showCode">📱 Show my code</button><button class="btn" id="scanCode">📷 Scan code</button></div>
      <h3>Friends</h3>${rows}${meadowRows ? `<h3>In the Meadow</h3>${meadowRows}` : ''}
      <h3>Add friends</h3>
      <p class="small">Send your pet's link to a friend (AirDrop works great when you're together). When they open it, your pet shows up in their friend list.</p>
      <button class="btn" id="share">💌 Share ${esc(state.pet.name)}'s link</button>`, (b) => {
      b.querySelectorAll('[data-visit]').forEach((el) => { el.onclick = () => doVisit(state.friends[+el.dataset.visit]); });
      b.querySelectorAll('[data-mvisit]').forEach((el) => { el.onclick = () => { const m = state.meadow[+el.dataset.mvisit]; doVisit({ n: m.name, sp: m.species, c: coatOf(m), s: m.stage }); }; });
      b.querySelectorAll('[data-mthumb]').forEach((c) => { const m = state.meadow[+c.dataset.mthumb]; thumb(c, petFile(m), `${m.stage}_idle`); });
      b.querySelector('#showCode').onclick = openMyCode;
      b.querySelector('#scanCode').onclick = openScanner;
      b.querySelectorAll('[data-thumb]').forEach((c) => {
        const f = state.friends[+c.dataset.thumb];
        thumb(c, coatFile(f.sp, f.c), `${f.s}_idle`);
      });
      b.querySelector('#share').onclick = async () => {
        const url = codeFor(state.pet, false), text = `Come meet ${state.pet.name}, my ${SP()[state.pet.species].name}!`;
        try {
          if (navigator.share) { await navigator.share({ title: 'Pufflings', text, url }); return; }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(url); toast('Link copied!'); }
        catch { openSheet('Your friend link', `<textarea class="field" readonly>${esc(url)}</textarea>`); }
      };
    });
  }

  let settingsTab = 'app';
  function openSettings(tab) {
    if (typeof tab === 'string') settingsTab = tab;
    const p = state.pet, T = settingsTab;
    const speeds = [1, 60, 600, 3600];
    const tabs = `<div class="tabs" role="tablist">${[['app', '⚙️ App'], ['backup', '💾 Backup'], ['packs', '🛍️ Packages'], ['help', '❓ Help']].map(([k, n]) => `<button class="tab ${T === k ? 'on' : ''}" data-stab="${k}" role="tab">${n}</button>`).join('')}</div>`;
    const bindTabs = (b) => b.querySelectorAll('[data-stab]').forEach((el) => { el.onclick = () => openSettings(el.dataset.stab); });
    if (T === 'packs') return openSheet('Settings', `${tabs}${membershipsHtml()}`, (b) => { bindTabs(b); bindMemberships(b); });
    if (T === 'help') return openSheet('Settings', `${tabs}${helpHtml()}`, (b) => { bindTabs(b); drawDemos(b); });
    if (T === 'backup') return openSheet('Settings', `${tabs}
      <p class="small">Your pets live only on this device. Save a backup now and then, so you can bring everything back if you switch phones or clear your browser.</p>
      <button class="btn primary" id="saveBackup">📥 Save a backup file to this phone</button>
      <button class="btn" id="copyBackup">📋 Copy backup code</button>
      <h3>Restore</h3>
      <button class="btn" id="loadBackup">📂 Open a backup file</button><input type="file" id="backupFile" accept=".txt,.puffling,text/plain" hidden>
      <textarea class="field" id="restoreIn" placeholder="…or paste a backup code" style="margin-top:10px"></textarea>
      <button class="btn" id="restore">Restore from code</button>
      <h3>Start over</h3>
      <button class="btn danger" id="reset">Empty the house and start over</button>`, (b) => {
      bindTabs(b);
      const restoreFrom = (text) => {
        try {
          const s = dec(String(text).trim());
          if (!s || !((s.pet && s.pet.stats) || Array.isArray(s.pets))) throw new Error('bad');
          (s.pets || [s.pet]).forEach((q) => { q.last = Date.now(); });
          state = s; migrate(); save(); closeSheet(); syncUI(); applyAppIcon(); toast(`Welcome back, ${(state.pet && state.pet.name) || 'egg'}!`);
        } catch { toast("That backup didn't work."); }
      };
      b.querySelector('#saveBackup').onclick = () => { tick(); save(); saveBackupFile(); };
      b.querySelector('#copyBackup').onclick = async () => {
        tick(); save();
        const code = enc(state);
        try { await navigator.clipboard.writeText(code); toast('Backup code copied!'); }
        catch { b.querySelector('#restoreIn').value = code; toast('Copy the code from the box'); }
      };
      b.querySelector('#loadBackup').onclick = () => b.querySelector('#backupFile').click();
      b.querySelector('#backupFile').onchange = (e) => { const f = e.target.files && e.target.files[0]; if (f) f.text().then(restoreFrom); };
      b.querySelector('#restore').onclick = () => restoreFrom(b.querySelector('#restoreIn').value);
      const reset = b.querySelector('#reset');
      reset.onclick = () => {
        if (reset.dataset.armed) {
          state.pets = []; state.meadow = []; state.active = 0; state.hintDismissed = true; hatching.clear(); action = null;
          save(); syncUI(); openEggPicker(true);
        } else { reset.dataset.armed = '1'; reset.textContent = 'Tap again to say goodbye'; }
      };
    });
    const hatched = state.pets.filter((q) => q.stage !== 'egg');
    openSheet('Settings', `${tabs}
      <div class="row"><div class="grow"><strong>${state.mute ? '🔇' : '🔊'} Sounds</strong><div class="sub">Soft little sounds when you care for your pets.</div></div>
        <button class="btn ${state.mute ? '' : 'on'}" id="soundBtn">${state.mute ? 'Off' : 'On'}</button></div>
      <div class="row"><div class="grow"><strong>💡 Show helpers</strong><div class="sub">Hints about secret coats, and which foods and rooms each pet likes or dislikes. Certificates always show likes and dislikes.</div></div>
        <button class="btn ${state.helpers ? 'on' : ''}" id="helpersBtn">${state.helpers ? 'On' : 'Off'}</button></div>
      <h3>🌗 Look</h3>
      <div class="seg">${[['', 'Auto'], ['light', '☀️ Light'], ['dark', '🌙 Dark']].map(([k, n]) => `<button class="btn ${themePref() === k ? 'on' : ''}" data-theme-pick="${k}">${n}</button>`).join('')}</div>
      <h3>🏡 House name</h3>
      <div class="seg"><input class="field" id="houseName" maxlength="30" placeholder="The Cozy House" value="${esc(state.houseName || '')}"><button class="btn" id="saveHouse" style="flex:0 0 auto;width:auto">Save</button></div>
      ${hatched.length && !NATIVE ? `<h3>📱 App icon</h3>
      <p class="small">Pick a pet for the Pufflings icon. ${isStandalone() ? 'To see it on your Home Screen, add Pufflings to the Home Screen again (Share → Add to Home Screen) and delete the old icon.' : 'It is used when you add Pufflings to your Home Screen.'}</p>
      <div class="icon-picks"><button class="icon-pick ${!state.appIcon ? 'on' : ''}" data-icon=""><img src="icons/icon-192.png" alt=""><span>Classic</span></button>${hatched.map((q) => `<button class="icon-pick ${state.appIcon === q.id ? 'on' : ''}" data-icon="${q.id}"><canvas width="72" height="72" data-iconpet="${q.id}"></canvas><span>${esc(q.name)}</span></button>`).join('')}</div>` : ''}
      ${classroomOn() ? '' : `<div class="row"><div class="grow"><strong>🔒 Parent PIN</strong><div class="sub">${state.parentPin ? 'On: asked before buying and grown-up screens.' : 'Off: a times-table question is asked instead.'}</div></div>
        <button class="btn" id="pinBtn">${state.parentPin ? 'Change' : 'Set up'}</button></div>`}
      ${familyOn() && isPlan('family') && (viewAs() === 'familyParent' || (!viewAs() && ((state.plans.family && state.plans.family.code) || storeFamily()))) ? '<button class="btn" id="toFamily">👨‍👩‍👧‍👦 Family devices</button>' : ''}
      ${classroomSettings()}
      ${phoneSettings()}
      ${adProvider() ? `<h3>Reward videos</h3><p class="small">Optional short videos after the computer job, for extra coins. Currently <strong>${state.adsOk ? 'allowed' : 'off'}</strong>.${isMember() ? ' Members never see them.' : ''}</p>
      <button class="btn" id="adsToggle">${state.adsOk ? 'Turn videos off' : 'Allow videos'}</button>` : ''}
      ${OLD_HOME ? '<h3>🏡 New home</h3><button class="btn primary" id="moveHome">🧳 Move my pets to the new home</button>' : ''}
      ${isOwner() ? `<h3>Test speed (owner only)</h3>
      <p class="small">Speeds up time so you can watch hunger, sleep and growing up happen fast. Use 1× for real play.</p>
      <div class="seg">${speeds.map((s) => `<button class="btn ${state.speed === s ? 'on' : ''}" data-speed="${s}">${s}×</button>`).join('')}</div>` : ''}`, (b) => {
      bindTabs(b);
      b.querySelector('#helpersBtn').onclick = () => { state.helpers = !state.helpers; save(); syncUI(); openSettings(); };
      b.querySelectorAll('[data-theme-pick]').forEach((el) => { el.onclick = () => { setTheme(el.dataset.themePick); openSettings(); }; });
      b.querySelector('#saveHouse').onclick = () => { state.houseName = b.querySelector('#houseName').value.trim().slice(0, 30); save(); toast(state.houseName ? `🏡 Welcome to ${state.houseName}!` : 'House name cleared'); };
      b.querySelectorAll('[data-iconpet]').forEach((c) => { const q = state.pets.find((x) => x.id === c.dataset.iconpet); if (q) iconArt(q, c); });
      b.querySelectorAll('[data-icon]').forEach((el) => { el.onclick = () => { state.appIcon = el.dataset.icon || null; save(); applyAppIcon(); openSettings(); toast(state.appIcon ? '📱 New app icon picked!' : '📱 Back to the classic icon'); }; });
      const tf = b.querySelector('#toFamily'); if (tf) tf.onclick = () => gate(openFamily);
      const pb = b.querySelector('#pinBtn'); if (pb) pb.onclick = () => gate(() => newPin('parent'));
      bindPhoneSettings(b);
      b.querySelector('#soundBtn').onclick = () => { state.mute = !state.mute; save(); if (!state.mute) sfx('happy'); openSettings(); };
      const at = b.querySelector('#adsToggle');
      if (at) at.onclick = () => (state.adsOk ? (state.adsOk = false, save(), toast('Reward videos are off'), openSettings()) : askAds(() => { toast('Reward videos allowed'); }));
      bindClassroom(b);
      const mh = b.querySelector('#moveHome'); if (mh) mh.onclick = () => offerMove(true);
      b.querySelectorAll('[data-speed]').forEach((el) => {
        el.onclick = () => { tick(); state.speed = +el.dataset.speed; save(); openSettings(); };
      });
    });
  }
  // ---------- look: Auto (follow the phone), Light or Dark. index.html applies it before the first paint. ----------
  function themePref() { try { return localStorage.getItem('puffling.theme') || ''; } catch { return ''; } }
  function setTheme(t) {
    try { if (t) localStorage.setItem('puffling.theme', t); else localStorage.removeItem('puffling.theme'); } catch {}
    applyTheme();
  }
  function applyTheme() {
    const t = themePref(), r = document.documentElement;
    const dark = t === 'dark' || (t !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches), want = dark ? 'dark' : 'light';
    if (r.getAttribute('data-theme') === want) return;
    r.setAttribute('data-theme', want);
    r.style.background = dark ? '#1d1720' : '#fff4ec';
    const cs = document.getElementById('colorScheme'); if (cs) cs.setAttribute('content', want);
    const m = document.getElementById('themeColor'); if (m) m.setAttribute('content', dark ? '#1d1720' : '#ffe9dc');
  }
  // Auto follows the phone, but only a change that lasts while the app is on screen: iOS flips the appearance for a
  // moment when it makes app-switcher pictures, and following those flips is what made the page flash.
  let themeTimer = 0;
  const themeSoon = () => { clearTimeout(themeTimer); if (!themePref() && !document.hidden) themeTimer = setTimeout(() => { if (!document.hidden) applyTheme(); }, 1200); };
  try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', themeSoon); } catch { /* older Safari */ }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearTimeout(themeTimer); else themeSoon(); });
  // ---------- help: how to play ----------
  // Little moving pictures for the Help page: your own pet (or a Puffling) with a finger showing what to do.
  const demo = (kind, extra = '') => `<div class="demo demo-${kind}"><canvas width="32" height="32" data-demopet></canvas>${extra}</div>`;
  const demoRow = (items) => `<div class="demo-row">${items.map(([k, cap, extra]) => `<figure>${demo(k, extra)}<figcaption>${cap}</figcaption></figure>`).join('')}</div>`;
  // Little scenes for the Getting started, Rooms and Friends parts of Help, using your own pets when you have some.
  const DEMO_SP = ['puffling', 'cat', 'dragon', 'bunny'];
  const demoPets = () => { const a = state.pets.filter((x) => x.stage !== 'egg' && !x.away); return a.length ? a : []; };
  const demoTheme = (i) => { const a = demoPets(), q = a.length ? a[i % a.length] : null; return q ? themeOf(q) : HABITATS[habitatFor(DEMO_SP[i % DEMO_SP.length])]; };
  const roomBg = (T) => `background:linear-gradient(${T.walls === 'sky' ? '#cfe9fb' : T.wall} 64%, ${T.floor} 64%)`;
  const dpet = (i, anim = 'idle', cls = '') => `<canvas width="32" height="32" data-dp="${i}" data-da="${anim}"${cls ? ` class="${cls}"` : ''}></canvas>`;
  const scene = (k, cap, inner, style = '') => `<figure><div class="demo scene sc-${k}"${style ? ` style="${style}"` : ''}>${inner}</div><figcaption>${cap}</figcaption></figure>`;
  const sceneRow = (a) => `<div class="demo-row">${a.join('')}</div>`;
  function startScenes() {
    const name = (demoPets()[0] || {}).name || 'Mochi';
    return sceneRow([
      scene('egg', 'Tap the egg to warm it up', '<canvas width="32" height="32" data-degg></canvas><span class="finger">👆</span>', roomBg(HABITATS.cozy)),
      scene('hatch', 'It hatches! Give it a name', `${dpet(0, 'happy')}<span class="spark">✨</span><span class="nametag">${esc(name)}</span>`, roomBg(demoTheme(0))),
      scene('house', 'Each pet gets a room in the 🏠 House', [0, 1, 2, 3].map((i) => `<div class="mini" style="${roomBg(demoTheme(i))}">${dpet(i)}<i class="dot ${i === 2 ? 'meh' : 'good'}"></i></div>`).join('')),
    ]);
  }
  function roomScenes() {
    return sceneRow([
      scene('styles', 'Every pet has a favorite room style', `${['cozy', 'cave', 'backyard'].map((k) => `<b style="${roomBg(HABITATS[k])}"></b>`).join('')}${dpet(0)}`),
      scene('place', 'Buy furniture and place it', `<canvas width="36" height="34" data-df="beanbag:blue"></canvas><span class="finger">👆</span>${dpet(0, 'happy')}`, roomBg(HABITATS.cozy)),
      scene('play', 'Pets hang out in the 🧸 Playroom', `${dpet(0, 'happy', 'p0')}${dpet(1, 'playful', 'p1')}${dpet(2, 'happy', 'p2')}<span class="toy">🧸</span>`, roomBg(HABITATS.sunroom)),
    ]);
  }
  function friendScenes() {
    return sceneRow([
      scene('qr', "Scan a friend's playdate code", `<div class="phone"><canvas width="25" height="25" data-dqr></canvas></div><div class="phone">${dpet(1, 'happy')}<span class="scanline"></span></div><span class="hearts">💞</span>`),
      scene('grandma', "Grandma's House: time stands still", `<span class="house">🏡</span>${dpet(0, 'walk')}<span class="pause">⏸️</span>`, roomBg(HABITATS.backyard)),
      scene('meadow', 'Grown-ups can retire to the 🌼 Meadow', `${dpet(0, 'happy')}<span class="flowers"><i>🌼</i><i>🌷</i><i>🌼</i><i>🌷</i></span>`, roomBg(HABITATS.forest)),
    ]);
  }
  function qrGlyph(c) {
    const x = c.getContext('2d'), n = c.width; let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    x.fillStyle = '#fff'; x.fillRect(0, 0, n, n); x.fillStyle = '#42263a';
    for (let y = 2; y < n - 2; y++) for (let i = 2; i < n - 2; i++) if (rnd() < 0.45) x.fillRect(i, y, 1, 1);
    for (const [ox, oy] of [[1, 1], [n - 8, 1], [1, n - 8]]) { x.fillStyle = '#fff'; x.fillRect(ox - 1, oy - 1, 9, 9); x.fillStyle = '#42263a'; x.fillRect(ox, oy, 7, 7); x.fillStyle = '#fff'; x.fillRect(ox + 1, oy + 1, 5, 5); x.fillStyle = '#42263a'; x.fillRect(ox + 2, oy + 2, 3, 3); }
  }
  function drawDemos(b) {
    const pets = demoPets();
    b.querySelectorAll('[data-dp]').forEach((c) => {
      const i = +c.dataset.dp, q = pets.length ? pets[i % pets.length] : null;
      const file = q ? petFile(q) : coatFile(DEMO_SP[i % DEMO_SP.length], normalCoats(DEMO_SP[i % DEMO_SP.length])[0]), st = q ? q.stage : 'baby';
      loadSheet(file).then(() => thumb(c, file, `${st}_${c.dataset.da || 'idle'}`));
    });
    b.querySelectorAll('[data-degg]').forEach((c) => { const sp = (pets[0] && pets[0].species) || 'puffling', f = coatFile(sp, normalCoats(sp)[0]); loadSheet(f).then(() => thumb(c, f, 'egg_idle')); });
    b.querySelectorAll('[data-dqr]').forEach(qrGlyph);
    b.querySelectorAll('[data-df]').forEach((c) => {
      const [k, col] = c.dataset.df.split(':');
      const big = document.createElement('canvas'); big.width = SW; big.height = SH; drawFurniture(big.getContext('2d'), k, 'L', HABITATS.cozy, col);
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(big, 0, 30, 36, 34, 0, 0, 36, 34);
    });
    const q = state.pets.find((x) => x.stage !== 'egg' && !x.away);
    const file = q ? petFile(q) : coatFile('puffling', normalCoats('puffling')[0]), st = q ? q.stage : 'baby';
    b.querySelectorAll('[data-demopet]').forEach((c) => { const anim = c.closest('.demo-hold, .demo-rub, .demo-feed') ? `${st}_happy` : `${st}_idle`; loadSheet(file).then(() => thumb(c, file, anim)); });
    b.querySelectorAll('[data-demofurn]').forEach((c) => {
      const big = document.createElement('canvas'); big.width = SW; big.height = SH; drawFurniture(big.getContext('2d'), 'beanbag', 'L', HABITATS.cozy, 'pink');
      const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.drawImage(big, 0, 30, 36, 34, 0, 0, 36, 34);
    });
  }
  function helpHtml() {
    const li = (a) => `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>`;
    const fam = isPlan('family'), clsOn = isClassroom();
    const familyHelp = `<h3>👪 Family membership</h3>
      ${li(['A family membership works on up to <b>6 phones or tablets</b>, iPhone or Android. Each device uses its own code, so every kid has their own pets.', 'The grown-up who bought it opens <b>👪 Parents → Family devices</b> to share a code with each device (by link or QR code) and to see which devices are using one. A device can be removed to free its spot.', 'Each device gets <b>500 bonus coins</b> when its membership turns on, plus every seasonal egg, 2 extra rooms and all 👑 furniture.', 'Computer jobs always pay full coins, with no videos.'])}`;
    const classHelp = `<h3>🍎 Classroom</h3>
      ${li(['Turn on <b>classroom mode</b> in Settings. Set a <b>teacher PIN</b>: it protects Settings, the shop and Teacher tools.', 'Type the students\' <b>first names</b> (one per line). Class jobs (🌟 helper, 🍓 feeder, 🛁 bath helper, 🎾 play buddy, 🌳 dog walker) move one name each school day. Each job done earns a class star ⭐; at the goal, the whole class gets a party 🎉.', '<b>🧑‍🏫 Teacher tools</b> (bottom bar): Our class, the big-screen Class view, homework for every pet, quiet time, stars, class treats, a school-break pause and printing certificates.', '<b>Homework</b>: pets study for up to 30 minutes at their desks, solve problems on the chalkboard and read books.', '<b>Take-home pets</b>: send a class pet home for the weekend with a QR code. The student scans it in their own Pufflings app; on Monday their app shows a return code for you to scan.', 'Pets pause on weekends (and outside school hours if you turn that on). Classroom pets (Ferret, Professor Owlet, Crayonsaur, Bookworm) and school furniture come with the membership.', 'No student accounts and no student data: names stay on this device.'])}`;
    return `<div class="help">
      <p>Pufflings is about caring for little pets. Keep them fed, clean, rested and happy, and they grow up into happy adults.</p>
      ${clsOn ? classHelp : fam ? familyHelp : ''}
      <h3>🥚 Getting started</h3>
      ${startScenes()}
      ${li(['Pick an egg. Tap it to give it a wiggle while it warms up. When it hatches you get to name your pet, and it gets a hatch certificate 📜.', 'Each pet has its own room. Add more rooms in the 🏠 House (bottom bar), and switch pets with the name buttons at the top.', 'Pets are saved on this device. Make a backup now and then in Settings → 💾 Backup.'])}
      <h3>👆 Buttons</h3>
      ${li(['🍓 <b>Feed</b>: pick a food, then drag it to your pet or tap it.', '🛁 <b>Bath</b>: makes them squeaky clean.', '🎾 <b>Play</b>: fetch, or play with a housemate.', '🌳 <b>Walk</b>: fun, and helps with loneliness (they meet friends at the park).', '⭐ <b>Tricks</b>: show off skills, learn Roll over and Play dead (practice 3 times), and work on the computer for coins.', '💌 <b>Visit</b>: visit friends, scan a friend\'s playdate QR code, or show yours.', '🌙 <b>Sleep / ☀️ Wake</b>: tuck them in when they\'re tired. They wake up on their own when rested.', '📖 <b>Book</b>: every pet and coat you have found.'])}
      <h3>🤲 Touch</h3>
      ${demoRow([['tap', 'Tap: a pat', '<span class="finger">👆</span>'], ['hold', 'Hold: a cuddle', '<span class="finger">👆</span><span class="hearts">💕</span>'], ['rub', 'Rub: belly rub', '<span class="finger">👆</span>'],
        ['drag', 'Drag: walk', '<span class="finger">👆</span>'], ['swipe', 'Swipe up: jump', '<span class="finger">👆</span>'], ['ball', 'Throw the ball', '<span class="finger">👆</span><span class="ballx">🎾</span>']])}
      ${li(['<b>Tap</b> your pet for a pat.', '<b>Press and hold</b> your pet for a cuddle. A sleepy pet may fall asleep in your arms.', '<b>Rub back and forth</b> on your pet for a belly rub. ⚠️ Don\'t overdo it! After a few rubs they\'ve had enough and get a little grumpy. Shy pets have had enough after 3 rubs, most pets after 6, Social pets after 10 and Silly pets after 12.', '<b>Drag</b> left or right to walk your pet around. <b>Swipe up</b> to make them jump.', '<b>Drag the ball</b> and let go to throw it for fetch.', '<b>Press and hold furniture</b> to sell it (for 10% of its price) or put it away.'])}
      ${demoRow([['feed', 'Drag food to your pet', '<span class="finger">👆</span><span class="food">🍓</span>'], ['furn', 'Hold furniture to sell it', '<span class="finger">👆</span><span class="sellbub">💰 Sell</span>']]).replace('<canvas width="32" height="32" data-demopet></canvas><span class="finger">👆</span><span class="sellbub">', '<canvas width="36" height="34" data-demofurn></canvas><span class="finger">👆</span><span class="sellbub">')}
      <h3>📊 Needs</h3>
      ${li(['<b>Hunger</b>, <b>Energy</b>, <b>Clean</b> and <b>Fun</b> slowly go down. Keep them up!', 'A pet that is cared for well grows into a happy adult. A pet left hungry, dirty or bored too often grows up scruffy.', 'Babies grow into teens in about 7 days, and teens into adults about 5 days later.'])}
      <h3>😊 Feelings</h3>
      <p>The Feeling button under the room shows how your pet feels. Tap it to see why.</p>
      <div class="demo-chips"><span class="feel-chip"><span>Feeling</span> 🤩 Super happy</span><span class="feel-chip lonely"><span>Feeling</span> 🥺 Lonely</span><span class="feel-chip no"><span>Feeling</span> 😠 Grumpy</span></div>
      <p class="small">In the 🏠 House, each room shows a dot and a face: <span class="room-tag inline"><i class="dot good"></i>😊</span> fine, <span class="room-tag inline"><i class="dot meh"></i>🥱</span> could use some care, <span class="room-tag inline"><i class="dot bad"></i>😠</span> needs care now.</p>
      ${li([`${FEELINGS.overjoyed.e} <b>Super happy</b> and ${FEELINGS.happy.e} <b>Happy</b>: everything's great.`, `${FEELINGS.bored.e} <b>Bored</b>: play with them!`, `${FEELINGS.lonely.e} <b>Lonely</b>: they need friends. Visits, playdates, playing with housemates and walks help most; cuddles help a little.`, `${FEELINGS.grumpy.e} <b>Grumpy</b>: something has been wrong for a while (hungry, tired, dirty or bored). Grumpy pets shake their head and walk away when you ask for a trick, and asking again makes them grumpier. Snacks, baths and play cheer them up fast.`, `${FEELINGS.starving.e} <b>Super hungry</b>: feed them right away! They won't do tricks until they've eaten.`, `${FEELINGS.tired.e} <b>Tired</b>: they lie down to rest. Tuck them in with 🌙 Sleep.`, `${FEELINGS.sleepy.e} <b>Sleepy</b>: they're asleep.`])}
      <h3>🎭 Personalities</h3>
      <p>Every pet gets a personality when it hatches. It changes what makes them grumpy or lonely and what they do when bored.</p>
      ${li(Object.values(PERSONALITIES).map((x) => `${x.e} <b>${x.n}</b>: ${esc(x.d)}`))}
      <h3>🍓 Food likes and dislikes</h3>
      ${li(['Every kind of pet has a <b>favorite food</b>. Each pet also has one food it <b>likes</b> (extra fun) and one it <b>dislikes</b> (yuck! less filling, and it makes them grumpier). Foodies get really grumpy about a food they dislike, but they are never too full for a snack.', 'Look at the hatch certificate 📜 to see what your pet loves and doesn\'t like.', 'Secret coats: some coats only appear if you feed a certain food almost every day while your pet grows up.', 'Turn on 💡 helpers in Settings to see food tags and coat clues.'])}
      <h3>🏠 Rooms and furniture</h3>
      ${roomScenes()}
      ${li(['Each kind of pet feels most at home in one room style, and some dislike rooms that are too cold, dark or wet (they get bored faster there). The certificate tells you which.', 'Buy furniture with coins in the shop and place it in a room. Pets play with it when they\'re bored.', 'The 🧸 Playroom is where all your awake pets hang out together.'])}
      <h3>🪙 Coins</h3>
      ${li([`Work on the computer${classroomOn() ? ' (homework in a classroom)' : ''} as often as you like; it uses some energy. Caring for pets earns a few coins too, up to ${COIN_CAP} a day.`, 'Spend coins on furniture. Membership and Classroom items are free with those plans, or you can buy them with coins.'])}
      ${clsOn ? '' : classHelp.replace('<h3>🍎 Classroom</h3>', '<h3>🍎 Classroom membership</h3>')}${fam || clsOn ? '' : familyHelp}
      <h3>💌 Friends</h3>
      ${friendScenes()}
      ${li(['Show your pet\'s playdate QR code and scan your friend\'s. When both phones are online, you play live together.', 'Going on a trip? Send your pet to Grandma\'s House from its profile (tap its name). Time stands still there.', 'Grown-up pets can retire to the 🌼 Meadow, and you can bring them home any time.'])}
    </div>`;
  }
  // ---------- backup file: "<house name>-puffling backup.txt", saved through the share sheet or a download ----------
  async function saveBackupFile() {
    const base = (state.houseName || 'My house').replace(/[^\p{L}\p{N} ._-]/gu, '').trim() || 'My house';
    const name = `${base}-puffling backup.txt`, file = new File([enc(state)], name, { type: 'text/plain' });
    try {
      if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: name }); toast('💾 Backup saved!'); return; }
    } catch (e) { if (e && e.name === 'AbortError') return; }
    const a = document.createElement('a'); a.href = URL.createObjectURL(file); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast(`💾 Saved “${name}”`, 3500);
  }
  // ---------- app icon from a pet (web: used for Add to Home Screen and the browser tab) ----------
  function iconArt(q, c) {
    const x = c.getContext('2d'), file = petFile(q), T = themeOf(q);
    return loadSheet(file).then(() => {
      x.imageSmoothingEnabled = false;
      x.fillStyle = T.wall; x.fillRect(0, 0, c.width, c.height);
      x.fillStyle = T.floor; x.fillRect(0, Math.round(c.height * 0.78), c.width, c.height);
      const t = document.createElement('canvas'); t.width = FW; t.height = FH;
      drawFrame(t.getContext('2d'), file, q.stage === 'egg' ? 'egg_idle' : `${q.stage}_happy`, 0, 0, 0, 0);
      const k = Math.floor(c.width / FW * 0.9), off = Math.round((c.width - FW * k) / 2);
      x.drawImage(t, 0, 0, FW, FH, off, Math.round(off * 0.6), FW * k, FH * k);
    });
  }
  const iconLinks = {};
  async function applyAppIcon() {
    const link = (rel) => document.querySelector(`link[rel="${rel}"]`);
    for (const rel of ['apple-touch-icon', 'icon', 'manifest']) if (link(rel) && !iconLinks[rel]) iconLinks[rel] = link(rel).getAttribute('href');
    const q = state.appIcon && state.pets.find((x) => x.id === state.appIcon);
    if (!q || NATIVE) { for (const rel in iconLinks) if (link(rel)) link(rel).setAttribute('href', iconLinks[rel]); return; }
    try {
      const big = document.createElement('canvas'); big.width = big.height = 512; await iconArt(q, big);
      const small = document.createElement('canvas'); small.width = small.height = 180; small.getContext('2d').imageSmoothingEnabled = false; small.getContext('2d').drawImage(big, 0, 0, 180, 180);
      const png = big.toDataURL('image/png');
      if (link('apple-touch-icon')) link('apple-touch-icon').setAttribute('href', small.toDataURL('image/png'));
      if (link('icon')) link('icon').setAttribute('href', png);
      if (link('manifest') && iconLinks.manifest) {
        const mUrl = new URL(iconLinks.manifest, location.href), m = await (await fetch(mUrl)).json();
        m.icons = [{ src: png, sizes: '512x512', type: 'image/png' }];
        for (const k of ['start_url', 'scope']) if (m[k]) m[k] = new URL(m[k], mUrl).href;
        link('manifest').setAttribute('href', URL.createObjectURL(new Blob([JSON.stringify(m)], { type: 'application/manifest+json' })));
      }
    } catch { /* keep the classic icon */ }
  }
  $('openSettings').onclick = () => (classroomOn() && state.classroom.pin ? gate(openSettings) : openSettings());
  $('coins').onclick = openShop;
  $('helper').onclick = () => { if (classroomOn()) openClass(teacherOpen()); };
  $('openHouse').onclick = () => { if (state.pets.length) openHouse(); else openEggPicker(true); };

  // ---------- bottom bar: Playroom, House, and Teacher / Parent tools (or the Store on a free account) ----------
  function toolsKind() { return isClassroom() ? 'teacher' : isMember() ? 'parent' : 'store'; }
  function syncTabbar() {
    const k = toolsKind();
    $('toolsIcon').textContent = { teacher: '🧑‍🏫', parent: '👪', store: '🛍️' }[k];
    $('toolsLabel').textContent = { teacher: 'Teacher', parent: 'Parents', store: 'Store' }[k];
    $('tabPlay').classList.toggle('on', !$('playroom').hidden);
    $('tabAdmin').hidden = !isAdmin();
  }
  // teacher-only things ask for the teacher PIN (or the grown-up question) once every 10 minutes
  const asTeacher = (fn) => () => (teacherOpen() ? fn() : gate(() => { teacherOk = performance.now() + 10 * MIN; fn(); }));
  function toolRow(id, e, t, sub) { return `<button class="btn" data-tool="${id}"><span>${e}</span><div>${t}${sub ? `<small>${sub}</small>` : ''}</div></button>`; }
  function openTools() {
    const k = toolsKind();
    if (k === 'teacher') preloadPets();
    if (k === 'store') return openShop();   // the furniture shop; memberships are a link inside it, behind the grown-up check
    const p = state.pet, tools = {};
    let html = '';
    if (k === 'teacher') {
      if (!classroomOn()) {
        html = `<p class="small">Classroom mode is off. Turn it on to get the star chart, class jobs, homework, quiet time and more.</p>${toolRow('settings', '⚙️', 'Turn on classroom mode', 'In Settings')}`;
        tools.settings = openSettings;
      } else {
        const C = cls(), q = quietLeft();
        html = [toolRow('class', '🍎', 'Our class', `Star chart ⭐ ${C.stars}/${C.goal} and today's class jobs`), toolRow('view', '📺', 'Class view', 'Every pet at once, for the big screen'),
          toolRow('hw', '📚', 'Homework time for every pet', '30 minutes at their desks'), toolRow('quiet', '🤫', q ? 'End quiet time' : 'Quiet time', q ? `${Math.ceil(q / MIN)} min left` : 'Every pet naps for 10 minutes'),
          toolRow('stars', '⭐', 'Give class stars'), toolRow('home', '🎒', 'Send a pet home for the weekend'), toolRow('treat', '🍪', 'Give the class a treat', '+10 coins, happier pets'),
          toolRow('print', '🖨️', "Print every pet's certificate"), toolRow('break', C.paused ? '▶️' : '🏖️', C.paused ? 'End the school break' : 'Pause for a school break', "Pets don't get hungry or grow while paused"),
          toolRow('settings', '⚙️', 'Classroom settings', 'PIN, names, school hours, party goal')].join('');
        Object.assign(tools, { class: () => openClass(teacherOpen()), view: () => { closeSheet(); openClassView(); }, hw: asTeacher(homeworkForAll),
          quiet: asTeacher(() => (quietLeft() ? (endQuiet(true), closeSheet()) : startQuiet(10))), stars: asTeacher(() => openClass(true)), home: asTeacher(openTakeHome),
          treat: asTeacher(() => { classTreat(); closeSheet(); }), print: asTeacher(printCertificates),
          break: asTeacher(() => { tick(); C.paused = !C.paused; for (const x of state.pets) x.last = Date.now(); save(); syncUI(); closeSheet(); toast(C.paused ? '🏖️ Enjoy the break! The pets are paused.' : '▶️ Welcome back! The pets are awake again.', 3000); }),
          settings: openSettings });
      }
    } else {
      const fam = familyOn() && isPlan('family') && (viewAs() === 'familyParent' || viewAs() === 'familyMember' || (!viewAs() && ((state.plans.family && state.plans.family.code) || storeFamily())));
      html = [toolRow('members', '👑', 'Memberships, packs and codes'), fam ? toolRow('family', '👨‍👩‍👧‍👦', 'Family devices', 'Which phones and tablets share the membership') : '',
        p && p.stage !== 'egg' && !p.guest ? toolRow('grandma', '🧳', `Grandma's House for ${esc(p.name)}`, 'Going on a trip? Time stands still there') : '',
        toolRow('shop', '🛍️', 'Furniture shop', `🪙 ${state.coins || 0} coins`), toolRow('pin', '🔒', 'Parent PIN', state.parentPin ? 'Change it or turn it off' : 'Use a PIN instead of the times-table question'), toolRow('settings', '⚙️', 'Settings', 'Reminders, sound, backup')].join('');
      Object.assign(tools, { members: () => openSettings('packs'), family: () => gate(openFamily), grandma: openProfile, shop: openShop, pin: () => gate(() => newPin('parent')), settings: openSettings });
    }
    openSheet(k === 'teacher' ? '🧑‍🏫 Teacher tools' : '👪 Parent tools', `<div class="tool-list">${html}</div>`, (b) => {
      b.querySelectorAll('[data-tool]').forEach((el) => { el.onclick = () => tools[el.dataset.tool](); });
    });
  }
  $('tabTools').onclick = openTools;
  $('tabAdmin').onclick = openAdmin;
  // ---------- admin tools (admin pass only) ----------
  const MOOD_SET = {
    overjoyed: { s: [95, 95, 95, 95], f: [95, 95] }, happy: { s: [70, 70, 70, 70], f: [70, 75] }, okay: { s: [45, 45, 45, 45], f: [55, 45] },
    bored: { s: [75, 75, 75, 10], f: [70, 70] }, lonely: { s: [80, 80, 80, 80], f: [10, 80] }, grumpy: { s: [60, 60, 60, 60], f: [70, 10] },
    starving: { s: [5, 70, 70, 70], f: [70, 60] }, sleepy: { s: [70, 30, 70, 70], f: [70, 70], asleep: true },
    hungry: { s: [32, 70, 70, 70], f: [70, 60] }, tired: { s: [70, 15, 70, 70], f: [70, 60] }, dirty: { s: [70, 70, 15, 70], f: [70, 60] },
  };
  function setMood(k) {
    const p = state.pet, m = MOOD_SET[k];
    if (!p || p.stage === 'egg' || p.away || !m) return toast('Pick a hatched pet first.');
    tick();
    ['hunger', 'energy', 'hygiene', 'fun'].forEach((x, i) => { p.stats[x] = m.s[i]; });
    p.feel = { friends: m.f[0], cheer: m.f[1] }; p.asleep = !!m.asleep; p.homework = 0; action = null;
    save(); syncUI(); updateBars();
  }
  function openAdmin() {
    if (!isAdmin()) return;
    const p = state.pet, cur = viewAs(), speeds = [1, 60, 600, 3600];
    const feels = [['overjoyed', '🤩 Super happy'], ['happy', '😊 Happy'], ['okay', '🙂 Okay'], ['bored', '🥱 Bored'], ['lonely', '🥺 Lonely'], ['grumpy', '😠 Grumpy'],
      ['starving', '😫 Super hungry'], ['hungry', '🍓 Hungry'], ['tired', '😪 Tired'], ['dirty', '🛁 Dirty'], ['sleepy', '😴 Asleep']];
    openSheet('🛠️ Admin', `<p class="small">Only on this device (admin pass). Changes here are for testing.</p>
      <h3>👀 View as</h3>
      <div class="seg wrap"><button class="btn ${!cur ? 'on' : ''}" data-view="">🔑 Real plans</button>${Object.entries(VIEW_AS).map(([k, v]) => `<button class="btn ${cur === k ? 'on' : ''}" data-view="${k}">${v.n}</button>`).join('')}</div>
      <p class="small">${cur ? `Showing what a <b>${VIEW_AS[cur].n.replace(/^\S+ /, '')}</b> sees: menus, prices, furniture, eggs and rooms. Your real plans and packs come back with “Real plans”.` : 'Your real plans and packs.'}</p>
      <h3>⏩ Time speed</h3>
      <div class="seg">${speeds.map((x) => `<button class="btn ${state.speed === x ? 'on' : ''}" data-aspeed="${x}">${x}×</button>`).join('')}</div>
      <p class="small">At 3600×, a game hour passes every second: babies become teens in under 3 minutes of real time.</p>
      ${p && p.stage !== 'egg' && !p.away ? `<h3>🎭 Put ${esc(p.name)} in a mood</h3>
      <div class="mood-grid">${feels.map(([k, n]) => `<button class="btn" data-amood="${k}">${n}</button>`).join('')}</div>` : ''}
      ${p ? `<h3>🌱 Growing</h3><div class="seg wrap">${p.stage === 'egg' ? '<button class="btn" data-agrow="hatch">🐣 Hatch now</button>' : ''}${GROWING.includes(p.stage) ? '<button class="btn" data-agrow="next">⏩ Next stage now</button>' : ''}</div>` : ''}
      <h3>🪙 Coins</h3><div class="seg"><button class="btn" data-acoins="1000">+1,000</button><button class="btn" data-acoins="10000">+10,000</button><button class="btn" data-acoins="0">Set to 0</button></div>
      <h3>Done testing?</h3><button class="btn danger" id="adminOff">Turn off admin tools on this device</button>`, (b) => {
      b.querySelectorAll('[data-view]').forEach((el) => { el.onclick = () => { state.viewAs = el.dataset.view || null; if (state.viewAs === 'teacher') cls().on = true; save(); roomKey = ''; syncUI(); openAdmin(); toast(state.viewAs ? `👀 Viewing as ${VIEW_AS[state.viewAs].n}` : '🔑 Back to your real plans', 2500); }; });
      b.querySelectorAll('[data-aspeed]').forEach((el) => { el.onclick = () => { tick(); state.speed = +el.dataset.aspeed; save(); openAdmin(); }; });
      b.querySelectorAll('[data-amood]').forEach((el) => { el.onclick = () => { setMood(el.dataset.amood); closeSheet(); }; });
      b.querySelectorAll('[data-agrow]').forEach((el) => { el.onclick = () => {
        const q = state.pet; tick();
        if (el.dataset.agrow === 'hatch') { q.age = EGG_MS; }
        else if (GROWING.includes(q.stage)) { q.age = Math.max(q.age, q.stageLen); }
        save(); closeSheet(); tick(); syncUI();
      }; });
      b.querySelectorAll('[data-acoins]').forEach((el) => { el.onclick = () => { const n = +el.dataset.acoins; state.coins = n ? (state.coins || 0) + n : 0; save(); bumpCoins(); openAdmin(); }; });
      b.querySelector('#adminOff').onclick = () => { delete state.admin; delete state.viewAs; state.speed = 1; save(); closeSheet(); syncUI(); toast('🛠️ Admin tools are off. Redeem the admin code again to bring them back.', 3500); };
    });
  }
  $('tabPlay').onclick = () => ($('playroom').hidden ? openPlayroom() : closePlayroom());

  // ---------- the playroom: every pet in the house can wander in, show off, hang out and wander off ----------
  const PW = 128, PR_Y = SH - FH - 2, PR_SPEED = 0.02;   // px per ms
  const NO_FX_HERE = new Set(['desk', 'chalk', 'chalkmath', 'flighttrail', 'sunbeam', 'toys']);
  let pr = null;   // { c, x, bg, actors, next, loop, met }
  function prBackground() {
    const bg = document.createElement('canvas'); bg.width = PW; bg.height = SH;
    const r = bg.getContext('2d'), R = (c, x, y, w, h) => { r.fillStyle = c; r.fillRect(x, y, w, h); };
    const T = { wall: '#fde9c9', stripe: '#f8dcb0', floor: '#cf9f74', line: '#b98a60', rug: '#8fc6e8', edge: '#6aa8d6' };
    R(T.wall, 0, 0, PW, 44);
    for (let y = 4; y < 40; y += 8) for (let x = (y % 16 ? 3 : 7); x < PW; x += 8) R(T.stripe, x, y, 2, 2);
    R('#e9b98a', 0, 40, PW, 4);
    R(T.floor, 0, 44, PW, SH - 44); R(T.line, 0, 50, PW, 1); R(T.line, 0, 57, PW, 1);
    for (const [x, y] of [[14, 44], [40, 51], [70, 44], [22, 58], [60, 58], [86, 51], [104, 44], [118, 58]]) R(T.line, x, y, 1, 6);
    for (let y = 53; y < 63; y++) for (let x = 20; x < 108; x++) {   // round play rug with stripes
      const d = ((x + 0.5 - 64) / 42) ** 2 + ((y + 0.5 - 58) / 5) ** 2;
      if (d <= 1) R(d > 0.72 ? T.edge : (Math.floor(x / 6) % 2 ? T.rug : '#b8dcf2'), x, y, 1, 1);
    }
    // bunting across the top
    for (let x = 2; x < PW; x += 9) { const c = ['#e8455e', '#ffd24a', '#5a9cf0', '#7dbb5a'][(x / 9 | 0) % 4]; R('#9a7a6a', x, 3, 9, 1); R(c, x + 1, 4, 6, 2); R(c, x + 2, 6, 4, 1); R(c, x + 3, 7, 2, 1); }
    // a window, a toy box on the left and a castle on the right
    R('#8a6152', 44, 12, 26, 18); R('#9fd6ff', 46, 14, 22, 14); R('#8a6152', 56, 14, 2, 14); R('#8a6152', 46, 20, 22, 1); R('#ffffff', 49, 16, 6, 2);
    drawFurniture(r, 'toybox', 'L', HABITATS.cozy);
    r.save(); r.translate(PW - SW, 0); drawFurniture(r, 'castle', 'R', T); r.restore();
    // blocks and a ball on the floor
    for (const [x, c] of [[36, '#e8455e'], [41, '#5a9cf0'], [38, '#ffd24a']]) { R('#42263a', x - 1, x === 38 ? 48 : 52, 6, 6); R(c, x, x === 38 ? 49 : 53, 4, 4); }
    return bg;
  }
  function openPlayroom() {
    closeSheet();
    $('playroom').hidden = false; syncTabbar();
    const c = $('prScene');
    pr = { c, x: c.getContext('2d'), bg: prBackground(), actors: [], next: 0, loop: 0, met: {} };
    prRenderPets();
    pr.x.imageSmoothingEnabled = false;
    prSay(prPets().length ? '' : 'No one is up for playing right now. Sleeping pets and eggs stay in their rooms.');
    if (prPets().length) { prSpawn(performance.now()); if (prPets().length > 1) setTimeout(() => pr && prSpawn(performance.now()), 1800); }
    const loop = (now) => { if (!pr) return; prStep(now); prDraw(now); pr.loop = requestAnimationFrame(loop); };
    pr.loop = requestAnimationFrame(loop);
  }
  function closePlayroom() {
    if (pr) cancelAnimationFrame(pr.loop);
    pr = null; $('playroom').hidden = true; syncTabbar(); save();
  }
  $('prClose').onclick = closePlayroom;
  function prPets() { return state.pets.filter((q) => q.stage !== 'egg' && !q.away && !q.asleep && !hatching.has(q.id)); }
  let prLogAt = 0;
  let prHold = 0;
  function prSay(t, hold) {
    if (t && performance.now() < prHold && !hold) return;          // a message about a pet you called stays up for a moment
    if (hold) prHold = performance.now() + hold;
    if (t) { $('prLog').textContent = t; prLogAt = performance.now(); } else if (!$('prLog').textContent.trim() || $('prLog').textContent === '…') $('prLog').textContent = 'The playroom is open!'; }
  function prSpawn(now, who) {
    const here = new Set(pr.actors.map((a) => a.p)), free = prPets().filter((q) => !here.has(q));
    if (!free.length || (who && !free.includes(who))) return;
    const p = who || pick(free), fromLeft = Math.random() < 0.5;
    pr.actors.push({ p, x: fromLeft ? -FW : PW, tx: who ? PW / 2 - FW / 2 + (Math.random() * 30 - 15) : 8 + Math.random() * (PW - FW - 16), mode: 'walk', t0: now, until: 0, left: who ? 4 : 2 + Math.floor(Math.random() * 3), called: !!who });
    prSay(who ? `${p.name} heard you and comes running! 🏃` : `${p.name} wanders into the playroom`, who ? 2500 : 0);
  }
  // the pet buttons under the playroom: call a pet in, or get one that's already here excited
  function prRenderPets() {
    const box = $('prPets'), pets = state.pets.filter((q) => q.stage !== 'egg');
    box.innerHTML = pets.length ? pets.map((q) => `<button class="pr-pet" data-call="${q.id}" ${q.away || q.guest ? 'disabled' : ''}><canvas width="32" height="32"></canvas><span>${esc(q.name)}</span>${q.away ? '<small>away</small>' : q.asleep ? '<small>💤</small>' : ''}</button>`).join('')
      : '<p class="small center">Hatch a pet to fill the playroom!</p>';
    box.querySelectorAll('[data-call]').forEach((el) => {
      const q = state.pets.find((x) => x.id === el.dataset.call);
      thumb(el.querySelector('canvas'), petFile(q), q.asleep ? `${q.stage}_sleep` : `${q.stage}_happy`);
      el.onclick = () => callPet(q);
    });
  }
  function callPet(q) {
    if (!pr || !q || q.away) return;
    const now = performance.now();
    if (q.asleep) { tick(); q.asleep = false; cheerUp(q, -(persona(q).wake || 5)); save(); prRenderPets(); }
    const a = pr.actors.find((x) => x.p === q);
    if (a) {                       // already here: a happy little bounce and hearts
      if (a.mate && a.mate.mate === a) { a.mate.mate = null; a.mate.mode = 'idle'; a.mate.until = now + 800; }
      a.mate = null; a.act = { anim: 'happy', ms: 2600, path: (t) => ({ x: 32, y: -Math.abs(Math.sin(t * Math.PI * 4)) * 8 }), fx: 'thinkheart' };
      a.mode = 'skill'; a.t0 = now; a.until = now + 2600; a.left = Math.max(a.left, 2);
      q.stats.fun = clamp(q.stats.fun + 3); befriend(q, 2); sfx('happy');
      prSay(pick([`${q.name} is so excited to see you! 💖`, `${q.name} bounces with joy!`, `${q.name} wiggles happily! 🥰`]), 2500);
      return;
    }
    prSpawn(now, q); sfx('happy');
  }
  function prDecide(a, now) {
    const p = a.p, others = pr.actors.filter((b) => b !== a && b.mode === 'idle' && Math.abs(b.x - a.x) < 60);
    if (a.left-- <= 0) { a.mode = 'walk'; a.exit = true; a.tx = a.x < PW / 2 - FW / 2 ? -FW - 4 : PW + 4; prSay(`${p.name} heads back to their room`); return; }
    const r = Math.random();
    if (others.length && r < 0.4) {     // hang out with someone nearby
      const b = pick(others), side = a.x < b.x ? -1 : 1;
      a.mode = b.mode = 'hang'; a.mate = b; b.mate = a; a.t0 = b.t0 = now; a.until = b.until = now + 5000;
      a.tx = Math.max(0, Math.min(PW - FW, b.x + side * 20)); a.flip = side > 0; b.flip = side < 0; a.x = a.tx;
      const key = [a.p.id, b.p.id].sort().join();
      if (!pr.met[key]) { pr.met[key] = 1; befriend(a.p, 8); befriend(b.p, 8); cheerUp(a.p, 3); cheerUp(b.p, 3); }
      prSay(pick([`${a.p.name} and ${b.p.name} are hanging out 💞`, `${a.p.name} says hi to ${b.p.name}!`, `${a.p.name} and ${b.p.name} are playing together`]));
    } else if (r < 0.8 && petSkills(p).length) {    // show off a skill
      const k = pick(petSkills(p)), act = ACTS[k];
      a.mode = 'skill'; a.act = act; a.t0 = now; a.until = now + act.ms;
      prSay(act.t(p.name));
    } else if (r < 0.9) { a.mode = 'walk'; a.tx = 4 + Math.random() * (PW - FW - 8); }
    else { a.mode = 'idle'; a.t0 = now; a.until = now + 2500 + Math.random() * 3000; }
  }
  function prStep(now) {
    const dt = Math.min(50, now - (pr.last || now)); pr.last = now;
    if (now > pr.next) { pr.next = now + 4000 + Math.random() * 5000; if (pr.actors.length < Math.min(4, prPets().length)) prSpawn(now); }
    if (pr.actors.length > 6) { const extra = pr.actors.find((a) => !a.called && a.mode !== 'walk'); if (extra) { extra.mode = 'walk'; extra.exit = true; extra.tx = extra.x < PW / 2 ? -FW - 4 : PW + 4; } }
    for (const a of pr.actors.slice()) {
      if (!prPets().includes(a.p)) { pr.actors.splice(pr.actors.indexOf(a), 1); continue; }   // fell asleep, went to Grandma's…
      if (a.mode === 'walk') {
        const d = a.tx - a.x;
        a.flip = d < 0;
        if (Math.abs(d) <= PR_SPEED * dt) {
          a.x = a.tx;
          if (a.exit) { pr.actors.splice(pr.actors.indexOf(a), 1); continue; }
          a.mode = 'idle'; a.t0 = now; a.until = now + 1200 + Math.random() * 2000;
        } else a.x += Math.sign(d) * PR_SPEED * dt;
      } else if (now > a.until) {
        if (a.mode === 'hang' && a.mate && a.mate.mate === a) { a.mate.mate = null; a.mate.mode = 'idle'; a.mate.until = now + 800; }
        a.mate = null; a.act = null;
        prDecide(a, now);
      }
    }
    if (now - prLogAt > 6000) { prSay(prPets().length ? `${pr.actors.map((a) => a.p.name).join(', ') || 'Nobody'} ${pr.actors.length === 1 ? 'is' : 'are'} in the playroom` : 'Everyone is resting.'); prLogAt = now; }
  }
  function prDraw(now) {
    const x = pr.x;
    x.drawImage(pr.bg, 0, 0);
    for (const a of pr.actors.slice().sort((m, n) => m.x - n.x)) {
      const p = a.p, file = petFile(p), st = p.stage;
      let anim = `${st}_idle`, px = a.x, py = PR_Y, flip = !!a.flip, t = 0;
      if (a.mode === 'walk') anim = `${st}_walk`;
      else if (a.mode === 'hang') anim = `${st}_happy`;
      else if (a.mode === 'idle') anim = `${st}_${mood(p) === 'sad' ? 'sad' : 'idle'}`;
      else if (a.mode === 'skill' && a.act) {
        anim = `${st}_${a.act.anim}`; t = Math.min(1, (now - a.t0) / a.act.ms);
        const pt = a.act.path ? a.act.path(t) : a.act.at ? { x: 32, y: 0 } : null;
        if (pt) { px = a.x + (pt.x - 32); py = PR_Y + (pt.y || 0); if (pt.flip != null) flip = pt.flip; if (pt.hide) continue; }
        px = Math.max(-8, Math.min(PW - FW + 8, px));
      }
      drawFrame(x, file, anim, a.t0, now, Math.round(px), Math.round(py), flip);
      if (a.mode === 'skill' && a.act && a.act.fx && !NO_FX_HERE.has(a.act.fx)) { try { drawFx(x, a.act.fx, t, Math.round(px), Math.round(py), now); } catch {} }
      if (a.mode === 'hang' && a.mate && a.x < a.mate.x) {
        const hx = Math.round((a.x + a.mate.x) / 2 + FW / 2), k = Math.floor((now - a.t0) / 600) % 3;
        drawHeartOn(x, hx - 2, PR_Y + 6 - k * 3);
      }
    }
  }
  function drawHeartOn(c, hx, hy) {
    c.fillStyle = '#f0566e';
    c.fillRect(hx, hy, 2, 1); c.fillRect(hx + 3, hy, 2, 1); c.fillRect(hx - 1, hy + 1, 7, 1); c.fillRect(hx, hy + 2, 5, 1); c.fillRect(hx + 1, hy + 3, 3, 1); c.fillRect(hx + 2, hy + 4, 1, 1);
  }
  $('prScene').addEventListener('click', (e) => {
    if (!pr) return;
    const r = pr.c.getBoundingClientRect(), px = (e.clientX - r.left) * (PW / r.width), py = (e.clientY - r.top) * (SH / r.height);
    const hit = pr.actors.find((a) => px >= a.x + 4 && px <= a.x + FW - 4 && py >= PR_Y);
    if (!hit) return;
    const i = state.pets.indexOf(hit.p);
    closePlayroom();
    if (i >= 0) switchTo(i);
  });

  // ---------- UI sync ----------
  let msgUntil = 0, msgText = '';
  function say(t, ms = 2200) { msgText = t; msgUntil = performance.now() + ms; $('status').textContent = t; }
  function note(t) { msgText = t; msgUntil = performance.now() + 3500; }
  let toastTimer;
  function toast(t, ms = 2400) {
    const el = $('toast'); el.textContent = t; el.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, ms);
  }

  const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  let deferredInstall = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferredInstall = e; syncUI(); });

  function fmtLeft(ms) {
    const total = Math.ceil(ms / MIN), d = Math.floor(total / 1440), h = Math.floor((total % 1440) / 60), m = total % 60;
    return d ? `${d}d ${h}h` : h ? `${h}h ${m}m` : `${m}m`;
  }

  function syncUI() {
    const p = state.pet, egg = !p || p.stage === 'egg';
    const spName = p ? SP()[p.species].name : 'Puffling';
    $('petName').textContent = !p ? 'Pufflings' : egg ? eggLabel(p) : p.name;
    let stage = !p ? 'Pick an egg to begin' : egg ? 'Egg' : `${STAGE_LABEL[p.stage]} ${spName}`;
    if (p && p.stage === 'adult' && p.adultCoat) stage = `${SP()[p.species].coats[p.adultCoat].name} ${spName}`;
    if (p && p.asleep) stage += ' · sleeping';
    if (p && p.away) stage += ` · ${awayAt(p)}`;
    if (p && p.guest) stage += ' · 🎒 guest';
    $('petStage').textContent = stage;
    $('eggPanel').hidden = !p || !egg;
    $('petPanel').hidden = egg;
    $('actionsGrid').hidden = !!visit;
    $('visitBar').hidden = !visit;
    $('visitBar').classList.toggle('synced', !!(visit && visit.go));
    document.querySelectorAll('[data-vmode]').forEach((b) => b.classList.toggle('on', !!visit && visit.mode === b.dataset.vmode));
    bumpCoins();
    classLineAt = 0;
    syncTabbar();
    renderChips();
    if (!p) return;
    $('sleepBtn').innerHTML = p.asleep ? '<span>☀️</span>Wake' : '<span>🌙</span>Sleep';
    document.querySelectorAll('.actions button').forEach((b) => b.classList.toggle('dim', !!((p.asleep && !['sleep', 'book'].includes(b.dataset.act)) || (p.away && b.dataset.act !== 'book'))))   // !!: toggle(x, undefined) flips instead of setting);
    const hint = $('installHint');
    let framed = false; try { framed = window.self !== window.top; } catch { framed = true; }
    hint.hidden = isStandalone() || state.hintDismissed || framed;
    $('hintLead').textContent = egg ? 'add Pufflings to your Home Screen before it hatches.' : 'add Pufflings to your Home Screen so your save is kept.';
    $('installBtn').hidden = !deferredInstall;
    $('installHow').textContent = deferredInstall ? '' : isIOS() ? 'In Safari, tap Share, then "Add to Home Screen".' : 'Use your browser menu: "Install app" or "Add to Home screen".';
    updateBars();
  }

  function growthLine(p) {
    if (!GROWING.includes(p.stage)) return `Tricks learned: ${Object.values(p.tricks).filter((v) => v >= 3).length} of ${Object.keys(TRICKS).length}`;
    const next = p.stage === 'baby' ? 'a teen' : 'an adult';
    let t = `Grows into ${next} in ${fmtLeft(Math.max(0, p.stageLen - p.age) / state.speed)}${state.speed > 1 ? ` (at ${state.speed}× speed)` : ''}`;
    const days = growDay(p);
    const streak = days >= 2 ? rareFood(p, days) : null;   // on track so far
    if (streak && helpers()) t += ` · ${p.name}'s coat has a ${FOODS[streak].hint} shimmer…`;
    return t;
  }

  // Quick switcher between pets' rooms (shown once there are two or more pets).
  let chipsKey = '';
  function renderChips() {
    const el = $('petChips');
    const key = state.pets.map((q, i) => `${q.id}${q.name}${q.stage}${needsCare(q) ? 1 : 0}${i === state.active ? '*' : ''}`).join('|');
    if (key === chipsKey) return;
    chipsKey = key;
    el.hidden = state.pets.length < 2;
    el.innerHTML = state.pets.map((q, i) => `<button class="chip ${i === state.active ? 'on' : ''}" data-chip="${i}">${q.stage === 'egg' ? `🥚 ${esc(eggLabel(q))}` : esc(q.name)}${needsCare(q) ? '<i></i>' : ''}</button>`).join('');
    el.querySelectorAll('[data-chip]').forEach((b) => { b.onclick = () => switchTo(+b.dataset.chip); });
  }

  function updateBars() {
    const p = state.pet;
    if (!p) return;
    if (p.stage === 'egg') {
      $('eggBar').style.width = `${Math.min(100, (p.age / EGG_MS) * 100)}%`;
      const t = p.age >= EGG_MS ? 'Your egg is ready to hatch! Watch closely…' : 'Your egg is warming up. Tap it to give it a wiggle!';
      if ($('eggText').textContent !== t) $('eggText').textContent = t;
      return;
    }
    for (const k of ['hunger', 'energy', 'hygiene', 'fun']) {
      const v = p.stats[k], el = $(`bar-${k}`);
      el.style.width = `${Math.max(3, v)}%`;
      el.style.background = v < 25 ? 'var(--bad)' : v < 50 ? 'var(--warn)' : 'var(--good)';
    }
    $('growth').textContent = growthLine(p);
    const f = feeling(p), chip = $('feelChip'), ft = `${FEELINGS[f].e} ${FEELINGS[f].n}`;
    if (chip.dataset.f !== f) { chip.dataset.f = f; chip.innerHTML = `<span>Feeling</span> ${ft}`; chip.className = `feel-chip ${FEELINGS[f].no ? 'no' : f === 'lonely' ? 'lonely' : ''}`; }
    renderChips();
  }

  function updateStatus(now) {
    const p = state.pet;
    let t;
    if (visit && !(now < msgUntil)) t = VISIT_MODES[visit.mode].msg(p.name, visit.friend.n);
    else if (action && action.msg) t = action.msg;
    else if (now < msgUntil) t = msgText;
    else if (!p) t = 'Pick an egg to begin!';
    else if (p.away && p.away.th) t = `🎒 ${p.name} is ${awayAt(p)} for the weekend.`;
    else if (p.away) t = `${p.name} is at Grandma's House. Back in ${fmtLeft(Math.max(0, p.away.left) / state.speed)}.`;
    else if (p.stage === 'egg') t = '…';
    else {
      const f = feeling(p), m = mood();
      t = (Math.floor(now / 7000) % 3 === 2 && roomGrumble(p)) || (['grumpy', 'lonely', 'starving', 'overjoyed', 'tired'].includes(f) && !['dirty', 'hungry'].includes(m) || f === 'starving' ? FEELINGS[f].t(p.name) : MOOD_TEXT[m](p.name));
    }
    const el = $('status');
    if (el.textContent !== t) el.textContent = t;
  }


  // ---------- homework (classroom mode) ----------
  // In a classroom, the computer job becomes homework: the pet studies for up to 30 minutes, or until it's asked to do
  // something else. With a school desk it works at the desk, with a chalkboard it sometimes solves a problem on the board,
  // and with the class library it opens a book for reading time. The teacher can start homework for every pet at once.
  const HW_MS = 30 * MIN;
  const onHomework = (p) => !!(p && p.homework && Date.now() < p.homework && !p.asleep && !p.away && p.stage !== 'egg');
  const hasFurn = (p, key) => { const f = placed(p); return f.L === key || f.R === key; };
  function startHomework(p) { if (p && p.stage !== 'egg' && !p.away) { p.asleep = false; p.homework = Date.now() + HW_MS; } }
  function endHomeworkByTouch() { const p = state.pet; if (p && p.homework) { p.homework = 0; save(); } }
  function homeworkAct(p) {
    const a = homeworkAct0(p), k = a.fx === 'chalkmath' ? 'chalkboard' : a.front === 'desk' ? 'desk' : a.front === 'openbook' ? 'bookshelf' : '';
    return k && furnSide(p, k) ? sideAct(a, k, furnSide(p, k)) : a;
  }
  function homeworkAct0(p) {
    const n = p.name, r = Math.random(), desk = hasFurn(p, 'desk');
    if (hasFurn(p, 'chalkboard') && r < 0.25) return { t: `${n} solves a problem on the chalkboard`, anim: 'playful', ms: 5500, at: { x: 50, y: 0 }, fx: 'chalkmath' };
    if (hasFurn(p, 'bookshelf') && r < 0.5) return { t: `📖 Reading time! ${n} opens a book`, anim: 'idle', ms: 7000, at: { x: desk ? 40 : 30, y: 0 }, front: 'openbook' };
    if (desk) return { t: `${n} is doing homework at the desk ✏️`, anim: 'idle', ms: 8000, at: { x: 2, y: -14 }, front: 'desk' };
    return { t: `${n} is doing homework ✏️`, anim: 'idle', ms: 8000, at: { x: 30, y: 0 }, front: 'worksheet' };
  }
  function homeworkTick() {
    const p = state.pet;
    if (!p || !p.homework) return;
    if (!onHomework(p)) {
      if (Date.now() >= p.homework) { p.homework = 0; cheerUp(p, 5); say(`📚 ${p.name} finished their homework! Great work!`, 3500); save(); }
      return;
    }
    if (action || visit || touchBusy() || !sheetWrap.hidden || document.hidden) return;
    const a = homeworkAct(p), left = Math.max(1, Math.ceil((p.homework - Date.now()) / MIN));
    play(`${p.stage}_${a.anim}`, a.ms, { msg: `${a.t} · ${left} min left`, at: a.at, fx: a.fx, front: a.front, hw: true, sfx: null });
  }
  function doHomework() {
    const p = state.pet, n = p.name;
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    const no = trickRefusal(p);
    if (no) return refuse(p, no.replace('tricks', 'homework'));
    if (p.stats.energy < 8) return say(`${n} is too tired for homework. Try a nap.`);
    action = null;
    if (workLeft()) {
      state.workDay.n++;
      const c = earn(isMember() ? ADS.reward : ADS.noAdReward, true);
      toast(`📚 Homework time! +${c} coins`, 3000);
    } else toast(`📚 Extra practice! (No more coins from homework today.)`, 3000);
    bump({ energy: -6, fun: 4 });
    startHomework(p);
    save(); syncUI();
  }
  function homeworkForAll() {
    let n = 0;
    for (const q of state.pets) if (q.stage !== 'egg' && !q.away) { startHomework(q); n++; }
    action = null; save(); syncUI(); closeSheet();
    toast(`📚 Homework time! ${n} pet${n === 1 ? ' is' : 's are'} studying for 30 minutes.`, 3500);
  }

  // ---------- boredom: pets entertain themselves when left alone ----------
  let lastTouch = performance.now(), nextBored = 9000;
  addEventListener('pointerdown', () => { lastTouch = performance.now(); }, { passive: true });
  function pickActivity(p) {
    const opts = [];
    for (const a of speciesActs(p.species)) opts.push(ACTS[a], ACTS[a]);
    const swap = spInfo(p.species).swap || {};
    for (const a of persona(p).acts) opts.push(ACTS[swap[a] || a]);
    const f = placed(p);
    for (const side of ['L', 'R']) if (f[side]) { const fa = sideAct(furnAct(f[side], p), f[side], side); if (fa) opts.push(fa, fa, fa); }
    return pick(opts.filter(Boolean));
  }
  function maybeBored(now) {
    const p = state.pet;
    if (!p || p.stage === 'egg' || p.asleep || p.away || action || visit || touchBusy() || !sheetWrap.hidden || !$('scanner').hidden || document.hidden) return;
    if (!['idle', 'playful'].includes(mood()) || p.stats.energy < 25) return;   // tired pets just lie there
    if (now - lastTouch < nextBored) return;
    lastTouch = now; nextBored = 7000 + Math.random() * 8000;
    if (touchTip(p)) return;
    const a = pickActivity(p);
    if (!a) return;
    play(`${p.stage}_${a.anim}`, a.ms, { msg: a.t(p.name), path: a.path, at: a.at, fx: a.fx, front: a.front, frame: a.frame, bored: true });
    p.stats.fun = clamp(p.stats.fun + 1);
  }

  // ---------- visits: hang out, play or do tricks together until you say goodbye ----------
  let visit = null;   // { friend, mate, playdate, mode, start, modeStart, lastBump, onEnd }
  const VISIT_MODES = {
    hang:   { msg: (a, b) => `${a} and ${b} are hanging out`, bump: { fun: 2 } },
    play:   { msg: (a, b) => `${a} and ${b} are playing together!`, bump: { fun: 5, energy: -2, hygiene: -1 } },
    tricks: { msg: (a, b) => `${a} and ${b} are doing tricks together! ✨`, bump: { fun: 4, energy: -2 } },
    dance:  { msg: () => (visit && visit.game && visit.game.text) || '💃 Dance party!', bump: { fun: 5, energy: -2 } },
    hide:   { msg: () => (visit && visit.game && visit.game.text) || '🙈 Hide and seek!', bump: { fun: 5, energy: -1 } },
    tug:    { msg: () => (visit && visit.game && visit.game.text) || '🪢 Tug-of-war!', bump: { fun: 5, energy: -2 } },
    cheer:  { msg: () => (visit && visit.game && visit.game.text) || 'Great job!', bump: { fun: 2 } },
  };
  function startVisit(friend, opts = {}) {
    const p = state.pet;
    closeSheet();
    if (!p || p.stage === 'egg' || p.away) return;
    if (p.asleep) { if (opts.playdate) p.asleep = false; else return say(`Shh… ${p.name} is sleeping.`); }
    if (p.stats.energy < 6 && !opts.playdate) return say(`${p.name} is too tired for a visit. Try a nap first.`);
    action = null; resetTouch(); p.homework = 0;
    const now = performance.now();
    visit = { friend, mate: opts.mate || null, playdate: !!opts.playdate, go: opts.go || 0, mode: opts.mode || 'hang', start: now, modeStart: now, lastBump: now, onEnd: opts.onEnd,
      game: opts.game && opts.go && GAMES[opts.game] ? newGame(opts.game, opts.go) : null, fx: [] };
    if (opts.room) liveStart(opts.room);
    bump({ fun: 10 + (persona(p).visit || 0) });
    befriend(p, persona(p).social ? 60 : 35 + (persona(p).visit || 0)); cheerUp(p, persona(p).social ? 15 : 5);
    if (visit.mate) { visit.mate.stats.fun = clamp(visit.mate.stats.fun + 10); befriend(visit.mate, 35); }
    save(); syncUI();
  }
  // Doing tricks together: roll over (2.6 s), catch their breath (2 s), play dead (2.6 s), rest (2 s), repeat.
  function trickAt(ms) {
    const c = ms % 9200;
    return c < 2600 ? 'roll' : c < 4600 ? null : c < 7200 ? 'dead' : null;
  }
  function setVisitMode(mode) {
    if (!visit || visit.go) return;
    visit.mode = mode; visit.modeStart = performance.now(); lastTouch = performance.now();
    visit.game = GAMES[mode] ? newGame(mode, wallNow()) : null;
    syncUI();
  }
  function endVisit(quiet) {
    if (!visit) return;
    const v = visit; visit = null;
    liveStop(); syncLiveBar();
    if (!quiet) { earn(3); toast(`👋 ${v.friend.n} waved goodbye. See you next time!`, 2600); }
    save(); syncUI();
    if (v.onEnd && !quiet) v.onEnd();
  }
  // A QR playdate runs on the wall clock from the agreed start time, so both phones match:
  // 20 seconds each of play, hanging out and tricks, then both say goodbye at the same moment.
  // With a game picked, the game comes first, then a cheer, then the usual play, hang out and tricks.
  const SYNC_MODES = ['play', 'hang', 'tricks'];
  const gameOffset = (v) => (v.game ? v.game.len + CHEER_MS : 0);
  function syncMode(v) {
    const e = Math.max(0, wallNow() - v.go);
    if (v.game && e < v.game.len) return v.game.kind;
    if (v.game && e < v.game.len + CHEER_MS) return 'cheer';
    return SYNC_MODES[Math.floor((e - gameOffset(v)) / 20000) % SYNC_MODES.length];
  }
  function visitTick(now) {
    if (!visit) return;
    const p = state.pet;
    if (!p) { visit = null; return; }
    if (visit.go) {
      syncLiveBar();
      if (wallNow() > visit.go + PLAYDATE_LEN) return endVisit();
      const m = syncMode(visit);
      if (m !== visit.mode) { if (GAMES[visit.mode] && !GAMES[m]) finishGame(); visit.mode = m; syncUI(); }
    } else if (visit.game) {
      if (GAMES[visit.mode] && wallNow() - visit.game.base > visit.game.len) { finishGame(); visit.mode = 'cheer'; visit.modeStart = now; syncUI(); }
      else if (visit.mode === 'cheer' && now - visit.modeStart > CHEER_MS) { visit.game = null; setVisitMode('hang'); }
    }
    if (now - visit.lastBump > 5000) {
      visit.lastBump = now;
      const b = VISIT_MODES[visit.mode].bump;
      for (const pet of [p, visit.mate].filter(Boolean)) { for (const k in b) pet.stats[k] = clamp(pet.stats[k] + b[k]); befriend(pet, persona(pet).social && !visit.mate ? 7 : 4); }
      if (p.stats.energy < 5) say(`${p.name} is getting sleepy. Time to say goodbye?`, 3500);
    }
  }
  function renderVisit(now, p, file, y) {
    if (visit.go) return renderSyncedVisit(now, p, file, y);
    const f = visit.friend, ffile = coatFile(f.sp, f.c), k = now - visit.modeStart, mine = p.stage;
    if (visit.game && gameMode(visit.mode)) return renderGame(now, { file, s: mine, sp: p.species, n: p.name, mine: true }, { file: ffile, s: f.s, sp: f.sp, n: f.n }, y, visit.mode);
    let a1 = `${mine}_idle`, a2 = `${f.s}_idle`, fx1 = null, fx2 = null, hearts = visit.playdate;
    if (visit.mode === 'hang') {
      // bored together: they take turns doing their own species' thing, then doze off side by side
      const phase = Math.floor(k / 3500) % 4, turn = Math.floor(k / 14000);
      const one = (sp, stage) => { const list = speciesActs(sp); const a = ACTS[list[turn % Math.max(1, list.length)]]; return a ? { anim: `${stage}_${a.path ? 'happy' : a.anim}`, fx: a.path ? null : a.fx } : null; };
      if (phase === 0) { const a = one(p.species, mine); if (a) { a1 = a.anim; fx1 = a.fx; } }
      if (phase === 2) { const a = one(f.sp, f.s); if (a) { a2 = a.anim; fx2 = a.fx; } }
      if (phase === 3) { a1 = `${mine}_sleep`; a2 = `${f.s}_sleep`; }
    } else if (visit.mode === 'play') {
      const phase = Math.floor(k / 3000) % 2;
      a1 = phase ? `${mine}_happy` : `${mine}_playful`; a2 = phase ? `${f.s}_playful` : `${f.s}_happy`; hearts = true;
    } else {
      const trick = trickAt(k);
      if (trick) { a1 = `${mine}_trick_${trick}`; a2 = `${f.s}_trick_${trick}`; fx1 = 'sparkles'; } else { a1 = `${mine}_happy`; a2 = `${f.s}_happy`; }
    }
    drawSprite(file, a1, visit.modeStart, now, 12, y, false);
    drawSprite(ffile, a2, visit.modeStart - 400, now, 52, y, true);
    if (fx1) drawFx(ctx, fx1, (k % 3500) / 3500, 12, y, now);
    if (fx2) drawFx(ctx, fx2, (k % 3500) / 3500, 52, y, now);
    if (hearts) for (let i = 0; i < 3; i++) { const t = ((now - visit.start) / 1000 * 0.7 + i / 3) % 1; drawHeart(Math.round(45 + Math.sin((t + i) * 6) * 4), Math.round(42 - t * 34)); }
  }
  // Same picture on both phones: the pet with the smaller id always stands on the left and goes first.
  function renderSyncedVisit(now, p, file, y) {
    const f = visit.friend, me = { sp: p.species, s: p.stage, file, id: p.id || '', n: p.name, mine: true };
    const them = { sp: f.sp, s: f.s, file: coatFile(f.sp, f.c), id: f.i || '~', n: f.n };
    const [L, R] = me.id <= them.id ? [me, them] : [them, me];
    const wall = wallNow(), mode = syncMode(visit), left = Math.max(0, Math.ceil((visit.go + PLAYDATE_LEN - wall) / 1000));
    const clock = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
    if (gameMode(mode)) {
      renderGame(now, L, R, y, mode);
      drawLiveFx(now, y);
      if (now - lastStatusSet > 900) { lastStatusSet = now; say(`${visit.game.text} · ${clock}`, 1200); }
      return;
    }
    const el = Math.max(0, wall - visit.go - gameOffset(visit)), k = el % 20000;
    const t0 = now - k;          // same frame timing on both phones
    let aL = `${L.s}_idle`, aR = `${R.s}_idle`, fxL = null, fxR = null, hearts = true;
    if (mode === 'hang') {
      const phase = Math.floor(k / 5000) % 4;
      const one = (q) => { const list = speciesActs(q.sp); const a = ACTS[list[0]]; return a ? { anim: `${q.s}_${a.path ? 'happy' : a.anim}`, fx: a.path ? null : a.fx } : null; };
      if (phase === 0) { const a = one(L); if (a) { aL = a.anim; fxL = a.fx; } }
      if (phase === 2) { const a = one(R); if (a) { aR = a.anim; fxR = a.fx; } }
      if (phase === 3) { aL = `${L.s}_sleep`; aR = `${R.s}_sleep`; hearts = false; }
    } else if (mode === 'play') {
      const phase = Math.floor(k / 2500) % 2;
      aL = phase ? `${L.s}_happy` : `${L.s}_playful`; aR = phase ? `${R.s}_playful` : `${R.s}_happy`;
    } else {
      const trick = trickAt(k);
      if (trick) { aL = `${L.s}_trick_${trick}`; aR = `${R.s}_trick_${trick}`; fxL = 'sparkles'; fxR = 'sparkles'; } else { aL = `${L.s}_happy`; aR = `${R.s}_happy`; }
    }
    drawSprite(L.file, aL, t0, now, 12, y, false);
    drawSprite(R.file, aR, t0, now, 52, y, true);
    if (fxL) drawFx(ctx, fxL, (k % 5000) / 5000, 12, y, now);
    if (fxR) drawFx(ctx, fxR, (k % 5000) / 5000, 52, y, now);
    if (hearts) for (let i = 0; i < 3; i++) { const t = (wall / 1000 * 0.7 + i / 3) % 1; drawHeart(Math.round(45 + Math.sin((t + i) * 6) * 4), Math.round(42 - t * 34)); }
    drawLiveFx(now, y);
    if (now - lastStatusSet > 900) { lastStatusSet = now; say(`${VISIT_MODES[mode].msg(L.n, R.n)} · ${clock}`, 1200); }
  }
  let lastStatusSet = 0;
  document.querySelectorAll('[data-vmode]').forEach((b) => { b.onclick = () => setVisitMode(b.dataset.vmode); });
  $('endVisit').onclick = () => endVisit();

  // ---------- memberships, packs and gifts (signed codes) ----------
  // A code is <payload>.<signature>. The admin page signs it with the private key; the game checks it with
  // the public key in config.js, so no server or account is needed and nothing about the child is stored.
  const CFG = window.PUFFLING_CONFIG || { plans: {}, packs: {}, furniture: {} };
  const BASE_ROOMS = 4, MAX_ROOMS = 8;
  const b64uBytes = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
  let pubKey = null;
  async function verifyCode(raw) {
    const m = String(raw).trim().match(/([A-Za-z0-9_-]{10,})\.([A-Za-z0-9_-]{40,})/);
    if (!m || !window.crypto || !crypto.subtle || !CFG.publicKey) return null;
    try {
      pubKey = pubKey || await crypto.subtle.importKey('jwk', CFG.publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pubKey, b64uBytes(m[2]), new TextEncoder().encode(m[1]));
      return ok ? JSON.parse(new TextDecoder().decode(b64uBytes(m[1]))) : null;
    } catch { return null; }
  }
  // Admin "view as": pretend to be a free player, a paid individual, a family parent or member, or a teacher.
  const VIEW_AS = { free: { n: '🆓 Free player', plans: [] }, individual: { n: '👤 Paid Individual', plans: ['individual'] },
    familyParent: { n: '👪 Family: parent', plans: ['family'] }, familyMember: { n: '🧒 Family: member device', plans: ['family'] }, teacher: { n: '🧑‍🏫 Teacher (Classroom)', plans: ['classroom'] } };
  const viewAs = () => (isAdmin() && VIEW_AS[state.viewAs] ? state.viewAs : '');
  const planUntil = (k) => (viewAs() ? (VIEW_AS[viewAs()].plans.includes(k) ? Date.now() + 365 * DAY : 0)
    : Math.max((state.plans && state.plans[k] && state.plans[k].until) || 0, (state.storePlans && state.storePlans[k]) || 0));
  const isPlan = (k) => planUntil(k) > Date.now();
  const isMember = () => isPlan('individual') || isPlan('family') || isPlan('classroom');
  const isClassroom = () => isPlan('classroom');
  const hasPack = (k) => (viewAs() === 'free' ? false : !!((state.packs && state.packs[k]) || (state.storePacks && state.storePacks[k])));
  const hasDeluxe = () => isMember() || hasPack('deluxe');
  // A classroom gets the whole house (8 rooms); other memberships add 2 rooms.
  const maxRooms = () => isClassroom() ? MAX_ROOMS : Math.min(MAX_ROOMS, BASE_ROOMS + (isMember() ? 2 : 0) + (hasPack('rooms2') ? 2 : 0) + (hasPack('rooms4') ? 4 : 0));
  const revoked = new Set();
  async function loadRevoked() {
    try {
      const j = await (await fetch('revoked.json', { cache: 'no-cache' })).json();
      for (const id of j.ids || []) revoked.add(id);
      for (const [k, v] of Object.entries(state.plans)) if (revoked.has(v.id)) delete state.plans[k];
      for (const [k, v] of Object.entries(state.packs)) if (revoked.has(v)) delete state.packs[k];
      if (state.owner && revoked.has(state.owner.id)) delete state.owner;
      if (state.admin && revoked.has(state.admin.id)) { delete state.admin; delete state.viewAs; syncUI(); }
      save(); syncUI();
    } catch { /* offline: keep what we have */ }
  }
  const FAMILY_SEATS = 6;
  // A family membership is one signed code with 6 "seats": <code>.s1 … <code>.s6, one per family member.
  // With the code server (config.js codeServer) each seat works on one phone only; without it, it's the honor system.
  const serverUrl = (file) => (CFG0.codeServer ? CFG0.codeServer.replace(/\/?$/, '/') + file : '');
  const codeOnly = (raw) => (String(raw).match(/([A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{40,})/) || [])[1] || '';
  const seatOf = (raw) => +((String(raw).match(/[A-Za-z0-9_-]{40,}\.s(\d{1,2})\b/) || [])[1] || 0);
  const deviceId = () => state.deviceId || (state.deviceId = `d${newId()}${newId()}`);
  async function claimSeat(code, seat, seats = FAMILY_SEATS) {
    if (!serverUrl('claim.php')) return { ok: true, seat: seat || 1 };
    try {
      const r = await fetch(serverUrl('claim.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ code, seat: seat || null, device: deviceId(), kind: deviceKind() }) });
      const j = await r.json();
      if (j.ok) return { ok: true, seat: j.seat };
      if (seats === 1 && (j.error === 'used' || j.error === 'full')) return { ok: false, msg: 'That membership code is already in use on another phone or tablet. It works on one device.' };
      return { ok: false, msg: j.error === 'used' ? 'That family code was already used on another phone. Ask for one of the other codes.'
        : j.error === 'full' ? 'All the family spots are taken. A grown-up can check which phones use them in Memberships.'
        : j.error === 'revoked' ? 'This code is no longer active.' : "That code didn't work." };
    } catch { return { ok: false, msg: seats === 1 ? 'Connect to the internet to turn on this membership, then try again.' : 'Connect to the internet to add this phone to the family membership, then try again.' }; }
  }

  async function redeem(raw) {
    const c = await verifyCode(raw);
    if (!c || !c.id || !c.k) return toast("That code didn't work. Make sure the whole code was copied.", 3500);
    if (state.redeemed.includes(c.id)) return toast('This code was already used on this device.', 3000);
    if (revoked.has(c.id)) return toast('This code is no longer active.', 3000);
    // a secret pet that isn't in this app yet: fetch it from the website first
    if (c.k === 'egg' && c.p && !SP()[c.p]) {
      toast('⬇️ Getting your special pet…', 6000);
      try { await importChars([c.p]); } catch { return toast("Couldn't download that pet. Check the internet connection and try again.", 4500); }
    }
    if (c.k === 'owner' && NATIVE) { try { await importChars((d) => d.group === 'secret'); } catch { /* the pass still works; pets can come later */ } }
    let seat = 0;
    if (c.k === 'plan' && c.m) {
      const cl = await claimSeat(codeOnly(raw), seatOf(raw), c.m);
      if (!cl.ok) return toast(cl.msg, 5000);
      seat = cl.seat;
    }
    let msg = '';
    if (c.k === 'plan' && CFG.plans[c.p]) {
      const first = !isMember(), cur = state.plans[c.p];
      const until = Math.max(cur ? cur.until : 0, c.u || 0);
      const raw1 = (String(raw).match(/([A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{40,})/) || [])[1];
      state.plans[c.p] = { until, id: c.id, code: raw1, seats: c.m || 0, seat, renew: c.r ? 1 : 0 };
      if (first) earn(500, true);   // every device that turns a membership on gets 500, family seats included
      msg = `${CFG.plans[c.p].e} ${CFG.plans[c.p].n} is on until ${new Date(until).toLocaleDateString()}!`;
    } else if (c.k === 'pack' && CFG.packs[c.p]) {
      const key = c.p === 'season' ? `season:${c.s || (activeSeasons()[0] || {}).key || 'any'}` : c.p;
      state.packs[key] = c.id;
      msg = `${CFG.packs[c.p].e} ${CFG.packs[c.p].n} unlocked!`;
    } else if (c.k === 'coins' && c.q > 0) {
      earn(Math.min(1000000, c.q | 0), true); msg = `🪙 ${Math.min(1000000, c.q | 0)} coins added!`;
    } else if (c.k === 'egg' && SP()[c.p]) {
      state.eggGifts.push({ sp: c.p, id: c.id }); msg = `🎁 A ${SP()[c.p].name} egg is waiting! Add a room in the 🏠 house to hatch it.`;
    } else if (c.k === 'admin') {
      state.admin = { id: c.id, at: Date.now() }; msg = '🛠️ Admin tools on! Look for 🛠️ Admin in the bottom bar.';
    } else if (c.k === 'owner') {
      state.owner = { id: c.id, at: Date.now() }; msg = '🔑 Owner pass on! Every seasonal and secret egg is yours to hatch, anytime.';
    } else if (c.k === 'furn' && FURN[c.p]) {
      state.furn[vkey(c.p, '')] = (state.furn[vkey(c.p, '')] || 0) + Math.max(1, c.q | 0); msg = `${FURN[c.p].e} ${FURN[c.p].n} added to your furniture!`;
    } else {
      return toast("That code isn't for this version of Pufflings. Try updating the app.", 3500);
    }
    state.redeemed.push(c.id);
    save(); closeSheet(); syncUI(); toast(msg, 4500);
  }

  // ---------- seasonal eggs ----------
  let SEASONS = null;   // seasons.json
  function activeSeasons(date = new Date()) {
    if (!SEASONS || !atlas) return [];
    const out = [];
    for (const s of SEASONS.seasons || []) {
      const [sm, sd] = s.start.split('-').map(Number), [em, ed] = s.end.split('-').map(Number);
      for (const Y of [date.getFullYear() - 1, date.getFullYear()]) {
        const start = new Date(Y, sm - 1, sd), endY = (em < sm || (em === sm && ed < sd)) ? Y + 1 : Y, end = new Date(endY, em - 1, ed, 23, 59, 59);
        if (date < start || date > end) continue;
        const first = s.firstYear || SEASONS.cycleStart || Y;
        if (Y < first) continue;                                   // this season hasn't launched yet
        const n = s.years.length, cycle = (Y - first) % n;         // year 1, year 2, then repeat
        const eggs = [...new Set([...(s.years[cycle] || []), ...(s.encore || [])])].filter((k) => SP()[k]);
        if (eggs.length) out.push({ ...s, key: `${s.id}-${Y}`, end, eggs });
      }
    }
    return out;
  }
  const seasonOpen = (season) => isMember() || hasPack(`season:${season.key}`);

  // A season starts on its own at local midnight on its start date (seasons.json). The first time the game sees a
  // season that's live, it plays a little announcement: the new eggs wobble, hatch, and show who's inside.
  let announcing = false;
  function checkNewSeason() {
    if (announcing || !atlas || !SEASONS) return;
    if (!state.seenSeasons) state.seenSeasons = {};
    const fresh = activeSeasons().filter((s) => !state.seenSeasons[s.key]);
    if (!fresh.length) return;
    fresh.forEach((s) => { state.seenSeasons[s.key] = Date.now(); });
    save();
    if (!state.pets.length) return;                 // brand-new players see the eggs in the egg picker right away
    if (!sheetWrap.hidden || visit) { fresh.forEach((s) => { delete state.seenSeasons[s.key]; }); return; }   // try again later
    announceSeason(fresh[0]);
  }
  const SEASON_FX = { winter: '❄️', snowdays: '❄️', valentine: '💗', lucky: '🍀', spring: '🌸', garden: '🌼', summer: '🫧', school: '✏️', halloween: '🍂', harvest: '🍁' };
  function announceSeason(s) {
    announcing = true;
    const fx = SEASON_FX[s.id] || '✨', open = seasonOpen(s);
    const el = document.createElement('div');
    el.className = 'announce';
    el.innerHTML = `<div class="ann-fall">${Array.from({ length: 18 }, (_, i) => `<span style="left:${(i * 37) % 100}%;animation-delay:${(i * 0.37) % 4}s;animation-duration:${4 + (i % 5)}s">${fx}</span>`).join('')}</div>
      <div class="ann-card">
        <div class="ann-kicker">New seasonal eggs!</div>
        <h2>${s.e} ${esc(s.n)} eggs are here</h2>
        <div class="ann-eggs">${s.eggs.map((k, i) => `<div class="ann-egg" data-i="${i}"><canvas width="32" height="32" data-sp="${k}"></canvas><span>${esc(SP()[k].name)}</span></div>`).join('')}</div>
        <p class="small">${open ? 'You can hatch every one of them!' : 'Pick one for free!'} Hatching until ${s.end.toLocaleDateString(undefined, { month: 'long', day: 'numeric' })}.</p>
        <div class="seg"><button class="btn primary" id="annGo">🥚 See the eggs</button><button class="btn" id="annLater">Later</button></div>
      </div>`;
    document.body.appendChild(el);
    const t0 = performance.now(), cvs = [...el.querySelectorAll('canvas')];
    const frameOf = (anim, ms, loop) => { const a = atlas.animations[anim]; let f = Math.floor((ms / 1000) * a.fps); f = loop ? f % a.frames : Math.min(f, a.frames - 1); return { a, f }; };
    let raf = 0;
    const draw = (now) => {
      cvs.forEach((c, i) => {
        const k = c.dataset.sp, img = sheet(coatFile(k, normalCoats(k)[0])), t = now - t0 - i * 700, box = c.parentNode;
        if (!img) return;
        const x = c.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 32, 32);
        let pick;
        const happy = resolveAnim(coatFile(k, normalCoats(k)[0]), 'baby_happy');
        if (t < 1800) pick = frameOf('egg_idle', Math.max(0, t) * (t > 900 ? 2.5 : 1), true);   // wobble, faster and faster
        else if (t < 2800) pick = frameOf('egg_hatch', t - 1800, false);
        else { pick = frameOf(happy, t - 2800, true); box.classList.add('hatched'); }
        x.drawImage(img, pick.f * 32, pick.a.row * 32, 32, 32, 0, 0, 32, 32);
      });
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    const close = () => { cancelAnimationFrame(raf); el.classList.add('out'); setTimeout(() => { el.remove(); announcing = false; }, 300); };
    el.querySelector('#annLater').onclick = close;
    el.querySelector('#annGo').onclick = () => {
      close();
      if (state.pets.length < maxRooms()) openEggPicker(false);
      else { toast('Your house is full! Move a pet to the Meadow or add rooms to hatch a seasonal egg.', 4500); openHouse(); }
    };
  }

  // ---------- parental gate ----------
  // Grown-up check before buying and grown-up screens. Classrooms use the teacher PIN; a parent can set a
  // parent PIN instead of the times-table question. A forgotten PIN is reset after a harder grown-up question.
  const pinKind = () => (classroomOn() && state.classroom.pin ? 'teacher' : !classroomOn() && state.parentPin ? 'parent' : '');
  const pinOf = (k) => (k === 'teacher' ? state.classroom.pin : state.parentPin);
  const PIN_NAME = { teacher: 'Teacher PIN', parent: 'Parent PIN' };
  function gate(then) {
    const k = pinKind();
    if (k) {
      return openSheet(`🔒 ${PIN_NAME[k]}`, `<input class="field" id="gpin" type="password" inputmode="numeric" maxlength="6" placeholder="${PIN_NAME[k]}" autocomplete="off">
        <button class="btn primary" id="gok">Continue</button><button class="linkbtn" id="gforgot">Forgot the PIN?</button>`, (b) => {
        const go = () => { if (b.querySelector('#gpin').value === pinOf(k)) then(); else toast('That PIN is not right.'); };
        b.querySelector('#gok').onclick = go; b.querySelector('#gpin').onkeydown = (e) => { if (e.key === 'Enter') go(); };
        b.querySelector('#gforgot').onclick = () => forgotPin(k, then);
      });
    }
    mathGate(then);
  }
  function mathGate(then, hard) {
    const a = hard ? 12 + Math.floor(Math.random() * 28) : 6 + Math.floor(Math.random() * 4), c = hard ? 12 + Math.floor(Math.random() * 8) : 6 + Math.floor(Math.random() * 4);
    openSheet('Grown-ups only', `<p class="small">${hard ? 'To make a new PIN, a grown-up needs to answer this.' : 'Please ask a grown-up to answer this.'}</p>
      <p class="center gate-q">${a} × ${c} = ?</p>
      <input class="field" id="gans" inputmode="numeric" maxlength="4" autocomplete="off">
      <button class="btn primary" id="gok">Continue</button>`, (b) => {
      const go = () => { if (+b.querySelector('#gans').value === a * c) then(); else { closeSheet(); toast('Not quite. Ask a grown-up!'); } };
      b.querySelector('#gok').onclick = go; b.querySelector('#gans').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    });
  }
  function forgotPin(k, then) { mathGate(() => newPin(k, then), true); }
  // Make or change a PIN (4 to 6 digits, typed twice). then: where to go afterwards.
  function newPin(k, then) {
    const had = !!pinOf(k);
    openSheet(`🔒 ${had ? 'New' : 'Make a'} ${PIN_NAME[k].toLowerCase()}`, `<p class="small">${k === 'teacher' ? 'The teacher PIN protects Settings, the shop and Teacher tools.' : 'The parent PIN is asked before buying something and before grown-up screens, instead of the times-table question.'} Use 4 to 6 numbers, and keep it somewhere safe.</p>
      <input class="field" id="np1" type="password" inputmode="numeric" maxlength="6" placeholder="New PIN" autocomplete="off">
      <input class="field" id="np2" type="password" inputmode="numeric" maxlength="6" placeholder="Type it again" autocomplete="off">
      <button class="btn primary" id="npSave">Save PIN</button>${k === 'parent' && had ? '<button class="btn" id="npOff">Turn off the parent PIN</button>' : ''}`, (b) => {
      b.querySelector('#npSave').onclick = () => {
        const v = b.querySelector('#np1').value.trim();
        if (!/^\d{4,6}$/.test(v)) return toast('Use 4 to 6 numbers.');
        if (v !== b.querySelector('#np2').value.trim()) return toast("The two PINs don't match.");
        if (k === 'teacher') { state.classroom.pin = v; teacherOk = performance.now() + 10 * MIN; } else state.parentPin = v;
        save(); toast(`🔒 ${PIN_NAME[k]} saved.`);
        if (then) then(); else openSettings();
      };
      const off = b.querySelector('#npOff');
      if (off) off.onclick = () => { delete state.parentPin; save(); toast('Parent PIN turned off.'); openSettings(); };
    });
  }

  // ---------- furniture shop ----------
  const included = (k) => !!(FURN[k] && ((FURN[k].member && hasDeluxe()) || (FURN[k].edu && isClassroom())));
  // A colored piece is its own item in the inventory: "beanbag:pink". "classic" is the original look.
  const COLOR_NAMES = { classic: 'Classic', blue: 'Blue', pink: 'Pink', green: 'Green', yellow: 'Yellow', purple: 'Purple', red: 'Red' };
  const vkey = (k, c) => (FURN[k] && FURN[k].colors ? `${k}:${c || 'classic'}` : k);
  const vsplit = (vk) => { const [k, c] = String(vk).split(':'); return { k, c: c && c !== 'classic' ? c : '' }; };
  const pieceKey = (q, side) => { const k = placed(q)[side]; return k ? vkey(k, q.fcol && q.fcol[side]) : ''; };
  const owned = (vk) => (state.furn[vk] || 0) + (!vk.includes(':') && included(vk) ? 1 : 0);
  const ownedAll = (k) => Object.keys(state.furn).filter((x) => x === k || x.startsWith(`${k}:`)).reduce((n, x) => n + (state.furn[x] || 0), 0) + (included(k) ? 1 : 0);
  const sideOk = (k, side) => !!FURN[k] && (!FURN[k].fixed || FURN[k].slot === side);
  const mirrored = (k, side) => !!FURN[k] && FURN[k].slot !== side;
  function migrateFurn() {         // older saves: uncolored beanbags etc. become "classic", and recolored pieces get their own color
    for (const k of Object.keys(FURN)) if (FURN[k].colors && state.furn[k]) { state.furn[`${k}:classic`] = (state.furn[`${k}:classic`] || 0) + state.furn[k]; delete state.furn[k]; }
    for (const q of state.pets) for (const side of ['L', 'R']) {
      const c = q.fcol && q.fcol[side], k = placed(q)[side];
      if (k && c && FURN[k] && FURN[k].colors && !state.furn[`${k}:${c}`] && state.furn[`${k}:classic`]) { state.furn[`${k}:classic`]--; state.furn[`${k}:${c}`] = 1; }
    }
  }
  const sellPrice = (k) => Math.round((FURN[k] ? FURN[k].price : 0) * 0.1);
  // the two furniture spots in a pet's room, as dropdowns (pet profile and the shop)
  function furnSlotsHtml(p) {
    const other = (side) => pieceKey(p, side === 'L' ? 'R' : 'L');
    return `<div class="furn-slots">${['L', 'R'].map((side) => {
      const cur = pieceKey(p, side);
      const opts = [...new Set([...Object.keys(state.furn), ...Object.keys(FURN).filter(included)])].filter((vk) => {
        const { k } = vsplit(vk);
        if (!sideOk(k, side)) return false;
        const free = owned(vk) - inUse(vk, p) - (other(side) === vk ? 1 : 0);
        return free > 0 || cur === vk;
      });
      const label = (vk) => { const { k, c } = vsplit(vk); return `${FURN[k].e} ${esc(FURN[k].n)}${FURN[k].colors ? ` (${COLOR_NAMES[c || 'classic']})` : ''}`; };
      return `<label>${side === 'L' ? 'Left side' : 'Right side'}<select data-slot="${side}"><option value="">Empty</option>${opts.map((vk) => `<option value="${vk}" ${cur === vk ? 'selected' : ''}>${label(vk)}</option>`).join('')}</select></label>`;
    }).join('')}</div>`;
  }
  function furnColorsHtml() { return ''; }   // colors are picked when buying now
  function oldFurnColorsHtml(p) {
    return ['L', 'R'].map((side) => {
      const k = placed(p)[side];
      if (!k || !FURN[k] || !FURN[k].colors) return '';
      const cur = furnColor(p, side) || '';
      return `<div class="swatches"><span class="small">${FURN[k].e} ${esc(FURN[k].n)} color:</span>${Object.entries(FURN_COLORS).map(([c, v]) => `<button class="swatch ${cur === c ? 'on' : ''}" data-fcol="${side}:${c}" style="background:${v[0]}" aria-label="${c}"></button>`).join('')}</div>`;
    }).join('');
  }
  function bindFurnSlots(b, p, reopen) {
    b.querySelectorAll('[data-slot]').forEach((sel) => { sel.onchange = () => {
      const side = sel.dataset.slot, { k, c } = vsplit(sel.value);
      p.furn = p.furn || {}; p.fcol = p.fcol || {};
      p.furn[side] = sel.value ? k : null; p.fcol[side] = sel.value && c ? c : null;
      roomKey = ''; save(); reopen();
    }; });
    b.querySelectorAll('[data-fcol]').forEach((el) => { el.onclick = () => { const [side, c] = el.dataset.fcol.split(':'); p.fcol = p.fcol || {}; p.fcol[side] = c; roomKey = ''; save(); reopen(); }; });
  }
  // press and hold a piece of furniture in the room: sell it (10% back) or put it away
  function openFurnPiece(side) {
    const p = state.pet, k = placed(p)[side], it = FURN[k], vk = pieceKey(p, side);
    if (!it) return;
    const bought = state.furn[vk] || 0, back = sellPrice(k);
    openSheet(`${it.e} ${it.n}`, `<p class="small">${esc(it.desc)}.</p>
      ${bought ? `<button class="btn primary" id="fSell">💰 Sell it for 🪙 ${back}</button>` : `<p class="small">${it.member ? '👑 Included with your membership, so it can be put away but not sold.' : '🍎 Included with the Classroom membership, so it can be put away but not sold.'}</p>`}
      <button class="btn" id="fAway">📦 Put it away (keep it for later)</button>
      <button class="btn" id="fShop">🛍️ Furniture shop</button>`, (b) => {
      const sell = b.querySelector('#fSell');
      if (sell) sell.onclick = () => {
        if (!sell.dataset.armed) { sell.dataset.armed = '1'; sell.textContent = `Tap again to sell for 🪙 ${back}`; return; }
        p.furn[side] = null; if (p.fcol) p.fcol[side] = null; state.furn[vk] = Math.max(0, bought - 1); state.coins = (state.coins || 0) + back;
        roomKey = ''; save(); bumpCoins(); closeSheet(); sfx('coins'); toast(`${it.e} Sold! +${back} coins`, 3000);
      };
      b.querySelector('#fAway').onclick = () => { p.furn[side] = null; if (p.fcol) p.fcol[side] = null; roomKey = ''; save(); closeSheet(); toast(`📦 The ${it.n} is put away. Place it again from the shop or ${p.name}'s profile.`, 3500); };
      b.querySelector('#fShop').onclick = openShop;
    });
  }
  const inUse = (vk, except) => state.pets.filter((q) => q !== except).reduce((n, q) => n + ['L', 'R'].filter((s) => pieceKey(q, s) === vk).length, 0);
  function openShop() {
    const rows = Object.entries(FURN).map(([k, it]) => {
      const have = ownedAll(k), inc = included(k);
      const btn = inc ? `<span class="sub">Included ✓</span>` : `<button class="btn ${state.coins >= it.price ? 'primary' : ''}" data-buy="${k}">🪙 ${it.price}</button>`;
      const mark = it.member ? ' <span class="tag pk" title="Included with memberships and the Deluxe pack">👑</span>' : it.edu ? ' <span class="tag pk" title="Included with the Classroom membership">🍎</span>' : '';
      return `<div class="row"><span class="fe">${it.e}</span><div class="grow"><strong>${esc(it.n)}</strong>${mark}${have ? ` <span class="tag">have ${have}</span>` : ''}
        <div class="sub">${esc(it.desc)}${it.member && !inc ? ' · free with 👑 membership or Deluxe pack' : it.edu && !inc ? ' · free with the 🍎 Classroom membership' : ''}</div></div>${btn}</div>`;
    }).join('');
    const wp = state.pet, hw = classroomOn(), canWork = wp && wp.stage !== 'egg' && !wp.away && !wp.asleep && !onHomework(wp);
    const workBtn = `<button class="btn primary" id="shopWork" ${canWork ? '' : 'disabled'}>${hw ? '📚 Do homework' : '💻 Work on the computer'}${wp && wp.stage !== 'egg' ? ` with ${esc(wp.name)}` : ''} · +${isMember() ? ADS.reward : ADS.noAdReward} 🪙</button>`;
    openSheet('Furniture shop', `<p class="small">You have <strong>🪙 ${state.coins || 0}</strong>. Earn coins by ${hw ? 'doing homework' : 'working on the computer'}, and a few more by caring for your pets (up to ${COIN_CAP} a day).</p>
      ${workBtn}${wp && wp.asleep ? `<p class="small center">${esc(wp.name)} is sleeping. Wake them up to ${hw ? 'do homework' : 'work'}.</p>` : ''}
      ${wp && wp.stage !== 'egg' && !wp.guest ? `<h3>🛋️ ${esc(wp.name)}'s room</h3>${furnSlotsHtml(wp)}${furnColorsHtml(wp)}<p class="small">Press and hold furniture in the room to sell it or put it away.</p>` : ''}
      <h3>🛍️ Buy</h3>
      ${rows}
      <h3>More</h3>
      <button class="btn" id="grownups">👑 Memberships, packs and codes</button>
      <p class="small">Coins only work in Pufflings. They can't be sold or traded and have no cash value.</p>`, (b) => {
      const sw = b.querySelector('#shopWork'); if (sw) sw.onclick = hw ? doHomework : doWork;
      if (wp) bindFurnSlots(b, wp, openShop);
      const buy = (k, c) => {
        const it = FURN[k], vk = vkey(k, c);
        if ((state.coins || 0) < it.price) return toast(`You need ${it.price - (state.coins || 0)} more coins. Keep caring for your pets!`, 3000);
        state.coins -= it.price; sfx('coins'); state.furn[vk] = (state.furn[vk] || 0) + 1;
        save(); bumpCoins(); toast(`${it.e} You got a ${it.colors ? `${COLOR_NAMES[c || 'classic'].toLowerCase()} ` : ''}${it.n}! Place it in a room at the top of the shop.`, 3500); openShop();
      };
      b.querySelectorAll('[data-buy]').forEach((el) => { el.onclick = () => {
        const k = el.dataset.buy, it = FURN[k];
        if (!it.colors) return buy(k, '');
        if ((state.coins || 0) < it.price) return toast(`You need ${it.price - (state.coins || 0)} more coins. Keep caring for your pets!`, 3000);
        const sw = (c) => { const col = c === 'classic' ? null : FURN_COLORS[c]; return `<button class="color-pick" data-color="${c}"><canvas width="36" height="36" data-prev="${c}"></canvas><span>${COLOR_NAMES[c]}</span></button>`; };
        openSheet(`${it.e} Pick a color`, `<p class="small">${esc(it.n)} · 🪙 ${it.price}. Want another color later? Buy another one, or sell this one.</p>
          <div class="color-picks">${['classic', ...Object.keys(FURN_COLORS).filter((c) => c !== ({ beanbag: 'blue', cushion: 'purple', piano: 'red' })[k])].map(sw).join('')}</div>
          <button class="btn" id="backShop">← Back to the shop</button>`, (b2) => {
          b2.querySelectorAll('[data-prev]').forEach((cv) => {    // a little preview of the piece in that color
            const x = cv.getContext('2d'), c = cv.dataset.prev === 'classic' ? '' : cv.dataset.prev, big = document.createElement('canvas'); big.width = SW; big.height = SH;
            drawFurniture(big.getContext('2d'), k, it.slot, themeOf(state.pet), c);
            const bx = it.slot === 'L' ? 0 : SW - 40; x.imageSmoothingEnabled = false; x.drawImage(big, bx, 24, 40, 40, -2, -2, 40, 40);
          });
          b2.querySelectorAll('[data-color]').forEach((x) => { x.onclick = () => buy(k, x.dataset.color === 'classic' ? '' : x.dataset.color); });
          b2.querySelector('#backShop').onclick = openShop;
        });
      }; });
      b.querySelector('#grownups').onclick = () => openSettings('packs');   // looking is fine; buying asks a grown-up
    });
  }

  // ---------- memberships (grown-ups) ----------
  // ---------- store purchases (RevenueCat; App Store and Google Play builds only) ----------
  // Prices come from the store. Unlocks come from RevenueCat "entitlements", so they follow the parent's
  // Apple or Google account (restore on a new phone) and end on their own when a subscription stops.
  const IAP = Object.assign({ revenuecat: {}, entitlements: {}, products: {} }, CFG0.store || {});
  const RC = () => (NATIVE && window.Capacitor.Plugins && window.Capacitor.Plugins.Purchases) || null;
  let iapReady = false, iapPackages = [];
  async function initStore() {
    const rc = RC(), plat = window.Capacitor && window.Capacitor.getPlatform ? window.Capacitor.getPlatform() : '';
    const key = (IAP.revenuecat || {})[plat];
    if (!rc || !key) return;
    try {
      await rc.configure({ apiKey: key });
      iapReady = true;
      rc.addCustomerInfoUpdateListener((info) => applyCustomerInfo(info));
      const r = await rc.getCustomerInfo();
      applyCustomerInfo(r && r.customerInfo);
      await loadPackages();
    } catch (e) { iapReady = false; }
  }
  async function loadPackages() {
    try { const o = await RC().getOfferings(); iapPackages = (o && o.current && o.current.availablePackages) || []; } catch (e) { iapPackages = []; }
  }
  function applyCustomerInfo(info) {
    if (!info || !info.entitlements) return;
    const active = info.entitlements.active || {}, wasMember = isMember();
    state.storePlans = {}; state.storePacks = {};
    for (const [ent, map] of Object.entries(IAP.entitlements)) {
      const e = active[ent];
      if (!e) continue;
      if (map.plan) state.storePlans[map.plan] = e.expirationDateMillis || (e.expirationDate ? Date.parse(e.expirationDate) : Date.now() + 3650 * DAY);
      if (map.pack) state.storePacks[map.pack] = true;
    }
    if (!wasMember && isMember() && !state.storeBonus) { state.storeBonus = true; earn(500, true); const pl = Object.keys(CFG.plans).find(isPlan); toast(`${CFG.plans[pl].e} Welcome to the ${CFG.plans[pl].n.toLowerCase()}! +500 coins`, 4000); }
    save(); syncUI();
  }
  const packagesFor = (item) => iapPackages.filter((p) => (IAP.products[p.product.identifier] || {}).item === item);
  // On the website: a buy button per store product, through the grown-up check, to a checkout link (config webCheckout).
  const webBuyButtons = (item) => Object.entries(IAP.products).filter(([, v]) => v.item === item)
    .map(([pid, v]) => `<button class="btn primary buy" data-webbuy="${esc(pid)}">🛒 ${esc(v.label || 'Buy')}</button>`).join('');
  function webCheckout(pid) {
    const url = (CFG0.webCheckout || {})[pid];
    if (!url) { openSettings('packs'); return toast('Buying on the website is coming soon. Until then, ask us for a gift code!', 4500); }
    const u = new URL(url); u.searchParams.set('client_reference_id', deviceId()); location.href = u.href;
  }
  const buyButtons = (item) => packagesFor(item).map((p) => `<button class="btn primary buy" data-pkg="${esc(p.identifier)}">${esc((IAP.products[p.product.identifier] || {}).label || p.product.title || 'Buy')} · ${esc(p.product.priceString)}</button>`).join('');
  async function buyPackage(id) {
    const pkg = iapPackages.find((p) => p.identifier === id);
    if (!pkg) return;
    try {
      const r = await RC().purchasePackage({ aPackage: pkg });
      const prod = IAP.products[pkg.product.identifier] || {};
      if (prod.consumable && prod.item === 'coins') {
        const n = prod.coins || 2000; state.coins = (state.coins || 0) + n; save(); bumpCoins(); sfx('coins'); toast(`💰 +${n} coins!`, 3000);
      }
      if (prod.consumable && prod.item === 'season') {
        const s = activeSeasons()[0];
        if (s) { state.packs[`season:${s.key}`] = 'store'; toast(`${s.e} Season pass on: every ${s.n} egg is yours!`, 4000); }
      }
      applyCustomerInfo(r && r.customerInfo);
      openMemberships();
    } catch (e) {
      if (!(e && (e.userCancelled || e.code === '1' || e.code === 1 || /cancel/i.test(String(e.message || ''))))) toast("The purchase didn't go through. Nothing was charged.", 4000);
    }
  }
  async function restoreStore() {
    try { const r = await RC().restorePurchases(); applyCustomerInfo(r && r.customerInfo); toast('Purchases restored ✓'); openMemberships(); }
    catch (e) { toast("Couldn't restore purchases right now. Check the connection and try again."); }
  }

  function openMemberships() {
    const store = NATIVE && iapReady && iapPackages.length;
    const ios = window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios';
    const plans = Object.entries(CFG.plans).map(([k, pl]) => `<div class="plan ${isPlan(k) ? 'on' : ''}"><div class="plan-h"><strong>${pl.e} ${esc(pl.n)}${pl.badge ? ` <em class="badge">${esc(pl.badge)}</em>` : ''}</strong><span>${NATIVE ? '' : esc(pl.price)}</span></div>
      <ul>${pl.perks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${isPlan(k) ? `<p class="sub">✓ Active until ${new Date(planUntil(k)).toLocaleDateString()}</p>` : store ? `<div class="seg">${buyButtons(k)}</div>` : NATIVE ? '' : `<div class="seg">${webBuyButtons(k)}</div>`}</div>`).join('');
    const packs = Object.entries(CFG.packs).map(([k, pk]) => {
      const have = pk.consumable && k !== 'season' ? false : k === 'season' ? activeSeasons().some((s) => hasPack(`season:${s.key}`)) : hasPack(k);
      const right = have ? '✓ Yours' : store ? buyButtons(k) : NATIVE ? '' : `${esc(pk.price)} ${webBuyButtons(k)}`;
      return `<div class="row"><span class="fe">${pk.e}</span><div class="grow"><strong>${esc(pk.n)}</strong><div class="sub">${esc(pk.desc)}</div></div><span class="sub">${right}</span></div>`;
    }).join('');
    const legal = store ? `<p class="small">Memberships renew automatically until canceled at least 24 hours before the end of the period, in your ${ios ? 'Apple ID' : 'Google Play'} subscription settings. Payment is charged to your ${ios ? 'Apple ID' : 'Google Play'} account.
      <a href="${esc(CFG0.privacyUrl || 'https://pufflings.on-forge.com/privacy.html')}" target="_blank" rel="noopener">Privacy</a> ·
      <a href="${esc(CFG0.termsUrl || 'https://pufflings.on-forge.com/terms.html')}" target="_blank" rel="noopener">Terms of use</a>${ios ? ` ·
      <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Apple's license (EULA)</a>` : ''}</p>
      <button class="btn" id="restore">↩️ Restore purchases</button>` : '';
    openSheet('Memberships and packs', membershipsHtml(), bindMemberships);
  }
  function membershipsHtml() {
    const store = NATIVE && iapReady && iapPackages.length;
    const ios = window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() === 'ios';
    const plans = Object.entries(CFG.plans).map(([k, pl]) => `<div class="plan ${isPlan(k) ? 'on' : ''}"><div class="plan-h"><strong>${pl.e} ${esc(pl.n)}${pl.badge ? ` <em class="badge">${esc(pl.badge)}</em>` : ''}</strong><span>${NATIVE ? '' : esc(pl.price)}</span></div>
      <ul>${pl.perks.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
      ${isPlan(k) ? `<p class="sub">✓ Active until ${new Date(planUntil(k)).toLocaleDateString()}</p>` : store ? `<div class="seg">${buyButtons(k)}</div>` : NATIVE ? '' : `<div class="seg">${webBuyButtons(k)}</div>`}</div>`).join('');
    const packs = Object.entries(CFG.packs).map(([k, pk]) => {
      const have = pk.consumable && k !== 'season' ? false : k === 'season' ? activeSeasons().some((s) => hasPack(`season:${s.key}`)) : hasPack(k);
      const right = have ? '✓ Yours' : store ? buyButtons(k) : NATIVE ? '' : `${esc(pk.price)} ${webBuyButtons(k)}`;
      return `<div class="row"><span class="fe">${pk.e}</span><div class="grow"><strong>${esc(pk.n)}</strong><div class="sub">${esc(pk.desc)}</div></div><span class="sub">${right}</span></div>`;
    }).join('');
    const legal = store ? `<p class="small">Memberships renew automatically until canceled at least 24 hours before the end of the period, in your ${ios ? 'Apple ID' : 'Google Play'} subscription settings. Payment is charged to your ${ios ? 'Apple ID' : 'Google Play'} account.
      <a href="${esc(CFG0.privacyUrl || 'https://pufflings.on-forge.com/privacy.html')}" target="_blank" rel="noopener">Privacy</a> ·
      <a href="${esc(CFG0.termsUrl || 'https://pufflings.on-forge.com/terms.html')}" target="_blank" rel="noopener">Terms of use</a>${ios ? ` ·
      <a href="https://www.apple.com/legal/internet-services/itunes/dev/stdeula/" target="_blank" rel="noopener">Apple's license (EULA)</a>` : ''}</p>
      <button class="btn" id="restore">↩️ Restore purchases</button>` : '';
    return `
      <p class="small">Pufflings is free to play: every regular pet, coat, room and playdate, plus one free seasonal egg each season. These add extras and help us keep making new pets. There are no ads, except optional short reward videos that a grown-up can allow; members never see them.</p>
      ${plans}
      ${familyShareHtml()}
      <h3>Packs (buy once, keep forever)</h3>${packs}
      ${legal || `<p class="small">${NATIVE ? 'In-app buying is coming soon.' : 'Buying on the website is coming soon.'} Coins only work in Pufflings and have no cash value. Have a gift code? Redeem it here.</p>`}
      <h3>Redeem a code</h3>
      <textarea class="field" id="code" placeholder="Paste a code or link" autocomplete="off"></textarea>
      <div class="seg"><button class="btn primary" id="redeem">Redeem</button><button class="btn" id="scanRedeem">📷 Scan</button></div>`;
  }
  function bindMemberships(b) {
    b.querySelector('#redeem').onclick = () => redeem(b.querySelector('#code').value);
    b.querySelector('#scanRedeem').onclick = openScanner;
    b.querySelectorAll('[data-pkg]').forEach((el) => { el.onclick = () => gate(() => buyPackage(el.dataset.pkg)); });   // a grown-up answers before checkout
    b.querySelectorAll('[data-webbuy]').forEach((el) => { el.onclick = () => gate(() => webCheckout(el.dataset.webbuy)); });
    const rs = b.querySelector('#restore'); if (rs) rs.onclick = restoreStore;
    bindFamilyShare(b);
  }
  // ---------- the family (needs the code server) ----------
  // A family membership works on up to 6 devices. The parent's device (the one that bought it, or the first to join)
  // gets a Family screen: each code, the device using it, when it joined and was last seen, a name, and Remove.
  const familyOn = () => !!CFG0.codeServer;
  const storeFamily = () => !!(state.storePlans && state.storePlans.family > Date.now());
  function deviceKind() {
    const ua = navigator.userAgent;
    if (/iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'iPad';
    if (/iPhone|iPod/.test(ua)) return 'iPhone';
    if (/Android/.test(ua)) return /Mobile/.test(ua) ? 'Android phone' : 'Android tablet';
    return 'Computer';
  }
  async function famCall(body) {
    const pl = state.plans.family;
    try {
      return await (await fetch(serverUrl('claim.php'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ code: pl.code, device: deviceId() }, body)) })).json();
    } catch { return null; }
  }
  // In Memberships: a short summary and the way in. Nothing at all until the server is set up.
  function familyShareHtml() {
    if (!familyOn() || !isPlan('family')) return '';
    const pl = state.plans.family;
    if (!(pl && pl.code) && !storeFamily()) return '';
    return `<div class="plan"><div class="plan-h"><strong>👨‍👩‍👧‍👦 Family</strong></div>
      <p class="small">Your membership works on up to ${FAMILY_SEATS} family devices, iPhone or Android. See who's connected and add or remove devices.</p>
      <button class="btn primary" id="famOpen">👨‍👩‍👧‍👦 Manage family</button></div>`;
  }
  function bindFamilyShare(b) { const o = b.querySelector('#famOpen'); if (o) o.onclick = () => openFamily(); }
  // A membership bought in the store has no code yet: the server checks the purchase with RevenueCat and makes the family.
  async function requestFamilyCodes() {
    const url = serverUrl('family.php');
    let user = '';
    try { user = (await RC().getAppUserID()).appUserID; } catch { /* store not ready */ }
    if (!url || !user) return false;
    try {
      const old = (state.plans.family || {}).id || '';
      const j = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'issue', user, device: deviceId(), kind: deviceKind(), fid: old, replace: !!old }) })).json();
      const c = j.ok && await verifyCode(j.code);
      if (!c || c.p !== 'family') return false;
      state.plans.family = { until: c.u, id: c.id, code: j.code, seats: c.m || FAMILY_SEATS, seat: j.seat || 1, renew: 1, owner: 1 };
      save();
      return true;
    } catch { return false; }
  }
  // Codes made from a store purchase end when the subscription would; every family device renews its copy here.
  async function renewFamilyCode() {
    const pl = state.plans && state.plans.family, url = serverUrl('family.php');
    if (!pl || !pl.renew || !pl.code || !url || pl.until - Date.now() > 3 * DAY) return;
    try {
      const j = await (await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'renew', code: pl.code }) })).json();
      const c = j.ok && await verifyCode(j.code);
      if (c && c.id === pl.id && c.u > pl.until) { pl.until = c.u; pl.code = j.code; save(); syncUI(); }
    } catch { /* offline: try next time */ }
  }
  // Each start: is this device still in the family? (The parent may have removed it.)
  async function checkFamilySeat() {
    const pl = state.plans && state.plans.family;
    if (!familyOn() || !pl || !pl.code || !pl.seats || !pl.seat) return;
    const j = await famCall({ action: 'check' });
    if (!j) return;
    if (j.ok) { pl.owner = j.owner ? 1 : 0; save(); return; }
    if (j.error === 'removed') {
      state.redeemed = (state.redeemed || []).filter((x) => x !== pl.id);    // so a new family code can be scanned later
      delete state.plans.family; save(); syncUI();
      toast('This device was removed from the family membership. Ask the parent for a family code to join again.', 6000);
    }
  }
  const when = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: new Date(t).getFullYear() === new Date().getFullYear() ? undefined : 'numeric' });
  function ago(t) {
    const d = Math.floor((Date.now() - t) / DAY);
    return d <= 0 ? 'today' : d === 1 ? 'yesterday' : d < 30 ? `${d} days ago` : when(t);
  }
  async function openFamily() {
    if (!familyOn() && !viewAs()) return;
    if (viewAs() === 'familyMember') {
      return openSheet('👨‍👩‍👧‍👦 Family', `<p class="small">This ${esc(deviceKind())} uses family code 2 of a family membership, until ${new Date(planUntil('family')).toLocaleDateString()}. The family is managed on the parent's device.</p><p class="small">👀 Admin preview: this is what a family member's device sees.</p>`);
    }
    if (viewAs() === 'familyParent') {
      const now = Date.now();
      return familyPage({ code: 'PREVIEW' }, { owner: true, seats: 6, list: [{ seat: 1, me: true, kind: deviceKind(), at: now - 20 * DAY, seen: now },
        { seat: 2, name: "Grandma's iPad", kind: 'iPad', at: now - 18 * DAY, seen: now - DAY }, { seat: 3, kind: 'Android phone', at: now - 5 * DAY, seen: now - 3 * DAY }] }, true);
    }
    let pl = state.plans.family;
    openSheet('👨‍👩‍👧‍👦 Family', '<p class="small center">Loading your family…</p>');
    if ((!pl || !pl.code) && storeFamily()) { await requestFamilyCodes(); pl = state.plans.family; }
    if (!pl || !pl.code) return openSheet('👨‍👩‍👧‍👦 Family', `<p class="small">This device isn't part of a family membership. ${storeFamily() ? "Couldn't reach the family server; check the internet connection and try again." : 'To join one, scan a family code from the parent’s device (🪙 coins → 👪 Memberships, packs and codes → 📷 Scan).'}</p>`);
    const st = await famCall({ action: 'status' });
    if (!st || !st.ok) return openSheet('👨‍👩‍👧‍👦 Family', '<p class="small">Connect to the internet to see your family.</p><button class="btn" id="famRetry">↻ Try again</button>', (b) => { b.querySelector('#famRetry').onclick = openFamily; });
    if (!st.owner) {
      return openSheet('👨‍👩‍👧‍👦 Family', `<p class="small">This ${esc(deviceKind())} uses family code ${pl.seat || ''} of a family membership, until ${new Date(planUntil('family')).toLocaleDateString()}. The family is managed on the parent's device.</p>`);
    }
    familyPage(pl, st, false);
  }
  // demo: the admin "Family: parent" preview, with made-up devices; nothing is sent to the family server.
  function familyPage(pl, st, demo) {
    const bySeat = {};
    for (const s of st.list) bySeat[s.seat] = s;
    const preview = () => toast('👀 Admin preview: on a real family this works for real.', 3000);
    const rows = Array.from({ length: st.seats }, (_, i) => i + 1).map((n) => {
      const s = bySeat[n];
      if (!s) return `<div class="row fam"><span class="fam-n">${n}</span><div class="grow"><strong>Not used yet</strong><div class="sub">Family code ${n}</div></div><button class="btn" data-famcode="${n}">Show code</button></div>`;
      const label = s.name || s.kind;
      return `<div class="row fam"><span class="fam-n on">${n}</span><div class="grow"><strong>${s.me ? '📱 ' : '✓ '}${esc(label)}${s.me ? ' (this device)' : ''}</strong>
        <div class="sub">${s.name ? `${esc(s.kind)} · ` : ''}joined ${esc(when(s.at))} · last seen ${esc(ago(s.seen))}</div></div>
        <div class="fam-act"><button class="btn" data-famname="${n}" aria-label="Name this device">✏️</button>${s.me ? '' : `<button class="btn" data-famdel="${n}" aria-label="Remove this device">🚫</button>`}</div></div>`;
    }).join('');
    const used = st.list.length;
    openSheet('👨‍👩‍👧‍👦 Family', `
      <p class="small">${used} of ${st.seats} family devices connected. Membership until ${new Date(planUntil('family')).toLocaleDateString()}${storeFamily() || pl.renew ? ' (renews with your subscription)' : ''}. Each code works on one device: tap “Show code”, then scan it on that device (🪙 coins → 👪 Memberships, packs and codes → 📷 Scan).</p>
      ${rows}
      ${demo ? '<p class="small">👀 Admin preview with made-up devices. Codes and buttons here are not real.</p>' : ''}
      <button class="btn" id="famRefresh">↻ Refresh</button>`, (b) => {
      b.querySelectorAll('[data-famcode]').forEach((el) => { el.onclick = () => showSeatCode(+el.dataset.famcode, demo); });
      b.querySelectorAll('[data-famname]').forEach((el) => { el.onclick = () => (demo ? preview() : nameDevice(+el.dataset.famname, bySeat[+el.dataset.famname])); });
      b.querySelectorAll('[data-famdel]').forEach((el) => { el.onclick = () => (demo ? preview() : removeDevice(+el.dataset.famdel, bySeat[+el.dataset.famdel])); });
      b.querySelector('#famRefresh').onclick = openFamily;
    });
  }
  function nameDevice(n, s) {
    openSheet('Name this device', `<p class="small">A name helps you tell family devices apart, like “Grandma's iPad”.</p>
      <input class="field" id="famName" maxlength="24" value="${esc(s.name || '')}" placeholder="${esc(s.kind)}" autocomplete="off">
      <div class="seg"><button class="btn primary" id="famSave">Save</button><button class="btn" id="famBack">← Back</button></div>`, (b) => {
      b.querySelector('#famSave').onclick = async () => { await famCall({ action: 'rename', seat: n, name: b.querySelector('#famName').value.trim() }); openFamily(); };
      b.querySelector('#famBack').onclick = openFamily;
    });
  }
  function removeDevice(n, s) {
    openSheet('Remove this device?', `<p class="small"><strong>${esc(s.name || s.kind)}</strong> (family code ${n}) will lose the family membership the next time it opens Pufflings with internet. Its pets stay. Family code ${n} becomes free for another device.</p>
      <div class="seg"><button class="btn primary" id="famDel">🚫 Remove</button><button class="btn" id="famBack">Cancel</button></div>`, (b) => {
      b.querySelector('#famDel').onclick = async () => {
        const j = await famCall({ action: 'remove', seat: n });
        toast(j && j.ok ? 'Removed. That family code is free again.' : "Couldn't remove it. Check the internet connection.", 3500);
        openFamily();
      };
      b.querySelector('#famBack').onclick = openFamily;
    });
  }
  async function showSeatCode(n, demo) {
    const link = demo ? `${shareBase()}#family-preview` : `${shareBase()}#redeem=${state.plans.family.code}.s${n}`;
    try { await loadScript('vendor/qrcode.min.js'); } catch { return toast('Could not load the code maker. Check your connection.'); }
    const { size, paint } = qrFor(link);
    openSheet(`Family code ${n}`, `${demo ? '<p class="small center">👀 Preview only: this code is not real.</p>' : ''}<p class="small center">On the family member's phone or tablet, open Pufflings, tap 🪙 coins → 👪 Memberships, packs and codes → 📷 Scan, and scan this. It works on one device.</p>
      <div class="qr-wrap"><canvas id="seatQr" width="${size}" height="${size}" aria-label="Family code ${n}"></canvas></div>
      <div class="seg"><button class="btn" id="seatCopy">📋 Copy link</button><button class="btn" id="seatBack">← Family</button></div>`, (b) => {
      paint(b.querySelector('#seatQr'));
      b.querySelector('#seatCopy').onclick = async () => { try { await navigator.clipboard.writeText(link); toast('Copied! Send it to one family member.'); } catch { openSheet('Family code', `<textarea class="field" readonly>${esc(link)}</textarea>`); } };
      b.querySelector('#seatBack').onclick = openFamily;
    });
  }

  // ---------- classroom mode ----------
  // Pets sleep through weekends (and outside school hours, if the teacher sets them), a teacher PIN guards
  // settings and the shop, and class jobs rotate through a list of first names kept only on this device.
  // Doing a class job earns a class star; enough stars and the whole class gets a party.
  // Teacher tools: give stars, quiet time (every pet naps), pause for a school break, a big class view
  // for the smartboard, and printing every pet's certificate. Nothing about the students leaves the device.
  const CLS_DEF = { on: false, pin: '', names: [], hours: false, start: '08:00', end: '15:30', paused: false, stars: 0, goal: 20, parties: 0, quietUntil: 0, jobsDone: null };
  function cls() {
    const C = state.classroom || (state.classroom = {});
    for (const k in CLS_DEF) if (C[k] === undefined) C[k] = Array.isArray(CLS_DEF[k]) ? [] : CLS_DEF[k];
    return C;
  }
  const hm = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return m ? Math.min(1440, +m[1] * 60 + +m[2]) : 0; };
  // How much of the time between a and b counts: weekdays only, and only school hours when those are on.
  function schoolMs(a, b) {
    const C = cls(), s0 = hm(C.start), s1 = hm(C.end), hours = C.hours && s1 > s0;
    let total = 0, x = a;
    while (x < b) {
      const d = new Date(x), day0 = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1).getTime(), end = Math.min(next, b);
      if (d.getDay() !== 0 && d.getDay() !== 6) {
        const w0 = hours ? day0 + s0 * MIN : day0, w1 = hours ? day0 + s1 * MIN : next;
        total += Math.max(0, Math.min(end, w1) - Math.max(x, w0));
      }
      x = end;
    }
    return total;
  }
  const classroomOn = () => isClassroom() && state.classroom && state.classroom.on;
  const classSpan = (a, b) => (cls().paused ? 0 : schoolMs(a, b));
  const inSchoolTime = () => { const n = Date.now(); return schoolMs(n, n + MIN) > 0; };
  const quietLeft = () => (classroomOn() ? Math.max(0, cls().quietUntil - Date.now()) : 0);
  // school days since 1970 (weekends keep Friday's jobs), so the jobs move on one name each school day
  function schoolDay() {
    const d = new Date(), w = Math.floor((d.getTime() - d.getTimezoneOffset() * MIN) / DAY) + 3;   // 0 = a Monday
    return Math.floor(w / 7) * 5 + Math.min(((w % 7) + 7) % 7, 4);
  }
  const JOBS = [
    { k: 'helper', e: '🌟', n: 'Pet helper', d: 'picks which pet to visit first' },
    { k: 'feed', e: '🍓', n: 'Feeder', d: 'gives a pet a snack' },
    { k: 'bath', e: '🛁', n: 'Bath helper', d: 'gives a pet a bath' },
    { k: 'play', e: '🎾', n: 'Play buddy', d: 'plays with a pet' },
    { k: 'walk', e: '🌳', n: 'Dog walker', d: 'takes a pet for a walk' },
  ];
  function jobsToday() {
    const names = (cls().names || []).filter(Boolean);
    if (!classroomOn() || !names.length) return [];
    const day = schoolDay();
    return JOBS.slice(0, Math.min(JOBS.length, names.length)).map((j, i) => Object.assign({ who: names[(day + i) % names.length] }, j));
  }
  function helperToday() { const j = jobsToday(); return j.length ? j[0].who : ''; }
  // the first time each job is done on a school day earns the class a star
  function jobDone(kind) {
    if (!classroomOn()) return;
    const C = cls(), day = schoolDay(), job = jobsToday().find((j) => j.k === kind);
    if (!job) return;
    if (!C.jobsDone || C.jobsDone.day !== day) C.jobsDone = { day, k: [] };
    if (C.jobsDone.k.includes(kind)) return;
    C.jobsDone.k.push(kind);
    setTimeout(() => { toast(`${job.e} Thanks, ${job.who}! Job done: +1 class star ⭐`, 3000); addStars(1); }, 1200);
  }
  function addStars(n) {
    const C = cls();
    C.stars = Math.max(0, (C.stars || 0) + n);
    const party = C.stars >= C.goal;
    if (party) { C.stars = 0; classParty(); }
    save(); syncUI();
    return party;
  }
  function classParty() {
    const C = cls();
    C.parties = (C.parties || 0) + 1;
    for (const q of state.pets) if (q.stage !== 'egg' && !q.away) { q.asleep = false; q.stats.fun = clamp(q.stats.fun + 30); cheerUp(q, 30); befriend(q, 30); }
    earn(20, true);
    const p = state.pet;
    if (p && p.stage !== 'egg' && !p.away && !visit) play(`${p.stage}_happy`, 4000, { msg: `🎉 Class party! ${p.name} is dancing!` });
    sfx('grow'); closeSheet();
    partyBurst();
    setTimeout(() => toast(`🎉 Class party! The class reached ${C.goal} stars. Every pet is extra happy, and +20 coins!`, 4500), 400);
  }
  function partyBurst() {
    const wrap = canvas.parentElement, el = document.createElement('div');
    el.className = 'confetti party';
    el.innerHTML = ['🎉', '✨', '🎊', '🎈', '⭐', '💖', '🎉', '🎈', '✨', '🎊'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('');
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 4500);
  }
  function startQuiet(min) {
    const C = cls();
    C.quietUntil = Date.now() + min * MIN;
    tick();
    for (const q of state.pets) if (q.stage !== 'egg' && !q.away) q.asleep = true;
    endVisit(true); action = null; sfx('night');
    save(); syncUI(); closeSheet();
    say(`🤫 Quiet time. Shh, the pets are napping…`, 3000);
  }
  function endQuiet(early) {
    const C = cls();
    if (!C.quietUntil) return;
    C.quietUntil = 0;
    tick();
    for (const q of state.pets) if (q.stage !== 'egg' && !q.away) q.asleep = false;
    action = null; sfx('morning');
    save(); syncUI();
    toast(early ? '☀️ Quiet time is over.' : '☀️ Quiet time is over! Everyone is awake and rested.', 3000);
  }
  // the line under the pet's name: what's going on in class right now
  function classLine() {
    if (!classroomOn()) return '';
    const C = cls(), q = quietLeft();
    if (q) return `🤫 Quiet time · ${Math.floor(q / MIN)}:${String(Math.floor(q / 1000) % 60).padStart(2, '0')} left`;
    if (C.paused) return '🏖️ School break: the pets are paused';
    const jobs = jobsToday();
    const out = !inSchoolTime() ? (C.hours ? `🌙 School's out: pets rest until ${C.start}` : '🌙 Weekend: pets are resting') : '';
    const jl = jobs.length ? `🌟 Helper: ${jobs[0].who}` : '';
    return [out, jl, `⭐ ${C.stars}/${C.goal}`].filter(Boolean).join('  ·  ');
  }
  let classLineAt = 0;
  function classTimers(now) {
    if (now - classLineAt < 1000) return;
    classLineAt = now;
    const C = state.classroom;
    if (C && C.quietUntil && Date.now() >= C.quietUntil) endQuiet(false);
    const t = classLine(), el = $('helper');
    el.hidden = !t;
    if (el.textContent !== t) el.textContent = t;
    if (!$('classView').hidden) renderClassView();
  }
  let teacherOk = 0;
  const teacherOpen = () => performance.now() < teacherOk;
  function openClass(teacher) {
    preloadPets();
    const C = cls(), jobs = jobsToday(), q = quietLeft();
    const pct = Math.round(100 * C.stars / C.goal);
    const jobsHtml = jobs.length ? `<ul class="jobs">${jobs.map((j) => `<li><span>${j.e}</span><strong>${esc(j.who)}</strong> · ${esc(j.n)} <em>${esc(j.d)}</em>${C.jobsDone && C.jobsDone.day === schoolDay() && C.jobsDone.k.includes(j.k) ? ' ✅' : ''}</li>`).join('')}</ul>`
      : '<p class="small">Add first names in Settings → Classroom to hand out class jobs.</p>';
    const tools = teacher ? `<h3>🧑‍🏫 Teacher tools</h3>
      <div class="seg"><button class="btn" data-stars="1">+1 ⭐</button><button class="btn" data-stars="5">+5 ⭐</button><button class="btn" data-stars="-1">−1 ⭐</button></div>
      <h3>🤫 Quiet time</h3>
      ${q ? '<button class="btn" id="quietEnd">☀️ End quiet time</button>' : '<div class="seg"><button class="btn" data-quiet="5">5 min</button><button class="btn" data-quiet="10">10 min</button><button class="btn" data-quiet="15">15 min</button></div>'}
      <p class="small">Every pet naps, and the pets can't be woken until the timer ends.</p>
      <button class="btn" id="clsPause">${C.paused ? '▶️ End the school break' : '🏖️ Pause for a school break'}</button>
      <p class="small">${C.paused ? 'The pets are paused: they stay just as they are until you end the break.' : "For holidays and long breaks: the pets won't get hungry or grow until you come back."}</p>
      <button class="btn" id="clsHome">🎒 Send a pet home for the weekend</button>
      <button class="btn" id="clsHw">📚 Homework time for every pet (30 min)</button>
      <button class="btn" id="clsTreat2">🍪 Give the class a treat (+10 coins, happier pets)</button>
      <button class="btn" id="clsPrint">🖨️ Print every pet's certificate</button>`
      : '<button class="btn" id="clsTeacher">🔒 Teacher tools</button>';
    openSheet('🍎 Our class', `<div class="star-meter" role="img" aria-label="${C.stars} of ${C.goal} class stars"><b style="width:${pct}%"></b><span>⭐ ${C.stars} / ${C.goal}</span></div>
      <p class="small">Each class job done today earns a star. At ${C.goal} stars the whole class gets a party 🎉${C.parties ? ` (${C.parties} so far!)` : ''}.</p>
      ${q ? `<p class="center"><strong>🤫 Quiet time</strong>: ${Math.ceil(q / MIN)} min left</p>` : ''}
      <h3>Today's class jobs</h3>${jobsHtml}
      <button class="btn primary" id="clsView">📺 Class view (for the big screen)</button>
      ${tools}`, (b) => {
      b.querySelector('#clsView').onclick = () => { closeSheet(); openClassView(); };
      const t = b.querySelector('#clsTeacher');
      if (t) t.onclick = () => (teacherOpen() ? openClass(true) : gate(() => { teacherOk = performance.now() + 10 * MIN; openClass(true); }));
      b.querySelectorAll('[data-stars]').forEach((el) => { el.onclick = () => { const n = +el.dataset.stars; if (n > 0) sfx('coins'); if (!addStars(n)) openClass(true); }; });
      b.querySelectorAll('[data-quiet]').forEach((el) => { el.onclick = () => startQuiet(+el.dataset.quiet); });
      const qe = b.querySelector('#quietEnd'); if (qe) qe.onclick = () => { endQuiet(true); openClass(true); };
      const ps = b.querySelector('#clsPause');
      if (ps) ps.onclick = () => { tick(); C.paused = !C.paused; for (const x of state.pets) x.last = Date.now(); save(); syncUI(); toast(C.paused ? '🏖️ Enjoy the break! The pets are paused.' : '▶️ Welcome back! The pets are awake again.', 3000); openClass(true); };
      const thb = b.querySelector('#clsHome'); if (thb) thb.onclick = openTakeHome;
      const hwb = b.querySelector('#clsHw'); if (hwb) hwb.onclick = homeworkForAll;
      const tr = b.querySelector('#clsTreat2'); if (tr) tr.onclick = () => { classTreat(); openClass(true); };
      const pr = b.querySelector('#clsPrint'); if (pr) pr.onclick = printCertificates;
    });
  }
  function classTreat() {
    earn(10, true);
    for (const q of state.pets) if (q.stage !== 'egg') { q.stats.fun = clamp(q.stats.fun + 15); cheerUp(q, 10); }
    save(); syncUI(); toast('🍪 Treat time! Everyone is extra happy.', 3000);
  }
  // ---------- class view: every pet at once, big enough for a smartboard ----------
  const NEEDS = [['hunger', '🍓'], ['fun', '🎾'], ['hygiene', '🛁'], ['energy', '⚡']];
  let classViewKey = '';
  function openClassView() {
    tick();
    classViewKey = '';
    $('classView').hidden = false;
    renderClassView();
    const fs = $('cvFull');
    fs.hidden = !(document.documentElement.requestFullscreen && !isIOS());
  }
  function closeClassView() {
    $('classView').hidden = true;
    if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
  }
  function renderClassView() {
    tick();
    const C = cls(), jobs = jobsToday(), pets = state.pets;
    const key = pets.map((q) => `${q.id}${q.stage}${coatOf(q)}${q.name}`).join('|');
    $('cvStars').innerHTML = `<b style="width:${Math.round(100 * C.stars / C.goal)}%"></b><span>⭐ ${C.stars} / ${C.goal}</span>`;
    $('cvLine').textContent = [quietLeft() ? `🤫 Quiet time · ${Math.ceil(quietLeft() / MIN)} min left` : '', C.paused ? '🏖️ School break' : '',
      jobs.map((j) => `${j.e} ${j.n}: ${j.who}`).join('   ')].filter(Boolean).join('   ·   ');
    const grid = $('cvGrid');
    if (key !== classViewKey) {
      classViewKey = key;
      grid.innerHTML = pets.length ? pets.map((q, i) => `<button class="cv-card" data-i="${i}"><canvas width="32" height="32"></canvas>
        <strong>${esc(q.stage === 'egg' ? eggLabel(q) : q.name)}</strong><small></small>
        <div class="cv-bars">${q.stage === 'egg' ? '' : NEEDS.map(([k, e]) => `<span title="${k}">${e}<i><b data-k="${k}"></b></i></span>`).join('')}</div></button>`).join('')
        : '<p>No pets yet. Pick an egg to begin!</p>';
      grid.querySelectorAll('.cv-card').forEach((el) => { el.onclick = () => { closeClassView(); switchTo(+el.dataset.i); }; });
    }
    grid.querySelectorAll('.cv-card').forEach((el) => {
      const q = pets[+el.dataset.i]; if (!q) return;
      const m = q.stage === 'egg' ? 'idle' : mood(q);
      thumb(el.querySelector('canvas'), petFile(q), q.stage === 'egg' ? 'egg_idle' : `${q.stage}_${m === 'sleep' ? 'sleep' : m}`);
      el.querySelector('small').textContent = q.stage === 'egg' ? 'Egg' : q.away ? (q.away.th ? `🎒 ${awayAt(q).replace(/^at/, 'At')}` : "At Grandma's") : q.asleep ? '💤 Sleeping' : onHomework(q) ? '📚 Doing homework' : (m === 'dirty' ? '🛁 Needs a bath!' : m === 'hungry' && feeling(q) !== 'starving' ? '🍓 Hungry!' : `${FEELINGS[feeling(q)].e} ${FEELINGS[feeling(q)].n}`);
      el.classList.toggle('need', q.stage !== 'egg' && NEEDS.some(([k]) => q.stats[k] < 25));
      el.querySelectorAll('[data-k]').forEach((bar) => {
        const v = Math.round(q.stats[bar.dataset.k]);
        bar.style.width = `${v}%`; bar.className = v < 25 ? 'low' : v < 50 ? 'mid' : '';
      });
    });
  }
  $('cvClose').onclick = closeClassView;
  $('cvFull').onclick = () => { const el = $('classView'); if (el.requestFullscreen) el.requestFullscreen().catch(() => {}); };
  // ---------- printing every pet's certificate ----------
  // iPhones only allow print() straight from a tap, so everything is drawn right away (the pet pictures are
  // loaded early, when the teacher tools open) and print() is called in the same tap: no "blocked" prompt.
  const preloadPets = () => { for (const q of state.pets) if (q.stage !== 'egg') sheet(petFile(q)); };
  let printClean = null;
  function printCertificates() {
    const pets = state.pets.filter((q) => q.stage !== 'egg');
    if (!pets.length) return toast('No hatched pets yet!');
    const area = $('printArea');
    area.innerHTML = pets.map((q) => { ensureTastes(q); return certHtml(q, false).replace('id="certPic"', `data-pet="${q.id}"`); }).join('');
    area.querySelectorAll('[data-pet]').forEach((c) => {
      const q = state.pets.find((x) => x.id === c.dataset.pet);
      thumb(c, petFile(q), `${q.stage}_happy`);
      c.className = 'cert-img';
    });
    save(); closeSheet();
    document.body.classList.add('printing');
    if (printClean) removeEventListener('pointerdown', printClean, true);
    printClean = () => { removeEventListener('pointerdown', printClean, true); printClean = null; document.body.classList.remove('printing'); area.innerHTML = ''; };
    setTimeout(() => addEventListener('pointerdown', printClean, true), 800);   // tidy up on the next tap, after the print sheet closes
    try { window.print(); } catch { toast('Printing works best in Safari or Chrome.'); printClean(); }
  }
  function classroomSettings() {
    if (!isClassroom()) return '';
    const C = cls();
    return `<h3>🍎 Classroom</h3>
      <div class="seg"><button class="btn ${C.on ? 'on' : ''}" id="clsOn">On</button><button class="btn ${!C.on ? 'on' : ''}" id="clsOff">Off</button></div>
      <p class="small">When on: pets sleep through weekends, a teacher PIN protects settings and the shop, class jobs rotate through your list each school day, and the 🍎 button opens the star chart, quiet time, the class view and more.</p>
      <input class="field" id="clsPin" inputmode="numeric" maxlength="6" placeholder="Teacher PIN (4–6 digits)" value="${esc(C.pin || '')}" autocomplete="off">
      <textarea class="field" id="clsNames" placeholder="Class job names, one per line (first names only)">${esc((C.names || []).join('\n'))}</textarea>
      <label class="check"><input type="checkbox" id="clsHours" ${C.hours ? 'checked' : ''}> Pets are awake only during school hours</label>
      <div class="seg"><input class="field" type="time" id="clsStart" value="${esc(C.start)}" aria-label="School starts"><input class="field" type="time" id="clsEnd" value="${esc(C.end)}" aria-label="School ends"></div>
      <label class="small" for="clsGoal">Stars needed for a class party</label>
      <input class="field" id="clsGoal" type="number" inputmode="numeric" min="5" max="100" value="${C.goal}">
      <button class="btn" id="clsSave">Save classroom settings</button>
      <button class="btn" id="clsTreat">🍪 Give the class a treat (+10 coins, happier pets)</button>`;
  }
  function bindClassroom(b) {
    if (!isClassroom()) return;
    const C = cls();
    b.querySelector('#clsOn').onclick = () => { tick(); C.on = true; save(); syncUI(); openSettings(); };
    b.querySelector('#clsOff').onclick = () => { tick(); C.on = false; C.quietUntil = 0; save(); syncUI(); openSettings(); };
    b.querySelector('#clsSave').onclick = () => {
      const pin = b.querySelector('#clsPin').value.trim();
      if (pin && !/^\d{4,6}$/.test(pin)) return toast('The PIN should be 4 to 6 digits.');
      const start = b.querySelector('#clsStart').value, end = b.querySelector('#clsEnd').value, hours = b.querySelector('#clsHours').checked;
      if (hours && !(hm(end) > hm(start))) return toast('School should end after it starts.');
      tick();
      C.pin = pin;
      C.names = b.querySelector('#clsNames').value.split(/\n|,/).map((s) => s.trim().slice(0, 20)).filter(Boolean).slice(0, 40);
      C.hours = hours; if (start) C.start = start; if (end) C.end = end;
      C.goal = Math.max(5, Math.min(100, Math.round(+b.querySelector('#clsGoal').value) || 20));
      if (C.stars >= C.goal) C.stars = C.goal - 1;
      save(); syncUI(); toast('Classroom settings saved.');
    };
    b.querySelector('#clsTreat').onclick = classTreat;
  }

  // ---------- touch play: walk, jump, cuddle, belly rubs, fetch and hand-feeding ----------
  const clampN = (v, a, b) => Math.max(a, Math.min(b, v));
  const canTouchPlay = () => { const p = state.pet; return !!(p && p.stage !== 'egg' && !p.asleep && !p.away && !visit && !hatching.has(p.id)); };
  const canFetch = () => canTouchPlay() && state.pet.stats.energy >= 10;
  const toScene = (e) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width * SW, y: (e.clientY - r.top) / r.height * SH }; };
  const onPet = (pt, pad = 0) => pt.x >= petPos.x + 5 - pad && pt.x <= petPos.x + 27 + pad && pt.y >= SH - 30 - pad;
  const goldToy = () => !!state.pet && (spInfo(state.pet.species).swap || {}).ball === 'goldpile';
  const toyName = () => (goldToy() ? 'gold coin' : 'ball');
  function tried(kind) { if (!state.tried) state.tried = {}; if (!state.tried[kind]) { state.tried[kind] = 1; save(); } }
  function walkTo(x, run, onArrive) {
    petPos.tx = clampN(Math.round(x), -6, SW - FW + 6);
    petPos.run = !!run; petPos.onArrive = onArrive || null;
  }
  function stopWalking() { petPos.tx = petPos.x = Math.round(petPos.x); petPos.moving = false; petPos.onArrive = null; }
  function touchBusy() { return !!(ptr || hold || petPos.moving || toy.mode === 'fly' || toy.mode === 'carry' || toy.mode === 'held' || offered); }
  function resetTouch() {
    if (ptr) clearTimeout(ptr.holdTimer);
    ptr = null; hold = null; stopWalking();
    petPos.x = petPos.tx = HOME_X; petPos.flip = false;
    if (toy.mode !== 'rest') { toy.mode = 'rest'; toy.y = FLOOR; toy.vx = toy.vy = 0; toy.thrown = false; }
    clearOffer();
  }

  function updateTouch(now) {
    const dt = Math.min(0.05, lastFrame ? (now - lastFrame) / 1000 : 0); lastFrame = now;
    const p = state.pet;
    if (toy.mode === 'fly') {
      toy.vy += 320 * dt; toy.x += toy.vx * dt; toy.y += toy.vy * dt;
      if (toy.x < 2) { toy.x = 2; toy.vx = Math.abs(toy.vx) * 0.6; }
      if (toy.x > SW - 3) { toy.x = SW - 3; toy.vx = -Math.abs(toy.vx) * 0.6; }
      if (toy.y < 3) { toy.y = 3; toy.vy = Math.abs(toy.vy) * 0.5; }
      if (toy.y >= FLOOR) {
        toy.y = FLOOR; toy.vy = Math.abs(toy.vy) > 40 ? -Math.abs(toy.vy) * 0.45 : 0;
        toy.vx *= Math.max(0, 1 - 3 * dt);
        if (!toy.vy && Math.abs(toy.vx) < 5) { toy.vx = 0; toy.mode = 'rest'; }
      }
      if (toy.thrown && canFetch()) walkTo(toy.x - 16, true);
      if (toy.mode === 'rest' && toy.thrown) {
        toy.thrown = false;
        if (canFetch()) walkTo(toy.x - 16, true, pickUpToy);
        else if (p && p.stage !== 'egg' && !p.asleep && !p.away) say(`${p.name} is too tired to chase it.`);
      }
    }
    if (p && p.stage !== 'egg' && !p.asleep && !p.away && !(action && !action.bored && !action.hw)) {
      const d = petPos.tx - petPos.x;
      if (Math.abs(d) > 0.5) {
        if (!petPos.moving) { petPos.moving = true; petPos.moveT0 = now; if (action) action = null; }
        petPos.flip = d < 0;
        petPos.x += Math.sign(d) * Math.min(Math.abs(d), (petPos.run ? 66 : 28) * dt);
      } else {
        petPos.x = petPos.tx; petPos.moving = false;
        if (petPos.onArrive) { const f = petPos.onArrive; petPos.onArrive = null; f(); }
      }
      // after a while on their own, they wander back to the middle of the room
      if (!ptr && !hold && !petPos.moving && toy.mode === 'rest' && !offered && !action && petPos.x !== HOME_X && now - lastTouch > 9000) walkTo(HOME_X, false, () => { petPos.flip = false; });
    }
    if (toy.mode === 'carry') { toy.x = petPos.x + 16 + (petPos.flip ? -8 : 8); toy.y = FLOOR - 5; }
    if (hold && hold.kind === 'cuddle' && !hold.sleepy && p && p.stats.energy < 30 && now - hold.start > 3000) { hold.sleepy = true; say(`${p.name} is getting sleepy…`, 2000); }
    if (offered) {
      placeOffer();
      if (!offered.walking && !petPos.moving && !action && now - offered.t > 12000 && canTouchPlay()) {
        offered.walking = true;
        walkTo(offered.x - 16, false, () => eatOffer());
      }
    }
  }

  // the first row of pixels in a pet's idle pose, so clouds and bubbles sit right above its head
  const headTops = {};
  function headTop(file, st) {
    const key = `${file}|${st}`;
    if (headTops[key] != null) return headTops[key];
    const img = sheet(file);
    if (!img || !img.complete || !img.naturalWidth) return 0;
    const c = document.createElement('canvas'); c.width = FW; c.height = FH;
    const x = c.getContext('2d');
    let top = 0;
    try {
      drawFrame(x, file, `${st}_idle`, 0, 0, 0, 0);
      const d = x.getImageData(0, 0, FW, FH).data;
      for (let i = 3; i < d.length; i += 4) if (d[i] > 40) { top = Math.floor((i - 3) / 4 / FW); break; }
    } catch { top = 0; }
    return (headTops[key] = top);
  }
  const lieCanvas = document.createElement('canvas'); lieCanvas.width = FW; lieCanvas.height = FH;
  function drawPetNow(now, file, st, y) {
    let anim = `${st}_${mood()}`, t0 = 0, flip = false, fx = null;
    const p0 = state.pet;
    if (p0 && !p0.asleep && p0.stats.energy < 25 && !petPos.moving && !hold) {     // tired: lying down, eyes open, no Zzz
      const lx = lieCanvas.getContext('2d'); lx.clearRect(0, 0, FW, FH);
      drawFrame(lx, file, `${st}_idle`, 0, now, 0, 0, false);
      const sq = 0.72 + 0.02 * Math.sin(now / 900), h = Math.round(FH * sq);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(lieCanvas, 0, 0, FW, FH, Math.round(petPos.x) - 2, y + FH - h, FW + 4, h);
      return;
    }
    if (petPos.moving) { anim = `${st}_walk`; flip = petPos.flip; t0 = petPos.run ? 2 * petPos.moveT0 - now : petPos.moveT0; }
    else if (hold && hold.kind === 'cuddle') { anim = hold.sleepy ? `${st}_sleep` : `${st}_happy`; t0 = hold.start; }
    else if (hold && hold.kind === 'rub') { anim = `${st}_happy`; t0 = hold.start; fx = 'sparkles'; }
    const x = Math.round(petPos.x);
    drawFrame(ctx, file, anim, t0, now, x, y, flip);
    if (fx) drawFx(ctx, fx, ((now - hold.start) % 1500) / 1500, x, y, now);
    else if (!petPos.moving && !hold && !state.pet.asleep) {
      const f = feeling();
      if (f === 'grumpy' || f === 'lonely') drawFx(ctx, f === 'grumpy' ? 'grumpcloud' : 'lonelybubble', 0, x, y + headTop(file, st) - 2, now);
    }
    if (hold && hold.kind === 'cuddle') {
      const n = Math.min(6, 1 + Math.floor((now - hold.start) / 500));
      for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + now / 900; drawHeart(Math.round(x + 13 + Math.cos(a) * 15), Math.round(y + 12 + Math.sin(a) * 9)); }
    }
  }
  function drawToy() {
    const x = Math.round(toy.x), y = Math.round(toy.y), P = (c, a, b, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); };
    P('#42263a', x - 1, y - 2, 3, 5); P('#42263a', x - 2, y - 1, 5, 3);
    if (goldToy()) { P('#f2c94c', x - 1, y - 1, 3, 3); P('#d9a520', x, y, 1, 1); P('#fff1a8', x - 1, y - 1, 1, 1); }
    else { P('#f0566e', x - 1, y - 1, 3, 3); P('#ffd24a', x - 1, y, 3, 1); P('#ffffff', x - 1, y - 1, 1, 1); }
  }

  function tap() {
    const p = state.pet;
    if (!p) { openEggPicker(true); return; }
    if (p.stage === 'egg') { wiggleUntil = performance.now() + 900; sfx('tok'); say('It wiggled!', 1200); return; }
    doAction('pet');
  }
  function jump() {
    const p = state.pet;
    if (!canTouchPlay()) return;
    if (p.stats.energy < 4) return say(`${p.name} is too tired to jump.`);
    const fly = FLYERS.has(p.species), x0 = Math.round(petPos.x), h = fly ? 24 : 12;
    stopWalking(); tried('jump');
    bump({ fun: 2, energy: -1 });
    play(`${p.stage}_${fly ? 'playful' : 'happy'}`, fly ? 1500 : 750, {
      msg: fly ? `${p.name} flies up high!` : `Boing! ${p.name} jumps!`, keepPos: true,
      path: (t) => ({ x: x0, y: fly ? -h * Math.sqrt(Math.sin(Math.PI * t)) - Math.sin(t * 24) : -Math.sin(Math.PI * t) * h }),
    });
    save();
  }
  const RUB_LIMIT = { social: 10, silly: 12, shy: 3 };
  function startHold(kind) {
    const p = state.pet;
    if (!canTouchPlay()) return;
    stopWalking(); if (action && (action.bored || action.hw)) action = null; endHomeworkByTouch();
    if (ptr) ptr.kind = kind;
    tried(kind);
    hold = { kind, start: performance.now(), rubs: 0, sleepy: false };
    if (kind === 'cuddle') say(persona(p).pet ? `${p.name} snuggles right in 🤗` : `Aww, a cuddle for ${p.name}`, 1800);
    else say(p.personality === 'social' ? `${p.name} loves the attention! 🥰` : p.personality === 'silly' ? `${p.name} giggles and wiggles! 🤪` : 'Hee hee, that tickles!', 1800);
  }
  function rubOnce() {
    const p = state.pet;
    hold.rubs++;
    if (hold.rubs > (RUB_LIMIT[p.personality] || 6)) {
      hold = null; if (ptr) ptr.kind = 'done';
      bump({ fun: -2 }); cheerUp(p, p.personality === 'shy' ? -15 : -5);
      play(`${p.stage}_sad`, 1300, { msg: `${p.name} has had enough tickles! 😤` });
      save(); syncUI();
    }
  }
  function endHold() {
    const p = state.pet, h = hold; hold = null;
    if (!h || !p) return;
    const secs = (performance.now() - h.start) / 1000;
    befriend(p, h.kind === 'cuddle' ? 6 : 3); cheerUp(p, 3);   // cuddles help with loneliness, but friends help more
    if (h.kind === 'cuddle') {
      bump({ fun: Math.min(10, 2 + Math.floor(secs * 1.5)) + Math.round((persona(p).pet || 0) / 2) });
      if (h.sleepy) { p.asleep = true; action = null; say(`${p.name} fell asleep in your arms 💤`, 3000); }
      else play(`${p.stage}_happy`, 900, { msg: `${p.name} feels so loved ❤️` });
    } else {
      bump({ fun: Math.min(8, Math.max(1, h.rubs)) });
      play(`${p.stage}_happy`, 900, { msg: `${p.name} is all giggly!` });
    }
    save(); syncUI();
  }
  function throwToy(hist) {
    const b = hist[hist.length - 1], recent = hist.filter((h) => b[0] - h[0] <= 100), a = recent[0];
    const dt = Math.max(16, b[0] - a[0]) / 1000;
    let vx = (b[1] - a[1]) / dt, vy = (b[2] - a[2]) / dt;
    const s = Math.hypot(vx, vy);
    if (s > 260) { vx *= 260 / s; vy *= 260 / s; }
    toy.vx = recent.length > 1 ? vx : 0; toy.vy = recent.length > 1 ? vy : 0; toy.mode = 'fly';
    toy.thrown = recent.length > 1 && s > 30;
    if (toy.thrown) { tried('fetch'); if (canFetch()) say(`Go get it, ${state.pet.name}!`, 1500); }
  }
  function pickUpToy() {
    const p = state.pet;
    if (!canTouchPlay() || toy.mode !== 'rest') return;
    toy.mode = 'carry';
    say(`${p.name} got the ${toyName()}!`, 1400);
    walkTo(HOME_X, false, dropToy);
  }
  function dropToy() {
    const p = state.pet;
    if (toy.mode !== 'carry') return;
    toy.mode = 'rest'; toy.y = FLOOR; toy.x = clampN(petPos.x + 28, 4, SW - 4); petPos.flip = false;
    if (!p) return;
    bump({ fun: 8, energy: -3, hunger: -1, hygiene: -1 }); earn(1);
    play(`${p.stage}_happy`, 1200, { msg: `${p.name} brought the ${toyName()} back! Throw it again!` });
    save(); syncUI();
  }

  // Food from the Feed menu lands in the room: drag it to your pet, or tap it.
  function offerFood(food) {
    const p = state.pet, n = p.name, F = FOODS[food];
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    if (p.stats.hunger >= 95 && !persona(p).neverFull) return say(`${n} is too full!`);
    clearOffer();
    const el = document.createElement('button');
    el.type = 'button'; el.className = 'hand-food'; el.textContent = F.e;
    el.setAttribute('aria-label', `Give the ${F.n.toLowerCase()} to ${n}`);
    canvas.parentElement.appendChild(el);
    offered = { food, el, x: petPos.x > 40 ? 12 : 82, y: FLOOR - 10, t: performance.now(), walking: false, pos: '' };
    placeOffer();
    say(`Drag the ${F.n.toLowerCase()} to ${n}, or just tap it!`, 3500);
    let drag = null;
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); lastTouch = performance.now();
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false };
      try { el.setPointerCapture(e.pointerId); } catch {}
    });
    el.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id || !offered) return;
      if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 8) drag.moved = true;
      const pt = toScene(e);
      offered.x = clampN(pt.x, 4, SW - 4); offered.y = clampN(pt.y, 6, FLOOR); offered.t = performance.now();
      if (offered.walking) { offered.walking = false; stopWalking(); }
      placeOffer();
    });
    el.addEventListener('pointerup', (e) => {
      if (!drag || e.pointerId !== drag.id || !offered) return;
      const d = drag; drag = null;
      if (!d.moved || onPet(offered, 8)) { if (d.moved) tried('feed'); eatOffer(); }
    });
    el.addEventListener('pointercancel', () => { drag = null; });
    el.addEventListener('click', (e) => { if (e.detail === 0) eatOffer(); });   // keyboard and switch access
  }
  function placeOffer() {
    if (!offered) return;
    const left = canvas.offsetLeft + offered.x / SW * canvas.clientWidth, top = canvas.offsetTop + offered.y / SH * canvas.clientHeight;
    const pos = `${left.toFixed(1)},${top.toFixed(1)}`;
    if (pos === offered.pos) return;
    offered.pos = pos; offered.el.style.left = `${left}px`; offered.el.style.top = `${top}px`;
  }
  function clearOffer() { if (offered) { offered.el.remove(); offered = null; } }
  function eatOffer() {
    if (!offered) return;
    const food = offered.food;
    clearOffer(); stopWalking(); petPos.flip = false;
    doFeed(food);
  }

  // Little tips for ways to play that haven't been tried yet
  const TOUCH_TIPS = {
    walk: (n) => `Tip: drag left or right and ${n} will follow your finger`,
    jump: (n) => `Tip: swipe up to make ${n} jump`,
    cuddle: (n) => `Tip: press and hold on ${n} for a cuddle`,
    rub: (n) => `Tip: rub back and forth on ${n} for a belly rub`,
    fetch: (n) => `Tip: flick the ${toyName()} and ${n} will fetch it`,
    feed: (n) => `Tip: in Feed, drag the food right to ${n}`,
  };
  function touchTip(p) {
    const left = Object.keys(TOUCH_TIPS).filter((k) => !(state.tried || {})[k]);
    if (!left.length || Math.random() > 0.35) return false;
    say(TOUCH_TIPS[pick(left)](p.name), 4500);
    return true;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (ptr) return;
    const pt = toScene(e), now = performance.now();
    lastTouch = now;
    if (visit) { gameTap(pt); return; }
    ptr = { id: e.pointerId, x0: pt.x, y0: pt.y, x: pt.x, y: pt.y, t0: now, kind: 'pending', onPet: false, dir: 0, ext: pt.x, rev: 0, hist: [[now, pt.x, pt.y]], holdTimer: 0 };
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const fp = state.pet, fside = fp && fp.stage !== 'egg' && !fp.away && !onPet(pt, 2) && pt.y > 10 ? (pt.x < 36 && placed(fp).L ? 'L' : pt.x > 56 && placed(fp).R ? 'R' : '') : '';
    if (fside) ptr.holdTimer = setTimeout(() => {      // press and hold furniture: sell it or put it away
      if (ptr && ptr.kind === 'pending' && Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0) < 4) { ptr.kind = 'done'; openFurnPiece(fside); }
    }, 550);
    if (!canTouchPlay()) return;          // taps on eggs and sleeping pets still work when the finger lifts
    if (toy.mode !== 'carry' && Math.hypot(pt.x - toy.x, pt.y - toy.y) <= 7) {
      ptr.kind = 'ball'; toy.mode = 'held'; toy.thrown = false; if (action && (action.bored || action.hw)) action = null; endHomeworkByTouch();
      return;
    }
    ptr.onPet = onPet(pt, 2);
    if (ptr.onPet) ptr.holdTimer = setTimeout(() => {
      if (ptr && ptr.kind === 'pending' && Math.hypot(ptr.x - ptr.x0, ptr.y - ptr.y0) < 4) startHold('cuddle');
    }, 450);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!ptr || e.pointerId !== ptr.id) return;
    const pt = toScene(e), now = performance.now();
    ptr.x = pt.x; ptr.y = pt.y; ptr.hist.push([now, pt.x, pt.y]); if (ptr.hist.length > 10) ptr.hist.shift();
    if (ptr.kind === 'ball') { toy.x = clampN(pt.x, 2, SW - 3); toy.y = clampN(pt.y, 3, FLOOR); return; }
    if (!canTouchPlay() || ptr.kind === 'done') return;
    const dx = pt.x - ptr.x0, dy = pt.y - ptr.y0;
    if (ptr.kind === 'pending' && dy < -12 && -dy > Math.abs(dx) * 1.2 && now - ptr.t0 < 400) { ptr.kind = 'done'; clearTimeout(ptr.holdTimer); jump(); return; }
    // count back-and-forth strokes
    if (!ptr.dir) { if (Math.abs(pt.x - ptr.ext) >= 2) { ptr.dir = Math.sign(pt.x - ptr.ext); ptr.ext = pt.x; } }
    else if ((pt.x - ptr.ext) * ptr.dir > 0) ptr.ext = pt.x;
    else if (Math.abs(pt.x - ptr.ext) >= 2) { ptr.dir = -ptr.dir; ptr.ext = pt.x; ptr.rev++; if (hold && hold.kind === 'rub') rubOnce(); }
    if ((ptr.kind === 'pending' || ptr.kind === 'cuddle') && ptr.onPet && ptr.rev >= 2 && onPet(pt, 6)) {
      clearTimeout(ptr.holdTimer); hold = null; startHold('rub'); return;
    }
    if (ptr.kind === 'pending' && Math.abs(dx) >= (ptr.onPet ? 14 : 4) && Math.abs(dx) > Math.abs(dy)) {
      clearTimeout(ptr.holdTimer);
      if (state.pet.stats.energy < 5) { ptr.kind = 'done'; say(`${state.pet.name} is too tired to walk around.`); return; }
      ptr.kind = 'walk'; tried('walk'); if (action && (action.bored || action.hw)) action = null; endHomeworkByTouch();
    }
    if (ptr.kind === 'walk') {
      const old = ptr.hist[0], speed = Math.abs(pt.x - old[1]) / Math.max(16, now - old[0]) * 1000;
      walkTo(pt.x - 16, speed > 70);
    }
  });
  function endPointer(e, cancel) {
    if (!ptr || e.pointerId !== ptr.id) return;
    const P0 = ptr; ptr = null; clearTimeout(P0.holdTimer);
    const now = performance.now(), dt = now - P0.t0, dx = P0.x - P0.x0, dy = P0.y - P0.y0, moved = Math.hypot(dx, dy), p = state.pet;
    if (P0.kind === 'ball') { if (toy.mode === 'held') throwToy(P0.hist); return; }
    if (P0.kind === 'walk') {
      stopWalking();
      if (canTouchPlay()) { petPos.flip = false; bump({ fun: 1 }); play(`${p.stage}_happy`, 700, { msg: `${p.name} looks up at you` }); save(); }
      return;
    }
    if (hold) { endHold(); return; }
    if (P0.kind === 'done' || cancel) return;
    if (dt < 450 && dy < -8 && -dy > Math.abs(dx) * 1.2 && canTouchPlay()) { jump(); return; }
    if (moved < 5 && dt < 600) tap();
  }
  canvas.addEventListener('pointerup', (e) => endPointer(e, false));
  canvas.addEventListener('pointercancel', (e) => endPointer(e, true));
  addEventListener('resize', () => { if (offered) offered.pos = ''; });

  // ---------- live playdates (code server: server/live.php) ----------
  // After the two QR scans, both phones join a short-lived room on the server and swap game moves a few times a
  // second: a shared dance score, finding the hider together, tug-of-war, waves and throwing the ball across.
  // Scanning each other's codes is still how a playdate starts, so only kids who are together can play.
  // Without the server (or offline) playdates work as before, each phone on its own clock.
  const liveUrl = () => serverUrl('live.php');
  const live = { room: '', seq: 0, out: [], busy: false, timer: 0, ok: 0, rtt: 1e9 };
  let liveOffset = 0;                                          // server clock minus this phone's clock
  const wallNow = () => Date.now() + liveOffset;
  const TUG_STOP = 1500;
  const newRoomId = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
  async function livePost(room, events) {
    const t0 = Date.now();
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const kill = setTimeout(() => ctl && ctl.abort(), 4000);
    try {
      const r = await fetch(liveUrl(), { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: ctl ? ctl.signal : undefined,
        body: JSON.stringify({ room, from: deviceId(), since: live.seq, events }) });
      const j = await r.json(), t1 = Date.now();
      if (j && j.now && t1 - t0 < live.rtt) { live.rtt = t1 - t0; liveOffset = j.now - (t0 + t1) / 2; }   // keep the quickest round trip
      return j;
    } finally { clearTimeout(kill); }
  }
  async function liveHello(room) {
    if (!liveUrl() || !room) return false;
    live.seq = 0; live.rtt = 1e9; liveOffset = 0;
    try {
      let j = await livePost(room, [{ k: 'hello', d: {}, t: Date.now() }]);
      if (j && j.ok) { live.seq = 0; j = await livePost(room, []); }       // a second trip sharpens the clock match
      return !!(j && j.ok);
    } catch { liveOffset = 0; return false; }
  }
  function liveStart(room) {
    live.room = room; live.out = []; live.ok = performance.now();
    clearInterval(live.timer); live.timer = setInterval(livePump, 300);
  }
  async function livePump() {
    if (!live.room || live.busy) return;
    const g = visit && visit.game;
    if (g && g.kind === 'tug' && g.dirty) { g.dirty = false; live.out.push({ k: 'tug', d: { n: g.taps }, t: wallNow() }); }
    live.busy = true;
    const events = live.out.splice(0, 20);
    try {
      const j = await livePost(live.room, events);
      if (j && j.ok) { live.ok = performance.now(); live.seq = j.seq; for (const e of j.events || []) onLive(e); }
      else live.out.unshift(...events);
    } catch { live.out.unshift(...events.filter((e) => e.k !== 'tug')); }
    finally { live.busy = false; }
  }
  function liveStop() {
    if (live.room) livePost(live.room, [{ k: 'bye', d: {}, t: wallNow() }]).catch(() => {});
    clearInterval(live.timer); live.room = ''; live.out = [];
  }
  const liveConnected = () => !!(live.room && visit && visit.go && performance.now() - live.ok < 3000);
  function liveSend(k, d) { if (live.room) live.out.push({ k, d: d || {}, t: wallNow() }); }
  // which side of the screen my pet is on during a QR playdate (same rule as renderSyncedVisit)
  const mySide = () => { const p = state.pet, f = visit && visit.friend; return (p && p.id || '') <= ((f && f.i) || '~') ? 'L' : 'R'; };
  const otherSide = (s) => (s === 'L' ? 'R' : 'L');
  function onLive(e) {
    if (!visit || !visit.go) return;
    const g = visit.game, now = performance.now(), fs = otherSide(mySide());
    if (e.k === 'wave') { visit.fx = (visit.fx || []).concat({ kind: 'wave', side: fs, start: now }); say(`👋 ${visit.friend.n} waves at you!`, 1500); lastStatusSet = now; }
    else if (e.k === 'throw') { visit.fx = (visit.fx || []).concat({ kind: 'throw', side: fs, start: now }); }
    else if (e.k === 'bye') { toast(`👋 ${visit.friend.n} said goodbye.`, 2500); }
    else if (g && e.k === 'dance' && g.kind === 'dance') { g.friendPoints = (g.friendPoints || 0) + (+e.d.p || 0); g.friendFlash = { t: now, perfect: !!e.d.perfect }; }
    else if (g && e.k === 'found' && g.kind === 'hide') {
      const r = +e.d.r;
      if (g.found[r] == null && r >= 0 && r < HIDE_ROUNDS) { g.found[r] = +e.d.k; g.friendFound = (g.friendFound || 0) + 1; say(`${visit.friend.n} found them! 🎉`, 1500); lastStatusSet = now; }
    }
    else if (g && e.k === 'tug' && g.kind === 'tug') g.friendTaps = Math.max(g.friendTaps || 0, +e.d.n || 0);
  }
  // live buttons in the visit bar
  function liveAction(kind) {
    if (!liveConnected()) return;
    const now = performance.now(), me = mySide();
    if (kind === 'wave') { visit.fx = (visit.fx || []).concat({ kind: 'wave', side: me, start: now }); liveSend('wave'); }
    if (kind === 'throw') {
      if ((visit.fx || []).some((f) => f.kind === 'throw' && now - f.start < 900)) return;
      visit.fx = (visit.fx || []).concat({ kind: 'throw', side: me, start: now }); liveSend('throw');
    }
  }
  document.querySelectorAll('[data-live]').forEach((b) => { b.onclick = () => liveAction(b.dataset.live); });
  let liveShown = null;
  function syncLiveBar() {
    const on = liveConnected();
    if (on === liveShown) return;
    liveShown = on;
    document.querySelectorAll('[data-live]').forEach((b) => { b.hidden = !on; });
    const tag = $('liveTag'); if (tag) tag.hidden = !on;
  }
  // waves and balls flying between the two pets, on top of whatever they're doing
  function drawLiveFx(now, y) {
    if (!visit || !visit.fx || !visit.fx.length) return;
    visit.fx = visit.fx.filter((f) => now - f.start < 1500);
    for (const f of visit.fx) {
      const t = (now - f.start) / 1500, x = f.side === 'L' ? 12 : 52;
      if (f.kind === 'wave') {
        for (let i = 0; i < 3; i++) drawHeart(x + 8 + i * 6, Math.round(y + 6 - t * 18 - i * 3));
        drawFx(ctx, 'sparkles', t, x, y, now);
      } else {
        const k = Math.min(1, (now - f.start) / 800), from = f.side === 'L' ? 30 : 64, to = f.side === 'L' ? 64 : 30;
        const bx = Math.round(from + (to - from) * k), by = Math.round(y + 18 - Math.sin(k * Math.PI) * 22);
        ctx.fillStyle = '#42263a'; ctx.fillRect(bx - 1, by - 2, 3, 5); ctx.fillRect(bx - 2, by - 1, 5, 3);
        ctx.fillStyle = '#f0566e'; ctx.fillRect(bx - 1, by - 1, 3, 3); ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - 1, by - 1, 1, 1);
        if (k >= 1) drawFx(ctx, 'sparkles', (now - f.start - 800) / 700, f.side === 'L' ? 52 : 12, y, now);
      }
    }
  }

  // ---------- playdate games: dance party, hide and seek, tug-of-war ----------
  // Everything in a game is worked out from its start time, so two phones that agreed on a start time
  // see the same dance and the same hiding spots. Each kid taps on their own phone. With a live room (server)
  // the phones also share their taps: one team dance score, a find on either phone counts for both, tug-of-war.
  const BEAT = 600, DANCE_BEATS = 64, LEAD = 2400, HIDE_ROUND = 15000, HIDE_ROUNDS = 3, CHEER_MS = 6000;
  const GAMES = {
    dance: { n: 'Dance party', e: '💃', len: DANCE_BEATS * BEAT },
    hide:  { n: 'Hide and seek', e: '🙈', len: HIDE_ROUND * HIDE_ROUNDS },
    tug:   { n: 'Tug-of-war', e: '🪢', len: 20000, live: true },     // needs a live room
  };
  const HIDE_SPOTS = [{ x: 4, n: 'box' }, { x: 40, n: 'bush' }, { x: 76, n: 'pillows' }];
  function rng(seed, i) {
    let h = ((Math.floor(seed / 1000) | 0) ^ Math.imul(i + 1, 2654435761)) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function newGame(kind, base) {
    const g = { kind, base, len: GAMES[kind].len, points: 0, max: 0, done: false, flash: null, judged: {}, found: {}, tries: {}, shake: null, text: '' };
    if (kind === 'dance') {
      g.notes = []; let gap = 0;
      for (let b = 4; b < DANCE_BEATS - 2; b++) { if (rng(base, b) < 0.62 || gap >= 2) { g.notes.push(b * BEAT); gap = 0; } else gap++; }
      g.max = g.notes.length * 2;
    } else if (kind === 'tug') {
      g.taps = 0; g.friendTaps = 0; g.max = 1;
    } else {
      g.spots = []; for (let r = 0; r < HIDE_ROUNDS; r++) g.spots.push(Math.floor(rng(base, 100 + r) * 3));
      g.max = HIDE_ROUNDS;
    }
    return g;
  }
  const gameMode = (m) => !!GAMES[m] || m === 'cheer';
  function finishGame() {
    const g = visit && visit.game;
    if (!g || g.done) return;
    g.done = true;
    const team = !!live.room;          // live: both phones count the same things, so they get the same stars
    const ratio = g.max ? (g.kind === 'dance' && team ? (g.points + (g.friendPoints || 0)) / (g.max * 2) : g.points / g.max) : 0;
    let msg = '';
    if (g.kind === 'tug') {
      g.won = g.taps > (g.friendTaps || 0); g.tie = g.taps === (g.friendTaps || 0);
      g.stars = g.won ? 3 : 2;
      msg = g.tie ? "It's a tie! What a pull!" : g.won ? 'You won the tug-of-war!' : `${visit.friend.n} pulled harder this time!`;
    } else if (g.kind === 'hide' && team) g.stars = Math.max(1, Object.keys(g.found).length);     // rounds anyone found the hider
    else g.stars = g.kind === 'dance' ? (ratio >= 0.7 ? 3 : ratio >= 0.4 ? 2 : 1) : Math.max(1, g.points);
    bump({ fun: 6 + g.stars * 3, energy: -3 }); earn(2 + g.stars);
    toast(`${GAMES[g.kind].e} ${msg ? msg + ' ' : (team ? `Team ${GAMES[g.kind].n.toLowerCase()}` : GAMES[g.kind].n) + ': '}${'⭐'.repeat(g.stars)}`, 3000);
    save(); syncUI();
  }
  // where each pet is in hide and seek at time k of the round
  function hideState(g, r, k) {
    const spot = HIDE_SPOTS[g.spots[r]], tx = spot.x + 8 - 16, fk = g.found[r];
    const pop = fk != null ? fk : 12000;
    return { spot, tx, pop, hidden: k >= 2500 && k < pop, popped: k >= pop };
  }
  function gameTap(pt) {
    const g = visit && visit.game;
    if (!g || g.done || !GAMES[visit.mode]) return;
    const e = wallNow() - g.base, now = performance.now();
    if (g.kind === 'tug') {
      if (e < 3000) { say('Wait for it… 🪢', 700); lastStatusSet = now; return; }
      if (e > g.len - TUG_STOP) return;      // the last moment is for both phones to catch up, so they agree on the winner
      g.taps++; g.dirty = true; g.pull = now;
      return;
    }
    if (g.kind === 'dance') {
      let best = -1, bd = 1e9;
      for (let i = 0; i < g.notes.length; i++) { if (g.judged[i]) continue; const d = Math.abs(g.notes[i] - e); if (d < bd) { bd = d; best = i; } }
      if (best < 0 || bd > 300) return;
      g.judged[best] = bd <= 150 ? 2 : 1; g.points += g.judged[best];
      g.flash = { t: now, perfect: bd <= 150 };
      liveSend('dance', { p: g.judged[best], perfect: bd <= 150 });
      say(bd <= 150 ? '✨ Perfect!' : '👍 Good!', 700); lastStatusSet = now;
      return;
    }
    const r = Math.min(HIDE_ROUNDS - 1, Math.floor(e / HIDE_ROUND)), k = e - r * HIDE_ROUND;
    if (k < 3000) { say('No peeking! 🙈', 900); lastStatusSet = now; return; }
    const hs = hideState(g, r, k);
    if (hs.popped || pt.y < SH - 30) return;
    const i = HIDE_SPOTS.findIndex((s) => pt.x >= s.x - 4 && pt.x <= s.x + 20);
    if (i < 0) return;
    if (i === g.spots[r]) {
      g.found[r] = k; if (!g.tries[r]) g.points++;
      liveSend('found', { r, k });
      say(g.tries[r] ? 'Found them! 🎉' : 'Found them on the first try! 🎉', 1500); lastStatusSet = now;
    } else {
      g.tries[r] = (g.tries[r] || 0) + 1; g.shake = { i, t: now };
      say(`Not behind the ${HIDE_SPOTS[i].n}!`, 1000); lastStatusSet = now;
    }
  }
  function drawSpot(i, now, g, wiggle) {
    const s = HIDE_SPOTS[i];
    let x = s.x;
    if (g.shake && g.shake.i === i && now - g.shake.t < 400) x += Math.round(Math.sin((now - g.shake.t) / 30) * 1.5);
    else if (wiggle && Math.floor(now / 160) % 7 === 0) x += 1;
    const P = (c, a, b, w = 1, h = 1) => { ctx.fillStyle = c; ctx.fillRect(a, b, w, h); }, top = SH - 19;
    if (s.n === 'box') {
      P('#42263a', x, top, 16, 18); P('#d9a066', x + 1, top + 1, 14, 16); P('#b87d48', x + 1, top + 1, 14, 2); P('#c98f58', x + 7, top + 3, 2, 14);
    } else if (s.n === 'bush') {
      P('#42263a', x + 2, top, 12, 18); P('#42263a', x, top + 3, 16, 15);
      P('#6dbb5a', x + 3, top + 1, 10, 16); P('#6dbb5a', x + 1, top + 4, 14, 13); P('#8fd46e', x + 4, top + 3, 3, 2); P('#8fd46e', x + 10, top + 7, 2, 2); P('#4f9a43', x + 6, top + 11, 4, 2);
    } else {
      P('#42263a', x, top + 5, 16, 13); P('#42263a', x + 2, top + 2, 12, 4);
      P('#e8b4d8', x + 1, top + 6, 14, 11); P('#bfe0f6', x + 3, top + 3, 10, 4); P('#f6d4ea', x + 2, top + 8, 5, 3); P('#c98cbf', x + 8, top + 13, 6, 1);
    }
  }
  function drawStar(x, y) {
    ctx.fillStyle = '#42263a'; ctx.fillRect(x + 2, y - 1, 3, 9); ctx.fillRect(x - 1, y + 2, 9, 3);
    ctx.fillStyle = '#ffd24a'; ctx.fillRect(x + 3, y, 1, 7); ctx.fillRect(x, y + 3, 7, 1); ctx.fillRect(x + 2, y + 2, 3, 3);
  }
  // L and R are { file, s, sp, n }; L stands on the left.
  function renderGame(now, L, R, y, mode) {
    const g = visit.game;
    if (!g) return;
    const e = wallNow() - g.base;
    if (mode === 'cheer') {
      drawSprite(L.file, `${L.s}_happy`, 0, now, 12, y, false); drawSprite(R.file, `${R.s}_happy`, 0, now, 52, y, true);
      drawFx(ctx, 'sparkles', (now % 2000) / 2000, 12, y, now); drawFx(ctx, 'sparkles', (now % 2000) / 2000, 52, y, now);
      const n = g.stars || 1; for (let i = 0; i < n; i++) drawStar(48 - n * 5 + i * 10, 6);
      g.text = `${L.n} and ${R.n} had so much fun! ${'⭐'.repeat(n)}`;
      return;
    }
    if (g.kind === 'dance') {
      const beat = Math.floor(e / BEAT), ph = (e % BEAT) / BEAT;
      const cols = ['rgba(255,90,160,0.2)', 'rgba(90,180,255,0.2)', 'rgba(255,220,90,0.2)'];
      for (let i = 0; i < 3; i++) { ctx.fillStyle = cols[(beat + i) % 3]; ctx.beginPath(); ctx.ellipse(16 + i * 32, 42, 14, 22, 0, 0, Math.PI * 2); ctx.fill(); }
      const move = beat < 4 ? 'idle' : ['happy', 'playful', 'happy', 'trick_roll'][Math.floor(beat / 2) % 4];
      const bob = beat < 4 ? 0 : -Math.round(Math.sin(ph * Math.PI) * 2), turn = Math.floor(beat / 4) % 2 === 1, t0 = now - (e % (BEAT * 2));
      drawSprite(L.file, `${L.s}_${move}`, t0, now, 12, y + bob, turn);
      drawSprite(R.file, `${R.s}_${move}`, t0, now, 52, y + bob, !turn);
      // the note lane: notes slide left into the circle on the beat
      ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(0, 1, SW, 11);
      const fl = g.flash && now - g.flash.t < 250;
      ctx.fillStyle = '#42263a'; ctx.fillRect(7, 3, 7, 7);
      ctx.fillStyle = fl ? (g.flash.perfect ? '#ffd24a' : '#ffffff') : '#fbe6d6'; ctx.fillRect(8, 4, 5, 5);
      const NC = ['#f0566e', '#5a9cf0', '#7dbb5a', '#b065d8'];
      for (let i = 0; i < g.notes.length; i++) {
        const dt = g.notes[i] - e;
        if (!g.judged[i] && dt < -300) g.judged[i] = -1;          // missed
        if (g.judged[i] || dt > LEAD || dt < -300) continue;
        const nx = Math.round(10 + dt / LEAD * 82);
        ctx.fillStyle = NC[i % 4]; ctx.fillRect(nx, 3, 1, 5); ctx.fillRect(nx - 2, 6, 3, 2); ctx.fillRect(nx + 1, 3, 2, 1);
      }
      if (g.flash && now - g.flash.t < 500) drawFx(ctx, 'sparkles', (now - g.flash.t) / 500, L.mine ? 12 : 52, y, now);
      if (g.friendFlash && now - g.friendFlash.t < 500) drawFx(ctx, 'sparkles', (now - g.friendFlash.t) / 500, L.mine ? 52 : 12, y, now);
      g.text = beat < 4 ? `💃 Get ready… ${4 - beat}` : g.friendPoints != null ? `💃 Team score: ${g.points + g.friendPoints} ⭐` : '💃 Tap when a note reaches the circle!';
      return;
    }
    if (g.kind === 'tug') {
      // the rope: the flag moves toward whoever is tapping faster
      const mineL = !!L.mine, tl = mineL ? g.taps : (g.friendTaps || 0), tr = mineL ? (g.friendTaps || 0) : g.taps;
      const mx = Math.round(48 - clampN((tl - tr) * 1.2, -20, 20)), ry = y + 18;
      ctx.fillStyle = '#8a5a3a'; ctx.fillRect(22, ry, 52, 2); ctx.fillStyle = '#c48a5a'; ctx.fillRect(22, ry, 52, 1);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(47, ry - 6, 2, 14);
      const lean = e > 3000 && e < g.len ? Math.round(Math.sin(now / 120) * 1) : 0, done = e >= g.len;
      const aL = done ? (tl >= tr ? 'happy' : 'sad') : 'playful', aR = done ? (tr >= tl ? 'happy' : 'sad') : 'playful';
      drawSprite(L.file, `${L.s}_${aL}`, 0, now, 6 - lean, y, false);
      drawSprite(R.file, `${R.s}_${aR}`, 0, now, 58 + lean, y, true);
      ctx.fillStyle = '#42263a'; ctx.fillRect(mx - 1, ry - 8, 2, 10); ctx.fillStyle = '#f0566e'; ctx.fillRect(mx + 1, ry - 8, 6, 4);   // the flag, on top
      if (g.pull && now - g.pull < 200) drawFx(ctx, 'sparkles', (now - g.pull) / 200, mineL ? 6 : 58, y, now);
      g.text = e < 3000 ? `🪢 Get ready… ${3 - Math.floor(e / 1000)}` : e > g.len - TUG_STOP ? `🪢 Stop! You ${g.taps} · ${visit.friend.n} ${g.friendTaps || 0}` : `🪢 Tap tap tap! You ${g.taps} · ${visit.friend.n} ${g.friendTaps || 0}`;
      return;
    }
    // hide and seek: the pets take turns hiding, and you find them
    const r = Math.min(HIDE_ROUNDS - 1, Math.floor(e / HIDE_ROUND)), k = e - r * HIDE_ROUND;
    const hiderL = r % 2 === 0, hider = hiderL ? L : R, seeker = hiderL ? R : L, hx = hiderL ? 12 : 52, sx = hiderL ? 52 : 12;
    const hs = hideState(g, r, k);
    drawSprite(seeker.file, k < 3000 ? `${seeker.s}_sleep` : hs.popped ? `${seeker.s}_happy` : `${seeker.s}_idle`, 0, now, sx, y, !hiderL);
    for (let i = 0; i < 3; i++) drawSpot(i, now, g, !hs.popped && k > 7000 && i === g.spots[r]);
    if (k < 2500) {
      const t = clampN((k - 500) / 2000, 0, 1);
      drawSprite(hider.file, `${hider.s}_walk`, 0, now, Math.round(hx + (hs.tx - hx) * t), y, hs.tx < hx);
    } else if (hs.popped) {
      const d = k - hs.pop;
      if (d < 1500) {
        const jy = -Math.round(Math.sin(Math.min(1, d / 500) * Math.PI) * 8);
        drawSprite(hider.file, `${hider.s}_happy`, 0, now, hs.tx, y + jy, false);
        drawFx(ctx, 'sparkles', d / 1500, hs.tx, y, now);
      } else {
        const t = clampN((d - 1500) / 1500, 0, 1);
        drawSprite(hider.file, t < 1 ? `${hider.s}_walk` : `${hider.s}_happy`, 0, now, Math.round(hs.tx + (hx - hs.tx) * t), y, t < 1 && hx < hs.tx);
      }
    }
    g.text = k < 3000 ? `🙈 ${seeker.n} is counting… ${3 - Math.floor(k / 1000)}` : hs.popped ? (g.found[r] != null ? `Found ${hider.n}! 🎉` : `There's ${hider.n}! Peekaboo!`) : `Where is ${hider.n} hiding? Tap a hiding spot!`;
  }

  // ---------- likes, dislikes and the hatch certificate ----------
  // Rooms have traits; each kind of pet dislikes some traits, depending on where it feels at home
  // (a night pet finds bright rooms too bright). Pets made in the editor can set species.dislikes.rooms.
  const ROOM_TRAITS = {
    backyard: ['bright', 'open'], sunroom: ['bright'], burrow: ['dark', 'cramped'], cave: ['dark', 'hot', 'dry'], sky: ['bright', 'open', 'dry'],
    night: ['dark'], crystal: ['dark', 'cramped'], snow: ['cold', 'wet'], garden: ['bright'], hutch: ['cramped'], beach: ['bright', 'hot', 'wet', 'open'],
  };
  const HOME_DISLIKES = {
    night: ['bright'], crystal: ['bright'], snow: ['hot'], cave: ['cold', 'wet'], sky: ['cramped'], beach: ['dry'], burrow: ['open'], hutch: ['open'],
    garden: ['dark', 'cold'], sunroom: ['dark', 'cold'], backyard: ['dark', 'cramped'], woods: ['hot'], forest: ['hot', 'dry'], bamboo: ['hot', 'dry'], cozy: ['cold'],
  };
  const TRAIT_WORDS = { bright: 'Bright rooms', dark: 'Dark rooms', hot: 'Hot places', cold: 'The cold', wet: 'Getting wet', dry: 'Dry places', cramped: 'Cramped spaces', open: 'Big open spaces' };
  const TRAIT_E = { bright: '☀️', dark: '🌑', hot: '🔥', cold: '❄️', wet: '💧', dry: '🏜️', cramped: '📦', open: '🌬️' };
  const TRAIT_SAY = { bright: "It's too bright in here", dark: "It's too dark in here", hot: "It's too hot in here", cold: "Brrr, it's too cold in here", wet: "It's too wet in here", dry: "It's too dry in here", cramped: "It's too cramped in here", open: 'This room feels too big and open' };
  const roomTraits = (k) => { const T = HABITATS[k] || {}; return T.traits || ROOM_TRAITS[k] || (T.walls === 'night' ? ['dark'] : []); };
  const dislikedTraits = (sp) => { const d = spInfo(sp).dislikes; return (d && d.rooms) || HOME_DISLIKES[habitatFor(sp)] || []; };
  const roomBad = (sp, k) => roomTraits(k).filter((t) => dislikedTraits(sp).includes(t));
  const badRoomsFor = (sp) => Object.keys(HABITATS).filter((k) => roomBad(sp, k).length);
  const PERSONA_LIKES = { playful: '🎾 Playing fetch', sleepy: '😴 Long naps', curious: '🔍 Exploring every corner', shy: '🤝 Quiet visits with friends', social: '💌 Visits from friends', brave: '⭐ Learning new tricks', silly: '🤪 Being goofy', foodie: '🍪 Snacks, snacks, snacks' };
  const PERSONA_DISLIKES = { playful: '🪑 Sitting still', sleepy: '⏰ Being woken up', curious: '🥱 Being bored', shy: '🙈 Too many belly rubs', social: '🥺 Being alone', brave: '🐢 Going slow', silly: '😐 Being serious', foodie: '🍽️ An empty bowl' };
  const plural = (n) => (/(s|sh|ch|x)$/i.test(n) ? n : /[^aeiou]y$/i.test(n) ? `${n.slice(0, -1)}ies` : `${n}s`);
  const foodWord = (k) => { const F = FOODS[k]; return F ? `${F.e} ${plural(F.n)}` : ''; };
  // Each pet also likes one snack and dislikes one, picked when it hatches.
  function ensureTastes(p) {
    if (!p || p.stage === 'egg' || (p.tastes && FOODS[p.tastes.likes] && FOODS[p.tastes.dislikes])) return;
    const fav = (SP()[p.species] || {}).special;
    const no = pick(['blueberry', 'strawberry', 'lemon'].filter((f) => f !== fav && FOODS[f]));
    const yes = pick(MENU.filter((f) => f !== fav && f !== no && FOODS[f]));
    p.tastes = { likes: yes, dislikes: no };
  }
  // the room they're in right now isn't to their liking
  function roomGrumble(p) {
    if (!p || p.stage === 'egg' || p.asleep || p.away) return '';
    const bad = roomBad(p.species, p.room || habitatFor(p.species));
    return bad.length ? `${TRAIT_SAY[bad[0]]} for ${p.name} 😣` : '';
  }
  const findPets = (sp, coat) => [
    ...state.pets.filter((q) => q.stage !== 'egg' && q.species === sp && (!coat || q.coat === coat || q.adultCoat === coat)),
    ...state.meadow.filter((m) => m.species === sp && (!coat || m.coat === coat || m.adultCoat === coat)).map((m) => Object.assign({ meadow: true }, m)),
  ];
  function certHtml(p, fresh) {
    const sp = SP()[p.species], info = spInfo(p.species), coat = sp.coats[coatOf(p)] || sp.coats[p.coat] || {};
    const stage = p.stage === 'egg' ? 'baby' : p.stage, home = habitatFor(p.species);
    const when = new Date(p.hatched || p.born || Date.now());
    const loves = [], nopes = [];
    if (sp.special && FOODS[sp.special]) loves.push(`${foodWord(sp.special)} <em>(favorite!)</em>`);
    if (p.tastes && FOODS[p.tastes.likes]) loves.push(foodWord(p.tastes.likes));
    loves.push(`🏠 The ${esc(HABITATS[home].n)}`);
    if (p.personality && PERSONA_LIKES[p.personality]) loves.push(PERSONA_LIKES[p.personality]);
    if (p.tastes && FOODS[p.tastes.dislikes]) nopes.push(foodWord(p.tastes.dislikes));
    for (const t of dislikedTraits(p.species)) {
      const eg = Object.keys(HABITATS).filter((k) => roomTraits(k).includes(t)).slice(0, 2).map((k) => HABITATS[k].n);
      nopes.push(`${TRAIT_E[t] || '👎'} ${TRAIT_WORDS[t] || t}${eg.length ? ` <em>(${esc(eg.join(', '))})</em>` : ''}`);
    }
    if (p.personality && PERSONA_DISLIKES[p.personality]) nopes.push(PERSONA_DISLIKES[p.personality]);
    const per = p.personality && PERSONALITIES[p.personality];
    const extra = [];
    if (p.gift) extra.push(`🎁 A gift from ${esc(p.gift.from)}`);
    if (rebirthOf(p.species)) extra.push('🔥 Reborn from its own flames, again and again');
    if (sp.group === 'seasonal') extra.push('📅 A seasonal pet');
    if (sp.group === 'classroom') extra.push('🍎 A classroom pet');
    if (p.meadow) extra.push('🌼 Resting in the Meadow');
    const confetti = fresh ? `<div class="confetti">${['🎉', '✨', '🎊', '💖', '⭐', '🎈', '🎉', '✨', '💖', '⭐'].map((c, i) => `<i style="--i:${i}">${c}</i>`).join('')}</div>` : '';
    return `<div class="cert ${fresh ? 'fresh' : ''}">${confetti}
      <div class="cert-top">🐣 Certificate of Hatching</div>
      <div class="cert-pic"><canvas width="32" height="32" id="certPic"></canvas></div>
      <div class="cert-name">${esc(p.name)}</div>
      <div class="cert-sub">${esc(`${STAGE_LABEL[stage] || ''} ${sp.name}`)} · ${esc(coat.name || '')} coat${coat.kind && coat.kind !== 'normal' ? ` <span class="tag">${coat.kind === 'signature' ? 'super rare' : 'rare'}</span>` : ''}</div>
      <dl class="cert-facts">
        <dt>Hatched</dt><dd>${esc(when.toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }))}</dd>
        ${per ? `<dt>Personality</dt><dd>${per.e} <strong>${esc(per.n)}</strong>: ${esc(per.d)}</dd>` : ''}
        <dt>Home</dt><dd>🏠 ${esc(HABITATS[home].n)}</dd>
      </dl>
      <div class="cert-cols">
        <div><h4>❤️ Loves</h4><ul>${loves.map((x) => `<li>${x}</li>`).join('')}</ul></div>
        <div><h4>👎 Doesn't like</h4><ul>${nopes.map((x) => `<li>${x}</li>`).join('') || '<li>Almost nothing!</li>'}</ul></div>
      </div>
      ${extra.length ? `<p class="cert-extra">${extra.join('<br>')}</p>` : ''}
      <div class="cert-foot"><span>Pufflings Pet Registry</span><span class="cert-stamp">🐾 OFFICIAL</span></div>
    </div>`;
  }
  function openCertificate(p, fresh) {
    if (!p) return;
    if (!p.meadow) ensureTastes(p);
    const stage = p.stage === 'egg' ? 'baby' : p.stage;
    openSheet(fresh ? `Welcome, ${p.name}!` : `${p.name}'s certificate`, certHtml(p, fresh), (b) => {
      thumb(b.querySelector('#certPic'), coatFile(p.species, coatOf(p)), `${stage}_happy`);
    });
    if (!p.meadow) save();
  }
  // A coat in the Pet Book: show the pet that has it, or what that kind of pet is like.
  function openBookCard(sp, coat) {
    const pets = findPets(sp, coat);
    if (pets.length === 1) return openCertificate(pets[0]);
    if (pets.length > 1) {
      return openSheet(`Your ${SP()[sp].name}s`, pets.map((q, i) => `<button class="row pick-pet" data-i="${i}"><canvas width="32" height="32" data-c="${i}"></canvas>
        <div class="grow"><strong>${esc(q.name)}</strong><div class="sub">${q.meadow ? 'In the Meadow' : esc(STAGE_LABEL[q.stage] || '')}</div></div><span>📜</span></button>`).join(''), (b) => {
        b.querySelectorAll('[data-c]').forEach((c) => { const q = pets[+c.dataset.c]; thumb(c, coatFile(q.species, coatOf(q)), `${q.stage}_idle`); });
        b.querySelectorAll('[data-i]').forEach((el) => { el.onclick = () => openCertificate(pets[+el.dataset.i]); });
      });
    }
    const S = SP()[sp], home = habitatFor(sp), c = S.coats[coat] || {};
    const nope = dislikedTraits(sp).map((t) => `<li>${TRAIT_E[t] || '👎'} ${TRAIT_WORDS[t] || t}</li>`).join('');
    openSheet(S.name, `<div class="cert">
      <div class="cert-top">📖 All about ${esc(plural(S.name))}</div>
      <div class="cert-pic"><canvas width="32" height="32" id="certPic"></canvas></div>
      <div class="cert-name">${esc(S.name)}</div><div class="cert-sub">${esc(c.name || '')} coat</div>
      <div class="cert-cols">
        <div><h4>❤️ Loves</h4><ul>${S.special && FOODS[S.special] ? `<li>${foodWord(S.special)}</li>` : ''}<li>🏠 The ${esc(HABITATS[home].n)}</li></ul></div>
        <div><h4>👎 Doesn't like</h4><ul>${nope || '<li>Almost nothing!</li>'}</ul></div>
      </div>
      <p class="cert-extra">Every ${esc(S.name)} also has its own personality and its own snack likes and dislikes.</p>
    </div>`, (b) => thumb(b.querySelector('#certPic'), c.file || coatFile(sp, coat), 'adult_happy'));
  }
  // light text on dark room swatches
  function darkColor(hex) {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return false;
    const n = parseInt(m[1], 16), r = n >> 16, g = (n >> 8) & 255, bl = n & 255;
    return 0.299 * r + 0.587 * g + 0.114 * bl < 120;
  }

  // ---------- special characters in the store apps ----------
  // Secret pets aren't inside the App Store and Google Play builds. An egg code for one (or the owner pass)
  // downloads that pet from the website once and keeps it on this device.
  const CHAR_KEY = 'puffling.chars.v1';
  let charStore = null;
  function loadChars() {
    if (charStore) return charStore;
    try { charStore = JSON.parse(localStorage.getItem(CHAR_KEY) || '{}') || {}; } catch { charStore = {}; }
    return charStore;
  }
  function installChars() {
    if (!atlas) return 0;
    let n = 0;
    for (const [k, ch] of Object.entries(loadChars())) {
      if (!ch || !ch.def || atlas.species[k]) continue;
      atlas.species[k] = ch.def; n++;
      for (const [file, url] of Object.entries(ch.images || {})) { const i = new Image(); i.src = url; sheets[file] = i; }
      if (ch.food && ch.def.special && !FOODS[ch.def.special]) FOODS[ch.def.special] = ch.food;
    }
    if (n) FILE_SP = null;
    return n;
  }
  const blobToData = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(b); });
  async function importChars(want) {          // want: a list of species keys, or (species) => true for the ones to fetch
    const base = (CFG0.publicUrl || '').replace(/[^/]*$/, '');
    if (!base) throw new Error('no website address in config.js');
    const remote = await (await fetch(`${base}pets/pets.json`, { cache: 'no-cache' })).json();
    const keys = Object.keys(remote.species || {}).filter((k) => !SP()[k] && (typeof want === 'function' ? want(remote.species[k]) : want.includes(k)));
    if (!keys.length) return [];
    const chars = loadChars();
    for (const k of keys) {
      const def = remote.species[k], images = {};
      for (const c of Object.values(def.coats)) {
        const r = await fetch(`${base}pets/${c.file}`, { cache: 'no-cache' });
        if (!r.ok) throw new Error(`missing ${c.file}`);
        images[c.file] = await blobToData(await r.blob());
      }
      chars[k] = { def, images, food: def.special && remote.foods && remote.foods[def.special] ? remote.foods[def.special] : null, at: Date.now() };
    }
    localStorage.setItem(CHAR_KEY, JSON.stringify(chars));
    installChars();
    state.charKeys = Array.from(new Set([...(state.charKeys || []), ...keys]));
    stashMissing(); save(); syncUI();
    return keys;
  }
  // if the phone cleared its storage, fetch the characters again (the save remembers which ones)
  function refetchChars() {
    const miss = (state.charKeys || []).filter((k) => !SP()[k]);
    if (miss.length && navigator.onLine !== false) importChars(miss).catch(() => {});
  }

  // ---------- pets you made (maker.html on the website) ----------
  // A pet code holds the whole drawing, so it works offline and nothing is uploaded. Codes live in the save
  // (state.myPets); friends' made pets ride along in their playdate codes so both phones can draw them.
  const MADE_MAX = 20;
  const madeCode = (s) => (String(s || '').match(/PUFFPET1\.[A-Za-z0-9_-]{20,4000}/) || [])[0] || '';
  function installMade() {
    const PC = window.PufflingCustom;
    if (!PC || !atlas) return;
    const list = [...(state.myPets || []).map((c) => [c, 'mine']), ...(state.friends || []).concat(state.stashedFriends || []).filter((f) => f.x).map((f) => [f.x, 'visiting'])];
    let n = 0;
    for (const [code, group] of list) {
      const key = PC.keyOf(code);
      if (atlas.species[key]) { if (group === 'mine') atlas.species[key].group = 'mine'; continue; }
      const made = PC.makeSpecies(code, atlas.animations, { group, cols: atlas.columns, rows: atlas.rows });
      if (!made) continue;
      atlas.species[key] = made.def;
      for (const [file, cv] of Object.entries(made.sheets)) { const i = new Image(); i.src = cv.toDataURL(); sheets[file] = i; }
      n++;
    }
    if ((state.myPets || []).length && !(atlas.categories || {}).mine) atlas.categories = Object.assign({ mine: '🎨 Pets you made' }, atlas.categories || {});
    if (n) FILE_SP = null;
  }
  function importMade(raw) {
    const PC = window.PufflingCustom, code = madeCode(raw), d = code && PC && PC.decode(code);
    if (!d) { toast("That pet code didn't work. Make sure the whole code was copied.", 3500); return false; }
    const key = PC.keyOf(code);
    state.myPets = state.myPets || [];
    if (!state.myPets.some((c) => PC.keyOf(c) === key)) {
      if (state.myPets.length >= MADE_MAX) { toast(`You already have ${MADE_MAX} pets you made. Remove one in ⚙️ Settings to add another.`, 4000); return false; }
      state.myPets.push(code);
    }
    installMade(); stashMissing(); save(); syncUI();
    closeSheet();
    if (canAddRoom()) { openEggPicker(state.pets.length === 0); toast(`🎨 ${d.name} is in your egg list. Pick its egg!`, 3500); }
    else toast(`🎨 ${d.name} is in your egg list! Your house is full, so add a room or move a pet to the Meadow to hatch one.`, 5000);
    return true;
  }
  function makerUrl() { return (CFG0.publicUrl || location.href).replace(/play\/.*$/, '').replace(/[^/]*$/, '') + 'maker.html'; }
  function openMadeImport() {
    openSheet('🎨 Add a pet you made', `
      <p class="small">Draw your own pet at <a href="${esc(makerUrl())}" target="_blank" rel="noopener">the Pufflings pet maker</a>, tap “Make my pet code”, then scan it or paste it here.</p>
      <textarea class="field" id="madeIn" placeholder="PUFFPET1.…" autocomplete="off"></textarea>
      <div class="seg"><button class="btn primary" id="madeAdd">Add my pet</button><button class="btn" id="madeScan">📷 Scan</button></div>
      ${(state.myPets || []).length ? `<h3>Pets you made</h3>${state.myPets.map((c, i) => { const k = window.PufflingCustom.keyOf(c), sp = SP()[k]; return sp ? `<div class="row"><canvas width="32" height="32" data-madethumb="${k}"></canvas><div class="grow"><strong>${esc(sp.name)}</strong></div>${state.pets.some((q) => q.species === k) || state.meadow.some((m) => m.species === k) ? '<span class="sub">Hatched</span>' : `<button class="btn" data-madedel="${i}">Remove</button>`}</div>` : ''; }).join('')}` : ''}`, (b) => {
      b.querySelector('#madeAdd').onclick = () => importMade(b.querySelector('#madeIn').value);
      b.querySelector('#madeScan').onclick = openScanner;
      b.querySelectorAll('[data-madethumb]').forEach((c) => thumb(c, coatFile(c.dataset.madethumb, 'original'), 'adult_happy'));
      b.querySelectorAll('[data-madedel]').forEach((el) => { el.onclick = () => {
        const c = state.myPets.splice(+el.dataset.madedel, 1)[0], k = window.PufflingCustom.keyOf(c);
        if (SP()[k] && !(state.friends || []).some((f) => f.x === c)) delete atlas.species[k];
        state.eggGifts = state.eggGifts.filter((g) => g.sp !== k);
        save(); openMadeImport();
      }; });
    });
  }
  // a friend's made pet, for playdates and the friend list
  function installVisiting(code) {
    const PC = window.PufflingCustom, key = PC && PC.keyOf(code);
    if (!key || (atlas && atlas.species[key])) return;
    const made = PC.makeSpecies(code, atlas.animations, { group: 'visiting', cols: atlas.columns, rows: atlas.rows });
    if (!made) return;
    atlas.species[key] = made.def;
    for (const [file, cv] of Object.entries(made.sheets)) { const i = new Image(); i.src = cv.toDataURL(); sheets[file] = i; }
    FILE_SP = null;
  }

  // ---------- input ----------
  document.querySelectorAll('.actions button').forEach((b) => { b.onclick = () => doAction(b.dataset.act); });
  $('dismissHint').onclick = () => { state.hintDismissed = true; save(); syncUI(); };
  $('installBtn').onclick = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch {}
    deferredInstall = null; syncUI();
  };
  addEventListener('hashchange', () => { readFriendLink(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { tick(); save(); syncNative(true); } else { tick(); syncUI(); if (state.pet && state.pet.certPending && sheetWrap.hidden && !hatching.has(state.pet.id) && !action) showCertIfPending(state.pet); } });

  // Friend codes travel in links and QR codes as #friend=<code>. Returns { f, t } or null.
  function parseFriend(text) {
    const m = String(text).match(/friend=([\w-]+)/);
    if (!m) return null;
    try {
      let f = dec(m[1]);
      if (f && !f.sp && f.v) f = { n: f.n, sp: 'puffling', c: f.v, s: f.s };   // links from v1
      const PC = window.PufflingCustom;
      if (f && typeof f.x === 'string' && PC && PC.decode(f.x) && PC.keyOf(f.x) === f.sp && atlas) installVisiting(f.x);
      if (!(f && f.n && SP()[f.sp] && SP()[f.sp].coats[f.c] && ['baby', 'teen', 'adult', 'scruffy'].includes(f.s))) return null;
      const out = { n: String(f.n).slice(0, 16), sp: f.sp, c: f.c, s: f.s };
      if (typeof f.i === 'string') out.i = f.i.slice(0, 12);
      if (typeof f.x === 'string' && SP()[f.sp] && SP()[f.sp].code === f.x) out.x = f.x;
      if (typeof f.r === 'string' && /^\w{1,16}$/.test(f.r)) out.r = f.r;
      const g = typeof f.g === 'number' ? f.g : 0, w = typeof f.w === 'string' ? f.w.slice(0, 12) : '';
      const a = typeof f.a === 'string' && GAMES[f.a] ? f.a : '';
      const l = typeof f.l === 'string' && /^[a-z0-9]{12}$/.test(f.l) ? f.l : '';
      if (out.s === 'teen' && !SP()[out.sp].coats[out.c]) return null;
      return { f: out, t: typeof f.t === 'number' ? f.t : 0, g, w, a, l };
    } catch { return null; }
  }
  function addFriend(f) {
    if (f.i && state.pets.some((q) => q.id === f.i)) return null;   // one of my own pets
    const i = state.friends.findIndex((x) => (f.i && x.i === f.i) || (x.n === f.n && x.sp === f.sp));
    if (i >= 0) { state.friends[i] = { ...state.friends[i], ...f }; save(); return state.friends[i]; }
    state.friends.push(f); save();
    return f;
  }
  function offerMove(force) {
    if (!OLD_HOME || (!force && (!state.pets.length || Date.now() - (state.movePrompt || 0) < 12 * HOUR))) return;
    state.movePrompt = Date.now(); save();
    const host = CFG0.publicUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    openSheet('🏡 Pufflings has moved!', `<p>Pufflings has a new home at <strong>${esc(host)}</strong>. Friend codes and QR playdates now use the new address.</p>
      <p>Tap below to bring all your pets, coins and rooms along. Then, on the new page, tap <strong>Share → Add to Home Screen</strong>, and you can delete this old icon.</p>
      <button class="btn primary" id="moveGo">🧳 Bring my pets to the new home</button>
      <p class="small">Your pets stay here too, until you delete this old copy.</p>`, (b) => {
      b.querySelector('#moveGo').onclick = () => { tick(); save(); location.href = `${CFG0.publicUrl}#move=${enc(state)}`; };
    });
  }
  function arriveMove(code) {
    let s2;
    try { s2 = dec(code); } catch { s2 = null; }
    if (!s2 || !Array.isArray(s2.pets)) return toast("That move link didn't work. Try again from the old page.", 4500);
    const take = () => {
      s2.pets.forEach((q) => { q.last = Date.now(); });
      state = s2; migrate(); save(); closeSheet(); syncUI(); refetchChars();
      toast(`🧳 Welcome to the new home${state.pet ? `, ${state.pet.name}` : ''}! Tap Share → Add to Home Screen to keep it.`, 5000);
    };
    if (!state.pets.some((q) => q.stage !== 'egg')) return take();
    openSheet('🧳 Moving in', `<p>You already have pets here: ${state.pets.map((q) => esc(q.name || 'an egg')).join(', ')}.</p>
      <p>Use the moved pets instead (${s2.pets.map((q) => esc(q.name || 'an egg')).join(', ')})?</p>
      <button class="btn primary" id="mvYes">Use the moved pets</button><button class="btn" id="mvNo">Keep the pets here</button>`, (b) => {
      b.querySelector('#mvYes').onclick = take;
      b.querySelector('#mvNo').onclick = closeSheet;
    });
  }
  function readFriendLink() {
    for (const [k, fn] of [['home', receiveHome], ['back', receiveBack]]) {
      const o = codeIn(location.hash, k);
      if (o) { history.replaceState(null, '', location.href.split('#')[0]); setTimeout(() => fn(o), 500); return; }
    }
    if (/move=/.test(location.hash)) {
      const code = location.hash.replace(/^.*move=/, '');
      history.replaceState(null, '', location.href.split('#')[0]);
      setTimeout(() => arriveMove(code), 400);
      return;
    }
    if (/redeem=/.test(location.hash)) {
      const code = location.hash;
      history.replaceState(null, '', location.href.split('#')[0]);
      setTimeout(() => redeem(code), 500);
      return;
    }
    if (/pet=PUFFPET1/.test(location.hash)) {
      const code = madeCode(location.hash);
      history.replaceState(null, '', location.href.split('#')[0]);
      setTimeout(() => importMade(code), 700);
      return;
    }
    if (/egg=/.test(location.hash)) {
      const egg = parseEgg(location.hash);
      history.replaceState(null, '', location.href.split('#')[0]);
      if (egg) setTimeout(() => receiveEgg(egg), 500);
      return;
    }
    if (!/friend=/.test(location.hash)) return;
    const got = parseFriend(location.hash);
    if (got && addFriend(got.f)) setTimeout(() => toast(`${got.f.n} is now your friend! Visit them from 💌`, 3500), 600);
    history.replaceState(null, '', location.href.split('#')[0]);
  }

  // ---------- QR playdates ----------
  const scripts = {};
  const loadScript = (src) => scripts[src] || (scripts[src] = new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => { delete scripts[src]; rej(new Error(src)); };
    document.head.appendChild(s);
  }));

  function codeFor(p, withTime, extra) {
    const s = p.stage === 'egg' ? 'baby' : p.stage;
    const o = { n: p.name, sp: p.species, c: s === 'adult' && p.adultCoat ? p.adultCoat : p.coat, s, i: p.id, r: p.room || habitatFor(p.species) };
    if (spInfo(p.species).code) o.x = spInfo(p.species).code;
    if (withTime) o.t = Date.now();
    if (extra) Object.assign(o, extra);
    return `${shareBase()}#friend=${enc(o)}`;
  }

  function qrFor(text) {
    const qr = window.qrcode(0, text.length > 300 ? 'L' : 'M'); qr.addData(text); qr.make();   // long codes: less error correction, so the squares stay big
    const n = qr.getModuleCount(), q = 4, size = n + q * 2;
    const paint = (cv) => {
      const c = cv.getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, size, size); c.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) c.fillRect(k + q, r + q, 1, 1);
    };
    return { size, paint };
  }

  async function openMyCode() {
    try { await loadScript('vendor/qrcode.min.js'); } catch { return toast('Could not load the code maker. Check your connection.'); }
    const games = [['', '🎾', 'Play'], ['dance', GAMES.dance.e, GAMES.dance.n], ['hide', GAMES.hide.e, 'Hide & seek']].concat(liveUrl() ? [['tug', GAMES.tug.e, GAMES.tug.n]] : []);
    if (!GAMES[state.playGame]) state.playGame = '';
    const paintCode = (b) => {
      const { size, paint } = qrFor(codeFor(state.pet, true, state.playGame ? { a: state.playGame } : null));
      const c = b.querySelector('#qrc'); c.width = c.height = size; paint(c);
      b.querySelectorAll('[data-game]').forEach((el) => el.classList.toggle('on', el.dataset.game === state.playGame));
    };
    openSheet(`${state.pet.name}'s playdate code`, `
      <h3>What should we play?</h3>
      <div class="seg">${games.map(([k, e, n]) => `<button class="btn" data-game="${k}">${e} ${n}</button>`).join('')}</div>
      <div class="qr-wrap"><canvas id="qrc" width="64" height="64" aria-label="Playdate QR code"></canvas></div>
      <p class="small center">On your friend's phone: open Pufflings, tap 💌 Visit, then 📷 Scan code. This code works for 15 minutes.</p>
      <button class="btn primary" id="scanBack">📷 Now scan their code</button>`, (b) => {
      paintCode(b);
      b.querySelectorAll('[data-game]').forEach((el) => { el.onclick = () => { state.playGame = el.dataset.game; save(); paintCode(b); }; });
      b.querySelector('#scanBack').onclick = openScanner;
    });
  }

  let scan = null;   // { stream, timer }
  async function openScanner() {
    closeSheet();
    const ov = $('scanner'), video = $('scanVideo'), msg = $('scanMsg');
    msg.textContent = "Point the camera at your friend's playdate code";
    ov.hidden = false;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      msg.textContent = "This browser can't use the camera. Ask your friend to share their link instead.";
      return;
    }
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    } catch (e) {
      msg.textContent = 'The camera is blocked. Allow camera access for Pufflings in your phone settings, then try again.';
      return;
    }
    scan = { stream, timer: 0 };
    video.srcObject = stream;
    try { await video.play(); } catch {}
    try { await loadScript('vendor/jsqr.min.js'); } catch { msg.textContent = 'Could not load the scanner. Check your connection.'; return; }
    const cv = document.createElement('canvas'), cx2 = cv.getContext('2d');
    let warned = false;
    const look = () => {
      if (!scan) return;
      if (video.readyState >= 2 && video.videoWidth) {
        const k = Math.min(1, 480 / Math.max(video.videoWidth, video.videoHeight));
        cv.width = Math.round(video.videoWidth * k); cv.height = Math.round(video.videoHeight * k);
        cx2.drawImage(video, 0, 0, cv.width, cv.height);
        const img = cx2.getImageData(0, 0, cv.width, cv.height);
        const hit = window.jsQR(img.data, cv.width, cv.height, { inversionAttempts: 'dontInvert' });
        if (hit && hit.data) {
          if (/redeem=|^[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{40,}(\.s\d{1,2})?$/.test(hit.data.trim())) { stopScanner(); redeem(hit.data); return; }
          if (madeCode(hit.data) && !/friend=/.test(hit.data)) { stopScanner(); importMade(hit.data); return; }
          const egg = parseEgg(hit.data);
          if (egg) { stopScanner(); receiveEgg(egg); return; }
          const home = codeIn(hit.data, 'home');
          if (home) { stopScanner(); receiveHome(home); return; }
          const back = codeIn(hit.data, 'back');
          if (back) { stopScanner(); receiveBack(back); return; }
          const got = parseFriend(hit.data);
          if (got) { stopScanner(); gotPlaydate(got); return; }
          if (!warned) { msg.textContent = "That's not a Pufflings playdate code."; warned = true; }
        }
      }
      scan.timer = setTimeout(look, 180);
    };
    look();
  }
  function stopScanner() {
    if (scan) { clearTimeout(scan.timer); scan.stream.getTracks().forEach((t) => t.stop()); scan = null; }
    $('scanVideo').srcObject = null;
    $('scanner').hidden = true;
  }

  // QR playdates have no internet connection, so the two phones agree on a start time instead:
  // the first phone to scan shows a reply code holding that time, the second phone scans it, and both
  // play the same visit, driven by the clock, from that moment on.
  async function gotPlaydate({ f, t, g, w, a, l }) {
    const p = state.pet;
    const friend = addFriend(f);
    if (!friend) return toast("That's your own code! Scan your friend's code instead.");
    if (!t || Math.abs(Date.now() - t) > PLAYDATE_MS) {
      return toast(`${f.n} is now your friend. That code is old, so ask them to show a fresh one for a playdate.`, 4000);
    }
    if (!p || p.stage === 'egg' || p.away) return toast(`${f.n} is now your friend! Playdates need a hatched pet at home.`, 3500);
    const reply = g && (!w || w === p.id);
    // live room: the first phone to scan opens one (if it can reach the server); the other joins it
    let room = '', game = a;
    if (liveUrl()) {
      toast('Connecting…', 3000);
      if (reply && l) room = (await liveHello(l)) ? l : '';
      else if (!reply) { const r = newRoomId(); room = (await liveHello(r)) ? r : ''; }
    }
    if (!room) liveOffset = 0;
    if (GAMES[game] && GAMES[game].live && !room && !reply) game = 'dance';      // tug-of-war needs the live room
    if (reply && wallNow() > g + PLAYDATE_LEN) return toast(`That playdate is over. Ask ${f.n} for a fresh code!`, 3500);
    const go = reply ? g : wallNow() + HANDSHAKE_MS;
    tick();
    bump({ fun: 25, energy: -5, hunger: -4 });
    friend.h = (friend.h || 0) + 1;
    earn(10);
    save();
    const extra = { g: go, w: f.i || '' };
    if (game) extra.a = game;
    if (room) extra.l = room;
    countdownTo(friend, go, reply ? null : codeFor(p, true, extra), game, room);
  }
  let countdownTimer = 0;
  async function countdownTo(friend, go, replyCode, game, room) {
    clearInterval(countdownTimer);
    const begin = () => {
      clearInterval(countdownTimer); closeSheet();
      toast(`❤️ Playdate with ${friend.n}! Friendship hearts: ${friend.h}`, 3000);
      startVisit(friend, { playdate: true, go, game, room });
    };
    if (wallNow() >= go) return begin();
    let qr = '';
    if (replyCode) {
      try { await loadScript('vendor/qrcode.min.js'); qr = replyCode; } catch { qr = ''; }
    }
    const made = qr ? qrFor(qr) : null;
    openSheet(`Playdate with ${friend.n}!`, `
      ${made ? `<p class="small center">Now hold your phone up so <strong>${esc(friend.n)}</strong>'s phone can scan this code too.</p>
      <div class="qr-wrap"><canvas id="qrc" width="${made.size}" height="${made.size}" aria-label="Reply code"></canvas></div>` :
      `<p class="small center">Starting together with <strong>${esc(friend.n)}</strong>'s phone…</p>`}
      ${GAMES[game] ? `<p class="center"><strong>${GAMES[game].e} ${GAMES[game].n}</strong></p>` : ''}
      ${room ? '<p class="small center">🟢 Live: your taps show up on both phones</p>' : ''}
      <p class="center countdown">Starting in <strong id="cd">${Math.ceil((go - wallNow()) / 1000)}</strong></p>
      <button class="btn" id="cdNow">Start now</button>`, (b) => {
      if (made) made.paint(b.querySelector('#qrc'));
      b.querySelector('#cdNow').onclick = begin;
    }, true);
    countdownTimer = setInterval(() => {
      const left = Math.ceil((go - wallNow()) / 1000), el = $('cd');
      if (left <= 0) return begin();
      if (el) el.textContent = left;
    }, 250);
  }
  $('scanCancel').onclick = () => { stopScanner(); if (!state.pets.length) openEggPicker(true); };

  // ---------- pet profile ----------
  const ageText = (p) => { const d = Math.floor((Date.now() - p.born) * state.speed / DAY); return d < 1 ? 'less than a day old' : `${d} day${d === 1 ? '' : 's'} old`; };
  const grownUp = (p) => p.stage === 'adult' || p.stage === 'scruffy';
  function openProfile() {
    const p = state.pet;
    if (!p) return openEggPicker(true);
    const sp = SP()[p.species], coat = sp.coats[coatOf(p)];
    const egg = p.stage === 'egg';
    const giftWait = p.lastGift ? Math.max(0, p.lastGift + GIFT_EVERY - (p.age || 0)) : 0;
    let away = '';
    if (p.guest) {
      const due = Date.now() >= p.guest.back;
      away = `<p class="small">🎒 ${esc(p.name)} is visiting from ${esc(p.guest.cl)} until ${new Date(p.guest.back).toLocaleDateString(undefined, { weekday: 'long' })}.${due ? ` It's time to go back to class!` : ' Take good care of them!'}</p>
        <button class="btn ${due ? 'primary' : ''}" id="goBack">🏫 Go back to class</button>`;
    } else if (p.away && p.away.th) {
      away = `<p class="small">${esc(p.name)} is ${esc(awayAt(p))} for the weekend. When they come back, scan the return code on the student's app.</p>
        <button class="btn primary" id="thScan">📷 Scan the return code</button><button class="btn" id="thShow">🎒 Show the take-home code again</button>
        <button class="btn" id="thNow">🏫 ${esc(p.name)} is back without a code</button>`;
    } else if (!egg) {
      away = p.away
        ? `<p class="small">${esc(p.name)} is having a lovely time at Grandma's House. Time stands still there, so nothing changes while they're away.</p>
           <button class="btn primary" id="pickUp">🚗 Pick up ${esc(p.name)} now</button>`
        : `<p class="small">Going on a trip? Grandma takes care of ${esc(p.name)} while you're away. Time stands still at her house, so ${esc(p.name)} won't get hungry, and won't grow either.</p>
           <div class="seg">${GRANDMA_DAYS.map((d) => `<button class="btn" data-grandma="${d}">${d} day${d > 1 ? 's' : ''}</button>`).join('')}</div>`;
    }
    openSheet(egg ? eggLabel(p) : p.name, `
      <div class="profile ${egg ? '' : 'tappable'}" id="pfCard" ${egg ? '' : 'role="button" tabindex="0" aria-label="Open the hatch certificate"'}><canvas width="32" height="32" id="pf"></canvas><div>
        <strong>${egg ? 'Egg' : esc(`${STAGE_LABEL[p.stage]} ${sp.name}`)}</strong>
        <div class="sub">${egg ? 'Hatching soon' : `${esc(coat.name)} coat · ${ageText(p)}`}</div>
        ${p.gift ? `<div class="sub">🎁 A gift from ${esc(p.gift.from)}</div>` : ''}
        ${egg ? '' : `<div class="sub">${persona(p).e} ${persona(p).n}: ${esc(persona(p).d)}</div>`}
      </div>${egg ? '' : '<span class="cert-hint">📜</span>'}</div>
      ${egg ? '' : `<div class="seg"><button class="btn" id="certBtn">📜 Certificate</button>${p.guest ? '' : '<button class="btn" id="rename">✏️ Rename</button>'}</div>`}
      ${p.guest ? `<p class="small">${esc(p.name)} brought their own room from class.</p>` : `
      <h3>Room</h3>
      ${helpers() ? `<p class="small">${esc(spInfo(p.species).defaultName ? p.name : plural(SP()[p.species].name))} ${spInfo(p.species).defaultName ? 'feels' : 'feel'} most at home in the ${esc(HABITATS[habitatFor(p.species)].n)} ❤️${dislikedTraits(p.species).length ? `, and ${spInfo(p.species).defaultName ? "doesn't" : "don't"} like ${dislikedTraits(p.species).map((t) => (TRAIT_WORDS[t] || t).toLowerCase()).join(' or ')} 👎` : ''}.</p>` : '<p class="small">Pick a room style. Some pets love certain rooms more than others… watch how they act! (Turn on helpers in Settings for hints.)</p>'}
      <div class="themes">${[habitatFor(p.species), ...Object.keys(HABITATS).filter((k) => k !== habitatFor(p.species))].map((k) => { const T = HABITATS[k], bad = roomBad(p.species, k).length; return `<button class="theme ${p.room === k ? 'on' : ''} ${darkColor(T.wall) ? 'dark' : ''} ${roomUnlocked(k) ? '' : 'locked'}" data-theme="${k}" style="background:${T.wall};border-color:${T.rug}"><span style="background:${T.floor}"></span>${roomUnlocked(k) ? '' : `<b class="price">🔒 🪙 ${ROOM_PRICE}</b>`}${!helpers() ? '' : k === habitatFor(p.species) ? '<b class="mark">❤️</b>' : bad ? '<b class="mark">👎</b>' : ''}${esc(T.n)}</button>`; }).join('')}</div>
      <h3>Furniture</h3>
      ${furnSlotsHtml(p)}${furnColorsHtml(p)}
      <button class="btn" id="toShop">🛍️ Furniture shop (🪙 ${state.coins || 0})</button>
      `}
      ${egg ? '' : `<h3>${p.guest || (p.away && p.away.th) ? '🎒 Weekend sleepover' : "Grandma's House"}</h3>${away}`}
      ${grownUp(p) && !p.away && !p.guest ? `<h3>Gift an egg</h3>
        <p class="small">Give a friend a ${esc(sp.name)} egg from ${esc(p.name)}.${coat.kind !== 'normal' ? ` If they raise it well, it may grow up with ${esc(p.name)}'s ${esc(coat.name)} coat!` : ''}</p>
        ${giftWait ? `<p class="small">${esc(p.name)} can give another egg in ${fmtLeft(giftWait / state.speed)}.</p>` : `<button class="btn primary" id="giftEgg">🥚 Make a gift egg</button>`}
        <h3>The Meadow</h3>
        <p class="small">A grown-up pet can retire to the Meadow, a sunny place to rest and play. It frees up ${esc(p.name)}'s room, and you can visit or bring ${esc(p.name)} home any time.</p>
        <button class="btn" id="retire">🌼 Retire ${esc(p.name)} to the Meadow</button>` : ''}`, (b) => {
      thumb(b.querySelector('#pf'), petFile(p), egg ? 'egg_idle' : `${p.stage}_idle`);
      const r = b.querySelector('#rename'); if (r) r.onclick = () => openName(false);
      const cb = b.querySelector('#certBtn'), card = b.querySelector('#pfCard');
      if (cb) cb.onclick = () => openCertificate(p);
      if (card && !egg) { card.onclick = () => openCertificate(p); card.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCertificate(p); } }; }
      bindFurnSlots(b, p, openProfile);
      const ts0 = b.querySelector('#toShop'); if (ts0) ts0.onclick = openShop;
      b.querySelectorAll('[data-theme]').forEach((el) => { el.onclick = () => {
        const k = el.dataset.theme;
        if (!roomUnlocked(k)) {
          if ((state.coins || 0) < ROOM_PRICE) return toast(`🔒 The ${HABITATS[k].n} room unlocks when you get a pet that loves it, or for 🪙 ${ROOM_PRICE}. You need ${ROOM_PRICE - (state.coins || 0)} more coins.`, 4500);
          if (!el.dataset.armed) { el.dataset.armed = '1'; return toast(`Tap again to unlock the ${HABITATS[k].n} room for 🪙 ${ROOM_PRICE}`, 3000); }
          state.coins -= ROOM_PRICE; state.roomsBought = [...(state.roomsBought || []), k]; sfx('coins'); bumpCoins(); toast(`🔓 ${HABITATS[k].n} unlocked!`, 3000);
        }
        p.room = k; roomKey = ''; save(); openProfile();
      }; });
      b.querySelectorAll('[data-grandma]').forEach((el) => { el.onclick = () => sendToGrandma(p, +el.dataset.grandma); });
      const pu = b.querySelector('#pickUp'); if (pu) pu.onclick = () => { comeHome(p); closeSheet(); };
      const gb = b.querySelector('#goBack'); if (gb) gb.onclick = () => openGoBack(p);
      const ts = b.querySelector('#thScan'); if (ts) ts.onclick = openScanner;
      const tw = b.querySelector('#thShow'); if (tw) tw.onclick = () => sendHomeSheet(p);
      const tn = b.querySelector('#thNow');
      if (tn) tn.onclick = () => {
        if (!tn.dataset.armed) { tn.dataset.armed = '1'; tn.textContent = `Tap again: ${p.name} comes back just as they left`; return; }
        p.away = null; p.last = Date.now(); save(); closeSheet(); syncUI(); toast(`🏫 Welcome back, ${p.name}!`, 3000);
      };
      const g = b.querySelector('#giftEgg'); if (g) g.onclick = () => openGiftEgg(p);
      const ret = b.querySelector('#retire');
      if (ret) ret.onclick = () => {
        if (!ret.dataset.armed) { ret.dataset.armed = '1'; ret.textContent = `Tap again: ${p.name} goes to the Meadow`; return; }
        retire(p);
      };
    });
  }
  $('openProfile').onclick = openProfile;

  const awayAt = (p) => (p.away && p.away.th ? `at ${p.away.th.kid ? `${p.away.th.kid}'s` : 'a student\'s'} house` : "at Grandma's");

  // ---------- take-home pets (classroom) ----------
  // The teacher sends a class pet home with a student for the weekend. The classroom device shows a QR code holding
  // the pet; the student's app scans it and gives the pet a guest room. When the weekend is over, the student's app
  // shows a return code; the teacher scans it and the pet comes back with whatever care it got at home. No server needed.
  function nextMonday() {
    const d = new Date(); d.setHours(8, 0, 0, 0);
    do d.setDate(d.getDate() + 1); while (d.getDay() !== 1);
    return d.getTime();
  }
  const statArr = (q) => ['hunger', 'energy', 'hygiene', 'fun'].map((k) => Math.round(q.stats[k]));
  const statObj = (a) => ({ hunger: +a[0] || 50, energy: +a[1] || 50, hygiene: +a[2] || 50, fun: +a[3] || 50 });
  function homeCode(q, th) {
    const F = feelOf(q);
    return `${shareBase()}#home=${enc({ v: 1, k: th.key, id: q.id, n: q.name, s: q.species, c: q.coat, a: q.adultCoat, g: q.stage, t: Math.round(q.age), ga: Math.round(q.growAge || 0),
      sl: Math.round(q.stageLen || 0), cs: [Math.round(q.care.sum / 1000), Math.round(q.care.time / 1000)], st: statArr(q), tr: q.tricks, ta: q.tastes, pe: q.personality,
      fe: [Math.round(F.friends), Math.round(F.cheer)], r: q.room, fu: q.furn, bo: q.born, h: q.hatched, b: th.back, kid: th.kid, cl: th.cl })}`;
  }
  function backCode(q) {
    const F = feelOf(q);
    return `${shareBase()}#back=${enc({ v: 1, k: q.guest.key, id: q.id, g: q.stage, a: q.adultCoat, t: Math.round(q.age), ga: Math.round(q.growAge || 0), sl: Math.round(q.stageLen || 0),
      cs: [Math.round(q.care.sum / 1000), Math.round(q.care.time / 1000)], st: statArr(q), tr: q.tricks, fe: [Math.round(F.friends), Math.round(F.cheer)] })}`;
  }
  const codeIn = (text, key) => { const m = String(text).match(new RegExp(`${key}=([\\w-]+)`)); if (!m) return null; try { const o = dec(m[1]); return o && o.v === 1 && o.k && o.id ? o : null; } catch { return null; } };
  async function showQrSheet(title, link, html, bind) {
    try { await loadScript('vendor/qrcode.min.js'); } catch { return toast('Could not load the code maker. Check your connection.'); }
    openSheet(title, `<div class="qr-wrap"><canvas id="qrc" width="64" height="64" aria-label="QR code"></canvas></div>${html}`, (b) => {
      const { size, paint } = qrFor(link); const c = b.querySelector('#qrc'); c.width = c.height = size; paint(c);
      if (bind) bind(b);
    });
  }
  function openTakeHome() {
    const C = cls(), pets = state.pets.filter((q) => q.stage !== 'egg' && !q.away && !q.guest);
    if (!pets.length) return toast('No pets can go home right now.');
    const names = (C.names || []).filter(Boolean);
    openSheet('🎒 Take-home pet', `<p class="small">A student takes a class pet home for the weekend and looks after it in their own Pufflings app. The pet comes back on Monday with a return code.</p>
      <h3>Which pet?</h3><div class="seg wrap">${pets.map((q) => `<button class="btn" data-thp="${q.id}">${esc(q.name)}</button>`).join('')}</div>
      <h3>Who is taking them home?</h3>
      ${names.length ? `<select class="field" id="thKid">${names.map((n) => `<option>${esc(n)}</option>`).join('')}</select>` : '<input class="field" id="thKid" maxlength="20" placeholder="First name">'}
      <button class="btn primary" id="thGo" disabled>Make the take-home code</button>`, (b) => {
      let pick1 = null;
      b.querySelectorAll('[data-thp]').forEach((el) => { el.onclick = () => { pick1 = el.dataset.thp; b.querySelectorAll('[data-thp]').forEach((x) => x.classList.toggle('on', x === el)); b.querySelector('#thGo').disabled = false; }; });
      b.querySelector('#thGo').onclick = () => {
        const q = state.pets.find((x) => x.id === pick1), kid = (b.querySelector('#thKid').value || '').trim().slice(0, 20);
        if (!q) return;
        tick();
        const th = { key: newId(), kid, back: nextMonday(), cl: C.title || 'class', at: Date.now() };
        q.away = { left: 0, th }; q.asleep = false; q.homework = 0; action = null;
        save(); syncUI();
        sendHomeSheet(q);
      };
    });
  }
  function sendHomeSheet(q) {
    const th = q.away.th;
    showQrSheet(`🎒 ${q.name} is going home`, homeCode(q, th), `<p class="center"><strong>${th.kid ? esc(th.kid) : 'The student'}</strong>: open Pufflings on your phone or tablet, tap 💌 Visit, then 📷 Scan code.</p>
      <p class="small center">${esc(q.name)} gets a guest room in your app until Monday. Take good care of them!</p>
      <button class="btn primary" id="thDone">Done</button><button class="btn" id="thCancel">Cancel: ${esc(q.name)} stays in class</button>`, (b) => {
      b.querySelector('#thDone').onclick = () => { closeSheet(); toast(`🎒 Have fun, ${q.name}! See you Monday.`, 3000); };
      b.querySelector('#thCancel').onclick = () => { q.away = null; q.last = Date.now(); save(); syncUI(); closeSheet(); };
    });
  }
  // the student's app: a class pet arrives for the weekend
  function receiveHome(o) {
    if (!SP()[o.s]) return toast("This app doesn't have that kind of pet yet. Update Pufflings and try again.", 4500);
    if (state.pets.some((q) => q.id === o.id && !q.guest)) return toast("That's your own pet's code!");
    const old = state.pets.findIndex((q) => q.id === o.id);
    const q = Object.assign(newEgg(o.s), {
      id: o.id, name: String(o.n || 'Class pet').slice(0, 20), coat: o.c, adultCoat: o.a || null, stage: o.g, age: +o.t || 0, growAge: +o.ga || 0, stageLen: +o.sl || stageLength(o.g),
      care: { sum: (+(o.cs && o.cs[0]) || 0) * 1000, time: (+(o.cs && o.cs[1]) || 0) * 1000 }, stats: statObj(o.st || []), tricks: Object.assign({ roll: 0, dead: 0 }, o.tr || {}),
      tastes: o.ta, personality: PERSONALITIES[o.pe] ? o.pe : 'curious', feel: { friends: +(o.fe && o.fe[0]) || 70, cheer: +(o.fe && o.fe[1]) || 70 },
      room: HABITATS[o.r] ? o.r : habitatFor(o.s), furn: o.fu || {}, born: +o.bo || Date.now(), hatched: +o.h || Date.now(), last: Date.now(),
      guest: { key: o.k, back: +o.b || nextMonday(), kid: o.kid || '', cl: o.cl || 'class' },
    });
    if (!SP()[q.species].coats[q.coat]) q.coat = normalCoats(q.species)[0];
    if (old >= 0) state.pets[old] = q; else state.pets.push(q);
    state.active = state.pets.indexOf(q); roomKey = ''; action = null;
    save(); closeSheet(); syncUI();
    play(`${q.stage}_happy`, 3000, { msg: `🎒 ${q.name} is here for the weekend!` });
    toast(`🎒 ${q.name} is staying in a guest room until ${new Date(q.guest.back).toLocaleDateString(undefined, { weekday: 'long' })}. Take good care of them!`, 5000);
  }
  function openGoBack(q) {
    tick();
    showQrSheet(`🏫 ${q.name} goes back to class`, backCode(q), `<p class="center">Show this code to your teacher. They scan it in the class app.</p>
      <p class="small center">After your teacher scans it, say goodbye here. ${esc(q.name)} will tell the class all about their weekend!</p>
      <button class="btn primary" id="gbBye">👋 Say goodbye to ${esc(q.name)}</button>`, (b) => {
      const bye = b.querySelector('#gbBye');
      bye.onclick = () => {
        if (!bye.dataset.armed) { bye.dataset.armed = '1'; bye.textContent = 'Tap again once your teacher has scanned it'; return; }
        const i = state.pets.indexOf(q);
        if (i >= 0) state.pets.splice(i, 1);
        state.active = Math.max(0, Math.min(state.active, state.pets.length - 1)); roomKey = ''; action = null;
        save(); closeSheet(); syncUI();
        toast(`👋 Bye, ${q.name}! Thanks for taking such good care of them.`, 3500);
        if (!state.pets.length) openEggPicker(true);
      };
    });
  }
  // the classroom device: the pet comes back with its weekend care
  function receiveBack(o) {
    const q = state.pets.find((x) => x.id === o.id && x.away && x.away.th);
    if (!q) return toast("That pet isn't away from this class right now.", 3500);
    if (q.away.th.key !== o.k) return toast("That return code is from a different trip. Ask for the newest code.", 4000);
    const kid = q.away.th.kid;
    Object.assign(q, { stage: o.g || q.stage, adultCoat: o.a || q.adultCoat, age: Math.max(q.age, +o.t || 0), growAge: +o.ga || q.growAge, stageLen: +o.sl || q.stageLen,
      care: { sum: (+(o.cs && o.cs[0]) || 0) * 1000, time: (+(o.cs && o.cs[1]) || 0) * 1000 }, stats: statObj(o.st || []), tricks: Object.assign(q.tricks || {}, o.tr || {}),
      feel: { friends: Math.max(60, +(o.fe && o.fe[0]) || 60), cheer: +(o.fe && o.fe[1]) || 60 }, away: null, last: Date.now(), asleep: false });
    befriend(q, 30);
    state.active = state.pets.indexOf(q); roomKey = ''; action = null;
    save(); closeSheet(); syncUI();
    play(`${q.stage}_happy`, 3000, { msg: `🏫 ${q.name} is back from ${kid ? `${kid}'s` : 'a'} house!` });
    toast(`🎒 Welcome back, ${q.name}!${kid ? ` Thank you for looking after them, ${kid}!` : ''}`, 4000);
  }

  // ---------- Grandma's House ----------
  function sendToGrandma(p, days) {
    tick();
    p.away = { left: days * DAY, days };
    p.asleep = false; action = null;
    save(); closeSheet(); syncUI();
    toast(`🧳 ${p.name} is off to Grandma's House for ${days} day${days > 1 ? 's' : ''}!`, 3000);
  }
  function comeHome(p) {
    if (!p.away) return;
    p.away = null;
    for (const k of ['hunger', 'energy', 'hygiene', 'fun']) p.stats[k] = Math.max(p.stats[k], 85);   // Grandma spoils them
    p.feel = { friends: 100, cheer: Math.max(85, feelOf(p).cheer) };
    p.last = Date.now();
    save(); syncUI();
    if (isActive(p) && p.stage !== 'egg') play(`${p.stage}_happy`, 2400, { msg: `${p.name} is home from Grandma's! 🍪` });
    toast(`🏡 ${p.name} is home from Grandma's House, happy and well fed!`, 3500);
  }

  // ---------- The Meadow ----------
  function retire(p) {
    tick();
    const i = state.pets.indexOf(p);
    if (i < 0) return;
    state.pets.splice(i, 1);
    state.meadow.push({ id: p.id, name: p.name, species: p.species, coat: p.coat, adultCoat: p.adultCoat, stage: p.stage, born: p.born, hatched: p.hatched, personality: p.personality, tastes: p.tastes, gift: p.gift, retired: Date.now() });
    state.active = Math.max(0, Math.min(state.active, state.pets.length - 1));
    action = null; roomKey = '';
    save(); syncUI();
    openMeadow();
    toast(`🌼 ${p.name} is resting in the Meadow.`, 3000);
  }
  function bringHome(i) {
    if (!canAddRoom()) return toast('Your house is full. Retire someone first, or wait for a free room.', 3500);
    const m = state.meadow.splice(i, 1)[0];
    const p = Object.assign(newEgg(m.species), {
      id: m.id, name: m.name, coat: m.coat, adultCoat: m.adultCoat, stage: m.stage, born: m.born, stageLen: 0, growAge: 0,
      stats: { hunger: 85, energy: 90, hygiene: 85, fun: 95 },
    });
    state.pets.push(p); state.active = state.pets.length - 1; roomKey = ''; action = null;
    save(); closeSheet(); syncUI();
    play(`${p.stage}_happy`, 2400, { msg: `${p.name} is back home!` });
  }
  let meadowLoop = 0;
  function openMeadow() {
    const list = state.meadow;
    const rows = list.map((m, i) => `<div class="row"><canvas width="32" height="32" data-m="${i}"></canvas>
      <div class="grow"><strong>${esc(m.name)}</strong><div class="sub">${esc(SP()[m.species].coats[coatOf(m)].name)} ${esc(SP()[m.species].name)}</div></div>
      <button class="btn" data-home="${i}">Bring home</button></div>`).join('');
    const W = 120, H = 60;
    openSheet('The Meadow', `
      <canvas id="meadow" width="${W}" height="${H}" class="house" aria-label="The Meadow"></canvas>
      ${list.length ? rows : '<p class="small center">No one is here yet. Grown-up pets can retire here from their profile (tap their name at the top).</p>'}`, (b) => {
      b.querySelectorAll('[data-m]').forEach((c) => { const m = list[+c.dataset.m]; thumb(c, petFile(m), `${m.stage}_idle`); });
      b.querySelectorAll('[data-home]').forEach((el) => { el.onclick = () => bringHome(+el.dataset.home); });
      const c = b.querySelector('#meadow'), x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      const flowers = Array.from({ length: 26 }, (_, k) => [(k * 37) % W, 40 + ((k * 13) % 18), ['#ffffff', '#ffd24a', '#ff9ec0', '#b9a3ff'][k % 4]]);
      const draw = (now) => {
        if (sheetWrap.hidden || !document.body.contains(c)) { meadowLoop = 0; return; }
        x.fillStyle = '#bfe6ff'; x.fillRect(0, 0, W, H);
        x.fillStyle = '#ffe680'; x.fillRect(96, 6, 10, 10); x.fillRect(95, 8, 12, 6); x.fillRect(98, 5, 6, 12);
        x.fillStyle = '#ffffff'; x.fillRect(14, 9, 16, 4); x.fillRect(18, 7, 8, 2); x.fillRect(52, 14, 12, 3); x.fillRect(55, 12, 6, 2);
        x.fillStyle = '#9fd67a'; x.fillRect(0, 30, W, 4);
        x.fillStyle = '#86c765'; x.fillRect(0, 34, W, H - 34);
        for (const [fx, fy, fc] of flowers) { x.fillStyle = fc; x.fillRect(fx, fy, 1, 1); }
        list.slice(0, 6).forEach((m, k) => {
          const span = W - FW, t = (now / 1000) * 0.08 + k * 0.37, ph = t % 2;
          const px = Math.round(ph < 1 ? ph * span : (2 - ph) * span), flip = ph >= 1;
          drawFrame(x, petFile(m), `${m.stage}_walk`, k * 200, now, px, H - FH - 2 - (k % 3) * 3, flip);
        });
        meadowLoop = requestAnimationFrame(draw);
      };
      if (!meadowLoop) meadowLoop = requestAnimationFrame(draw);
    });
  }

  // ---------- Gift eggs ----------
  function giftCode(p) {
    const o = { sp: p.species, from: p.name, g: newId() };
    const coat = coatOf(p);
    if (SP()[p.species].coats[coat].kind !== 'normal') o.c = coat;
    return `${shareBase()}#egg=${enc(o)}`;
  }
  async function openGiftEgg(p) {
    try { await loadScript('vendor/qrcode.min.js'); } catch { return toast('Could not load the code maker. Check your connection.'); }
    p.lastGift = p.age || 0;
    save();
    const url = giftCode(p), { size, paint } = qrFor(url);
    openSheet(`A gift egg from ${p.name}`, `
      <div class="qr-wrap"><canvas id="qrg" width="${size}" height="${size}" aria-label="Gift egg QR code"></canvas></div>
      <p class="small center">Your friend scans this in Pufflings (💌 Visit → 📷 Scan code), or you can send it as a link.</p>
      <button class="btn" id="sendEgg">💌 Send as a link</button>`, (b) => {
      paint(b.querySelector('#qrg'));
      b.querySelector('#sendEgg').onclick = async () => {
        const text = `${p.name} made you a ${SP()[p.species].name} egg in Pufflings! 🥚`;
        try { if (navigator.share) { await navigator.share({ title: 'A Pufflings egg for you', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(url); toast('Link copied!'); } catch { openSheet('Gift egg link', `<textarea class="field" readonly>${esc(url)}</textarea>`); }
      };
    });
  }
  function parseEgg(text) {
    const m = String(text).match(/egg=([\w-]+)/);
    if (!m) return null;
    try {
      const o = dec(m[1]);
      if (!o || !SP()[o.sp] || typeof o.g !== 'string') return null;
      return { sp: o.sp, from: String(o.from || 'a friend').slice(0, 16), g: o.g.slice(0, 12), c: o.c && SP()[o.sp].coats[o.c] ? o.c : null };
    } catch { return null; }
  }
  function receiveEgg(egg) {
    if (state.gifts.includes(egg.g)) return toast('You already opened this gift egg!', 3000);
    if (state.pets.length && !canAddRoom()) {
      return toast('🥚 What a lovely gift! Your house is full, so retire a grown-up pet to the 🌼 Meadow to make room, then open it again.', 5000);
    }
    const p = newEgg(egg.sp);
    p.gift = { from: egg.from, coat: egg.c };
    state.pets.push(p); state.active = state.pets.length - 1; state.gifts.push(egg.g);
    action = null; roomKey = '';
    save(); closeSheet(); syncUI();
    say(`🎁 A ${SP()[egg.sp].name} egg from ${egg.from}! It has its own room now.`, 4000);
  }

  // ---------- mystery eggs ----------
  function eggLabel(p) { return p.mystery ? 'Mystery egg' : p.gift ? `Gift ${SP()[p.species].name} egg` : `${SP()[p.species].name} egg`; }
  function pickMystery() {
    const keys = Object.keys(SP()).filter((k) => !SPECIAL_GROUPS.includes(SP()[k].group) && SP()[k].group !== 'mine');
    return keys[Math.floor(Math.random() * keys.length)];
  }

  // A save can hold pets this copy of the game doesn't have art for (a secret pet moved from the website into
  // the store app). They wait in state.stashed, untouched, and come back whenever their art is available.
  function stashMissing() {
    if (!Array.isArray(state.pets)) return;
    state.stashed = state.stashed || [];
    const back = state.stashed.filter((q) => SP()[q.species]);
    if (back.length) { state.pets.push(...back); state.stashed = state.stashed.filter((q) => !SP()[q.species]); }
    if (Array.isArray(state.stashedFriends) && Array.isArray(state.friends)) { state.friends.push(...state.stashedFriends.filter((f) => SP()[f.sp])); state.stashedFriends = state.stashedFriends.filter((f) => !SP()[f.sp]); }
    if (Array.isArray(state.stashedMeadow) && Array.isArray(state.meadow)) { state.meadow.push(...state.stashedMeadow.filter((m) => SP()[m.species])); state.stashedMeadow = state.stashedMeadow.filter((m) => !SP()[m.species]); }
    const away = state.pets.filter((q) => !SP()[q.species]);
    if (away.length) {
      state.stashed.push(...away);
      state.pets = state.pets.filter((q) => SP()[q.species]);
      state.active = Math.max(0, Math.min(state.active || 0, state.pets.length - 1));
      setTimeout(() => toast(`${away.map((q) => q.name || 'An egg').join(' and ')} ${away.length > 1 ? 'are' : 'is'} staying at the website version of Pufflings. They're safe!`, 5000), 1500);
    }
    if (Array.isArray(state.friends)) state.friends = state.friends.filter((f) => SP()[f.sp] || (state.stashedFriends = (state.stashedFriends || []).concat([f])) && false);
    if (Array.isArray(state.meadow)) state.meadow = state.meadow.filter((m) => SP()[m.species] || (state.stashedMeadow = (state.stashedMeadow || []).concat([m])) && false);
  }

  // ---------- editor preview ----------
  function bootPreview() {
    document.body.classList.add('preview');
    addEventListener('message', (e) => { if (e.origin === location.origin && e.data && e.data.type === 'puffling-preview') applyPreview(e.data); });
    const loop = (now) => { visitTick(now); maybeBored(now); render(now); updateStatus(now); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    parent.postMessage({ type: 'puffling-preview-ready' }, location.origin);
  }
  function applyPreview(d) {
    if (d.spec) atlas.species[d.species] = d.spec;
    FILE_SP = null;
    for (const [file, url] of Object.entries(d.sheets || {})) { const i = new Image(); i.src = url; sheets[file] = i; }
    Object.assign(FOODS, d.foods || {});
    for (const [k, r] of Object.entries(d.rooms || {})) HABITATS[k] = r;
    if (d.theme) HABITATS.__preview = Object.assign({ n: 'Preview' }, d.theme);
    if (!SP()[d.species]) return;
    const p = newEgg(d.species);
    Object.assign(p, { stage: d.stage || 'adult', name: d.name || SP()[d.species].name, coat: d.coat || p.coat, adultCoat: null, personality: 'playful', stageLen: 99 * DAY });
    p.room = d.theme ? '__preview' : (HABITATS[d.room] ? d.room : habitatFor(d.species));
    p.stats = { hunger: 90, energy: 90, hygiene: 95, fun: 70 };
    state = wire(freshState()); state.pets = [p]; state.active = 0; state.hintDismissed = true;
    roomKey = ''; action = null; visit = null; lastTouch = performance.now() - 20000; nextBored = 1500;
    if (d.act && ACTS[d.act]) { const a = ACTS[d.act]; play(`${p.stage}_${a.anim}`, a.ms, { msg: a.t(p.name), path: a.path, at: a.at, fx: a.fx, front: a.front, frame: a.frame }); }
    syncUI();
  }

  // ---------- boot ----------
  async function boot() {
    if (NATIVE && !store.get()) {   // web storage was cleared: bring the pets back from native storage
      try { const r = await prefs().get({ key: KEY }); if (r && r.value) { state = JSON.parse(r.value); store.set(r.value); } } catch {}
    }
    atlas = await (await fetch('pets/pets.json')).json();
    // foods and rooms invented in the pet editor
    for (const [k, f] of Object.entries(atlas.foods || {})) if (!FOODS[k]) FOODS[k] = f;
    for (const [k, r] of Object.entries(atlas.rooms || {})) if (!HABITATS[k]) HABITATS[k] = r;
    installChars();
    installMade();
    try { SEASONS = await (await fetch('seasons.json')).json(); } catch { SEASONS = null; }
    if (PREVIEW) return bootPreview();
    stashMissing();
    migrate();
    migrateFurn();
    if (state.speed !== 1 && !isOwner() && !isAdmin()) state.speed = 1;   // fast-forward is for owners testing, not for play
    loadRevoked();
    setTimeout(refetchChars, 2500);
    setTimeout(() => { renewFamilyCode().then(checkFamilySeat); }, 4000);
    state.pets.forEach((q) => sheet(petFile(q)));
    if (state.pet) sheet(petFile(state.pet));
    readFriendLink();
    tick(); save(); syncUI();
    if (state.appIcon) setTimeout(applyAppIcon, 1500);
    const due = state.pets.find((q) => q.guest && Date.now() >= q.guest.back);
    if (due) setTimeout(() => toast(`🏫 ${due.name} needs to go back to class! Tap ${due.name}'s name at the top, then 🏫 Go back to class.`, 6500), 2500);
    if (OLD_HOME && state.pets.length) setTimeout(() => offerMove(false), 1500);
    else if (!state.pet) openEggPicker(true);
    else if (state.pet.certPending && !hatching.has(state.pet.id)) setTimeout(() => { if (sheetWrap.hidden) showCertIfPending(state.pet); }, 1200);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
    let lastSave = performance.now(), lastBars = 0, lastSeason = performance.now();
    setTimeout(checkNewSeason, 1500);
    if (NP()) Promise.resolve(NP().info()).then((i) => { nativeInfo = i; }).catch(() => {});
    initStore();
    setTimeout(() => syncNative(true), 3000);
    const loop = (now) => {
      tick();
      visitTick(now);
      homeworkTick();
      maybeBored(now);
      render(now);
      updateStatus(now);
      classTimers(now);
      if (now - lastBars > 250) { updateBars(); lastBars = now; }
      if (now - lastSave > 5000) { save(); lastSave = now; syncNative(); }
      if (now - lastSeason > 60000) { checkNewSeason(); lastSeason = now; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  boot().catch((e) => { $('status').textContent = 'Could not load the pet. Check your connection and reload.'; console.error(e); });

  if (!NATIVE && !PREVIEW && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})();
