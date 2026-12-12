/* Puffling — tiny pixel pets. No build step, no server: the save lives on the device. */
(() => {
  'use strict';

  // ---------- tuning ----------
  const FW = 32, FH = 32, SW = 96, SH = 64;
  const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const EGG_MS = 45e3;            // game time until the egg hatches
  const STAGE_DAYS = [7, 10];      // baby and teen each last a random 7-10 game days
  const GROWING = ['baby', 'teen'];
  const RARE_SHARE = 0.75;         // a coat food must be fed on 3 of every 4 growing days
  const GOOD_CARE = 50;            // average wellness (0-100) needed to grow into an Adult instead of a Scruffy
  const MAX_ROOMS = 6;             // biggest the house gets
  const FREE_ROOMS = 6;            // rooms anyone gets for free; lower this once a room-extension purchase exists
  const GRANDMA_DAYS = [1, 3, 7];  // how long a pet can stay at Grandma's House (time stands still there)
  const GIFT_EVERY = 7 * 24 * 3600e3;   // an adult can give one egg per 7 game days
  const RATES = {                 // stat change per game hour
    awake:  { hunger: -9, energy: -6, hygiene: -5, fun: -7 },
    asleep: { hunger: -4, energy: 16, hygiene: -2, fun: 0 },
  };
  const MAX_OFFLINE = 48 * HOUR;  // never simulate more than this much real time in one go
  const NAMES = ['Mochi', 'Pip', 'Biscuit', 'Nugget', 'Sprout', 'Pudding', 'Tofu', 'Waffles', 'Bean', 'Dumpling', 'Clover', 'Pepper'];
  const TRICKS = { roll: 'Roll over', dead: 'Play dead' };
  const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', teen: 'Teen', adult: 'Adult', scruffy: 'Scruffy' };
  const KEY = 'puffling.save.v1';
  const PLAYDATE_MS = 15 * MIN;    // a playdate code only works this long after it is shown

  // Foods. Feeding the same rare food on most days while growing up (baby + teen) reveals a rare coat.
  // Each species also has one favorite food that unlocks its own signature coat.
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
  };
  const MENU = ['apple', 'blueberry', 'strawberry', 'lemon'];

  // Each pet has its own room; the house grows a room for every pet.
  const THEMES = [
    { n: 'Peach',    wall: '#fbe6d6', stripe: '#f6dccb', trim: '#e9c2a8', floor: '#d9b08a', line: '#cfa27c', rug: '#f4b2a8', edge: '#e98f8a' },
    { n: 'Mint',     wall: '#ddf3e8', stripe: '#d0ecdf', trim: '#b3dbc8', floor: '#cfae86', line: '#bf9e76', rug: '#a8dcc6', edge: '#84c6aa' },
    { n: 'Lavender', wall: '#ebe3fb', stripe: '#e1d7f7', trim: '#cbbcee', floor: '#bf9f88', line: '#ae8e78', rug: '#cdb8f2', edge: '#b19ae6' },
    { n: 'Sky',      wall: '#dcecfb', stripe: '#d0e4f8', trim: '#b6d0ee', floor: '#d6b48e', line: '#c7a47e', rug: '#a9cdf2', edge: '#88b6e6' },
    { n: 'Lemon',    wall: '#fbf3d2', stripe: '#f5eabd', trim: '#e9d698', floor: '#c9a17b', line: '#b9916b', rug: '#f5d679', edge: '#e8c058' },
    { n: 'Berry',    wall: '#fbe1ea', stripe: '#f6d3e0', trim: '#eab6c8', floor: '#bc917a', line: '#ab816a', rug: '#f0a7c0', edge: '#e387a9' },
  ];

  // ---------- storage (localStorage with in-memory fallback) ----------
  let memSave = null;
  const store = {
    get() { try { return localStorage.getItem(KEY); } catch { return memSave; } },
    set(v) { try { localStorage.setItem(KEY, v); } catch { memSave = v; } },
  };
  const enc = (obj) => btoa(unescape(encodeURIComponent(JSON.stringify(obj)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const dec = (s) => JSON.parse(decodeURIComponent(escape(atob(s.trim().replace(/-/g, '+').replace(/_/g, '/')))));

  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const clamp = (v) => Math.max(0, Math.min(100, v));

  let atlas = null;   // pets/pets.json
  const SP = () => atlas.species;
  const normalCoats = (sp) => Object.keys(SP()[sp].coats).filter((k) => SP()[sp].coats[k].kind === 'normal');

  const stageLength = () => (STAGE_DAYS[0] + Math.random() * (STAGE_DAYS[1] - STAGE_DAYS[0])) * DAY;
  const newId = () => Math.random().toString(36).slice(2, 10);
  function freeTheme() {
    const used = new Set(state.pets.map((p) => p.room));
    const i = THEMES.findIndex((_, k) => !used.has(k));
    return i >= 0 ? i : state.pets.length % THEMES.length;
  }
  function newEgg(species) {
    return {
      id: newId(), name: '', species, coat: pick(normalCoats(species)), adultCoat: null, stage: 'egg', age: 0,
      stageLen: 0, growAge: 0, room: freeTheme(),
      stats: { hunger: 80, energy: 80, hygiene: 85, fun: 75 },
      asleep: false, care: { sum: 0, time: 0 }, tricks: { roll: 0, dead: 0 }, foods: {},
      last: Date.now(), born: Date.now(),
    };
  }
  function freshState() {
    return { v: 3, speed: 1, hintDismissed: false, pets: [], active: 0, book: {}, meadow: [], gifts: [],
      friends: [{ n: 'Bean', sp: 'puffling', c: 'mint', s: 'adult' }] };
  }
  // `state.pet` is always the pet whose room you're in. It is not saved; `pets` + `active` are.
  function wire(s) {
    Object.defineProperty(s, 'pet', { configurable: true, enumerable: false, get() { return this.pets[this.active] || null; } });
    return s;
  }

  let state;
  try { state = JSON.parse(store.get()) || freshState(); } catch { state = freshState(); }
  const save = () => store.set(JSON.stringify(state));

  // Bring older saves up to date: v1 only had Pufflings, v2 had one pet and a 3-day baby stage.
  function migrate() {
    const raw = Object.prototype.hasOwnProperty.call(state, 'pet') ? state.pet : null;
    delete state.pet;
    if (!Array.isArray(state.pets)) state.pets = raw ? [raw] : [];
    state.active = Math.min(state.active || 0, Math.max(0, state.pets.length - 1));
    wire(state);
    state.book = state.book || {};
    state.meadow = state.meadow || [];
    state.gifts = state.gifts || [];
    state.pets.forEach((p, i) => {
      if (!p.species) {
        p.species = 'puffling'; p.coat = p.variant || 'coral'; p.adultCoat = null; p.foods = {};
        delete p.variant;
      }
      if (!p.id) p.id = newId();
      if (p.room == null) p.room = i % THEMES.length;
      if (p.growAge == null) p.growAge = p.stage === 'baby' ? p.age : 0;
      if (GROWING.includes(p.stage) && !p.stageLen) p.stageLen = Math.max(stageLength(), p.age + DAY);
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
    if (p.away) {
      p.away.left -= dt;
      if (p.away.left <= 0) comeHome(p);
      return;
    }
    if (p.stage === 'egg') {
      p.age += dt;
      if (p.age >= EGG_MS && !hatching.has(p.id)) startHatch(p);
      return;
    }
    // walk through long gaps in chunks so sleep/wake transitions happen at the right time
    const chunk = Math.max(dt / 400, 5 * MIN);
    let left = dt;
    while (left > 0) {
      const step = Math.min(chunk, left); left -= step;
      const r = p.asleep ? RATES.asleep : RATES.awake;
      for (const k in r) p.stats[k] = clamp(p.stats[k] + r[k] * step / HOUR);
      if (p.asleep && p.stats.energy >= 100) { p.asleep = false; if (isActive(p)) note(`${p.name} woke up refreshed!`); }
      if (!p.asleep && p.stats.energy <= 0) { p.asleep = true; if (isActive(p)) note(`${p.name} was so tired they fell asleep.`); }
      p.age += step;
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
      const real = Math.min(Math.max(0, now - p.last), MAX_OFFLINE);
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
    if (s.hunger < 30) return 'hungry';
    if (s.fun < 20 || s.energy < 15 || s.hunger < 12) return 'sad';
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

  let action = null;      // { anim, start, until, msg, path, friend, onEnd }
  const hatching = new Set();   // ids of eggs mid-hatch
  let wiggleUntil = 0;

  function play(anim, ms, extra = {}) {
    action = { anim, start: performance.now(), until: performance.now() + ms, ...extra };
  }

  function animFrame(name, t0, now) {
    const a = atlas.animations[name];
    if (!a) return null;
    let f = Math.floor(((now - t0) / 1000) * a.fps);
    f = a.loop ? f % a.frames : Math.min(f, a.frames - 1);
    return { row: a.row, f };
  }

  function drawFrame(c2d, file, name, t0, now, x, y, flip) {
    const fr = animFrame(name, t0, now), img = sheet(file);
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
  const themeOf = (p) => THEMES[(p && p.room) || 0] || THEMES[0];
  function skyFor(h) {
    if (h >= 7 && h < 17) return { sky: '#9fd6ff', stars: false };
    if ((h >= 17 && h < 20) || (h >= 5 && h < 7)) return { sky: '#ffb38a', stars: false };
    return { sky: '#2b2e5a', stars: true };
  }
  function drawRoom() {
    const h = new Date().getHours(), T = themeOf(state.pet), key = String(skyFor(h).sky) + T.n;
    if (key === roomKey) return;
    roomKey = key;
    const r = room.getContext('2d'), { sky, stars } = skyFor(h);
    const rect = (c, x, y, w, hh) => { r.fillStyle = c; r.fillRect(x, y, w, hh); };
    rect(T.wall, 0, 0, SW, 44);                   // wall
    for (let x = 2; x < SW; x += 6) rect(T.stripe, x, 0, 2, 40); // wallpaper stripes
    rect(T.trim, 0, 40, SW, 4);                   // trim
    rect(T.floor, 0, 44, SW, 20);                 // floor
    rect(T.line, 0, 50, SW, 1); rect(T.line, 0, 57, SW, 1);
    for (const [x, y] of [[14, 44], [40, 51], [70, 44], [22, 58], [60, 58], [86, 51]]) rect(T.line, x, y, 1, 6);
    // window
    rect('#8a6152', 7, 7, 24, 18); rect(sky, 9, 9, 20, 14);
    if (stars) for (const [x, y] of [[12, 11], [20, 13], [25, 10], [15, 17], [24, 19]]) rect('#fff6c2', x, y, 1, 1);
    else rect('#ffffff', 12, 12, 6, 2), rect('#ffffff', 13, 11, 3, 1);
    rect('#8a6152', 18, 9, 2, 14); rect('#8a6152', 9, 15, 20, 1);
    rect('#f2a7a0', 5, 25, 28, 2);                // sill
    // framed heart
    rect('#8a6152', 68, 10, 14, 12); rect('#fff7ee', 69, 11, 12, 10);
    for (const [x, y, w] of [[72, 13, 2], [76, 13, 2], [71, 14, 8], [72, 16, 6], [73, 17, 4], [74, 18, 2], [71, 15, 8]]) rect('#ff8f8f', x, y, w, 1);
    // rug
    for (let y = 54; y < 63; y++) for (let x = 18; x < 78; x++) {
      const d = ((x + .5 - 48) / 30) ** 2 + ((y + .5 - 58.5) / 4.5) ** 2;
      if (d <= 1) rect(d > .7 ? T.edge : T.rug, x, y, 1, 1);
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
    if (action && action.friend) {
      const f = action.friend;
      drawSprite(file, `${prefix}_visit`, action.start, now, 14, y, false);
      drawSprite(coatFile(f.sp, f.c), `${f.s}_visit`, action.start - 500, now, 50, y, true);
      if (action.playdate) {
        const k = (now - action.start) / 1000;
        for (let i = 0; i < 3; i++) {
          const t = (k * 0.7 + i / 3) % 1;
          drawHeart(Math.round(45 + Math.sin((t + i) * 6) * 4), Math.round(42 - t * 34));
        }
      }
    } else if (action) {
      let x = 32, flip = false;
      if (action.path) ({ x, flip } = action.path((now - action.start) / (action.until - action.start)));
      drawSprite(file, action.anim, action.start, now, x, y, flip);
    } else if (p.away) {
      drawPostcard(ctx, 42, 50);
    } else if (p.stage === 'egg') {
      drawSprite(file, 'egg_idle', now < wiggleUntil ? -now * 1.5 : 0, now, 32, y, false); // wiggles faster after a tap
    } else {
      drawSprite(file, `${prefix}_${mood()}`, 0, now, 32, y, false);
    }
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
    p.stage = 'baby'; p.age = 0; p.growAge = 0; p.stageLen = stageLength(); p.last = Date.now();
    p.name = p.name || pick(NAMES);
    hatching.delete(p.id);
    note2book(p.species, p.coat);
    save(); syncUI();
  }
  function startHatch(p) {
    hatching.add(p.id);
    if (!isActive(p) || document.hidden) {           // hatched while you were in another room
      hatchNow(p);
      toast(`🐣 A ${SP()[p.species].name} hatched! Meet ${p.name} in the 🏠 house.`, 4000);
      return;
    }
    play('egg_hatch', 1900, {
      msg: 'Something is happening…',
      onEnd: () => {
        hatchNow(p);
        play('baby_happy', 1500, { msg: 'It hatched!' });
        openName(true);
      },
    });
  }

  // baby -> teen -> adult (or scruffy)
  function advance(p) {
    if (p.stage === 'baby') {
      p.stage = 'teen'; p.age = 0; p.stageLen = stageLength();
      const msg = `${p.name} is growing up! Say hi to teen ${p.name}.`;
      if (isActive(p)) play('teen_happy', 2400, { msg });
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
    save();
    if (isActive(p)) play(`${p.stage}_happy`, 2800, { msg });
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
    if (kind === 'sleep') {
      p.asleep = !p.asleep;
      action = null;
      say(p.asleep ? `Goodnight, ${n}.` : `Good morning, ${n}!`);
      save(); syncUI(); return;
    }
    if (p.asleep) { say(`Shh… ${n} is sleeping. Wake them first.`); return; }
    if (kind === 'tricks') return openTricks();
    if (kind === 'visit') return openVisit();
    if (kind === 'feed') return openFood();
    const tired = () => say(`${n} is too tired. Try a nap.`);
    switch (kind) {
      case 'bath':
        bump({ hygiene: 100, fun: 4 });
        play(`${st}_bath`, ACT_MS.bath, { msg: 'Squeaky clean!' }); break;
      case 'play':
        if (s.energy < 10) return tired();
        if (playmates().length && !playFetch) return openPlay();
        playFetch = false;
        bump({ fun: 25, energy: -8, hunger: -3, hygiene: -4 });
        play(`${st}_playful`, ACT_MS.play, { msg: 'Fetch! Again! Again!' }); break;
      case 'walk':
        if (s.energy < 15) return tired();
        bump({ fun: 15, energy: -12, hunger: -6, hygiene: -10 });
        play(`${st}_walk`, ACT_MS.walk, {
          msg: 'Out for a walk…',
          path: (t) => ({ x: Math.round(32 + 26 * Math.sin(t * Math.PI * 2)), flip: Math.cos(t * Math.PI * 2) < 0 }),
        }); break;
      case 'pet':
        bump({ fun: 3 });
        play(`${st}_happy`, ACT_MS.pet, { msg: `${n} loves that!` }); break;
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
    openSheet('Play', `<button class="btn" id="fetch">🎾 Play fetch</button><h3>Play with a housemate</h3>${rows}`, (b) => {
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
    const friend = { n: q.name, sp: q.species, c: coatOf(q), s: q.stage };
    play('visit', 5000, { friend, playdate: true, msg: `${p.name} and ${q.name} are playing together!` });
    save(); syncUI();
  }

  function doFeed(food) {
    const p = state.pet, F = FOODS[food], n = p.name;
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    if (p.stats.hunger >= 95) return say(`${n} is too full!`);
    bump({ hunger: F.hunger, fun: F.fun, hygiene: -3 });
    if (GROWING.includes(p.stage)) {
      const log = p.foods[food] || (p.foods[food] = { n: 0, d: [] });
      log.n++;
      const d = growDay(p);
      if (!log.d.includes(d)) log.d.push(d);
    }
    const fav = food === SP()[p.species].special;
    play(`${p.stage}_eat`, ACT_MS.feed, { msg: F.msg || (fav ? `${F.e} ${n}'s favorite!` : `Nom nom ${F.e}`) });
    save(); syncUI();
  }

  function doTrick(key) {
    const p = state.pet, n = p.name, name = TRICKS[key];
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    if (p.stats.energy < 5) return say(`${n} is too tired to practice.`);
    bump({ energy: -4 });
    const learned = p.tricks[key] >= 3;
    if (learned) {
      bump({ fun: 10 });
      play(`${p.stage}_trick_${key}`, ACT_MS.trick, { msg: `${name}! Ta-da!` });
    } else if (Math.random() < 0.6) {
      p.tricks[key]++;
      bump({ fun: 6 });
      const now = p.tricks[key] >= 3;
      play(`${p.stage}_trick_${key}`, ACT_MS.trick, { msg: now ? `${n} learned ${name}!` : `Getting it! (${p.tricks[key]}/3)` });
      if (now) toast(`🎉 ${n} learned ${name}!`, 3000);
    } else {
      play(`${p.stage}_sad`, 1600, { msg: 'Hmm… not quite. Try again!' });
    }
    save(); syncUI();
  }

  function doVisit(f) {
    const p = state.pet;
    closeSheet();
    if (p.asleep) return say(`Shh… ${p.name} is sleeping.`);
    if (p.stats.energy < 8) return say(`${p.name} is too tired to visit.`);
    bump({ fun: 20, energy: -6, hunger: -3 });
    play('visit', ACT_MS.visit, { friend: f, msg: `${p.name} is visiting ${f.n}!` });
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
  function openEggPicker(first) {
    const cats = atlas.categories || { all: 'Pets' };
    const groups = Object.entries(cats).map(([g, label]) => {
      const keys = Object.keys(SP()).filter((k) => (SP()[k].group || 'all') === g);
      if (!keys.length) return '';
      const cells = keys.map((k) => `<button class="egg-pick" data-sp="${k}"><canvas width="32" height="32" data-egg="${k}"></canvas><span>${esc(SP()[k].name)}</span></button>`).join('');
      return `<h3>${esc(label)}</h3><div class="egg-grid">${cells}</div>`;
    }).join('');
    const adding = state.pets.length > 0;
    openSheet(first ? 'Choose your egg' : adding ? 'A new room, a new egg' : 'Choose a new egg', `
      <p class="small">${adding ? 'Your new pet gets its own room in the house. ' : ''}Each egg hatches into a different pet. Its color is a surprise!</p>
      <button class="btn" data-sp="mystery">🎲 Mystery egg: let it be a surprise!</button>${groups}`, (b) => {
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

  const canAddRoom = () => state.pets.length < Math.min(MAX_ROOMS, FREE_ROOMS);
  function needsCare(p) {
    if (p.stage === 'egg' || p.away) return false;
    return ['hungry', 'dirty', 'sad'].includes(mood(p));
  }
  function switchTo(i) {
    if (i === state.active || !state.pets[i]) return;
    tick(); state.active = i; action = null; wiggleUntil = 0; roomKey = '';
    save(); syncUI(); closeSheet();
    const p = state.pet;
    say(p.stage === 'egg' ? `${eggLabel(p)}'s room` : `${p.name}'s room`, 1800);
  }

  // A dollhouse: two rooms per floor, a new floor whenever it fills up.
  const RW = 48, RH = 36, WALL = 2, ROOF = 24;
  let houseLoop = 0;
  function openHouse() {
    const n = state.pets.length, slots = n + (canAddRoom() ? 1 : 0), floors = Math.max(1, Math.ceil(slots / 2));
    const W = WALL * 3 + RW * 2 + 12, H = ROOF + floors * (RH + WALL) + WALL + 6;
    openSheet('Your house', `
      <p class="small">Every pet has its own room. Tap a room to go there.</p>
      <canvas id="house" width="${W}" height="${H}" class="house" aria-label="Your house"></canvas>
      ${canAddRoom() ? `<button class="btn primary" id="addRoom">➕ Add a room (${n} of ${MAX_ROOMS})</button>` : `<p class="small center">Your house is full: ${MAX_ROOMS} rooms! A grown-up pet can retire to the Meadow to make room.</p>`}
      <button class="btn" id="toMeadow">🌼 The Meadow${state.meadow.length ? ` (${state.meadow.length})` : ''}</button>`, (b) => {
      b.querySelector('#toMeadow').onclick = openMeadow;
      const c = b.querySelector('#house'), x = c.getContext('2d');
      x.imageSmoothingEnabled = false;
      const cell = (i) => {
        const floor = Math.floor(i / 2), col = i % 2;
        return { x: 6 + WALL + col * (RW + WALL), y: H - 6 - (floor + 1) * (RH + WALL) };
      };
      const draw = (now) => {
        if (sheetWrap.hidden || !document.body.contains(c)) { houseLoop = 0; return; }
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
            else drawFrame(x, petFile(p), anim, i * 300, now, cx + 8, cy + RH - FH - 1, false);
            if (p.asleep) { x.fillStyle = 'rgba(25,20,70,.4)'; x.fillRect(cx, cy, RW, RH); }
            if (needsCare(p)) { x.fillStyle = '#ff5a5a'; x.fillRect(cx + RW - 6, cy + 2, 4, 4); }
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
            if (i < n) switchTo(i); else openEggPicker(false);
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
      };
      b.querySelector('#nameOk').onclick = go;
      b.querySelector('#nameIn').onkeydown = (e) => { if (e.key === 'Enter') go(); };
    });
  }

  function openFood() {
    const p = state.pet, special = SP()[p.species].special;
    const list = [...MENU, special];
    const growing = GROWING.includes(p.stage), day = growing ? growDay(p) : 0;
    const rows = list.map((k) => {
      const F = FOODS[k], log = (p.foods || {})[k], today = growing && log && log.d.includes(day);
      return `<button class="food" data-food="${k}"><span class="fe">${F.e}</span><span class="grow"><strong>${F.n}</strong>${k === special ? ` <span class="tag">favorite</span>` : ''}
        ${growing && k !== 'apple' ? `<span class="sub">${log ? `Fed on ${log.d.length} of ${day + 1} days` : 'Not tried yet'}${today ? ' · ✓ today' : ''}</span>` : ''}</span></button>`;
    }).join('');
    openSheet('Feed', `${growing ? `<p class="small">Growing-up day ${day + 1}. Some foods change the color your pet grows into… if you feed them almost every day until they're grown.</p>` : ''}${rows}`, (b) => {
      b.querySelectorAll('[data-food]').forEach((el) => { el.onclick = () => doFeed(el.dataset.food); });
    });
  }

  function openTricks() {
    const p = state.pet;
    const rows = Object.entries(TRICKS).map(([k, name]) => {
      const lvl = Math.min(p.tricks[k], 3), learned = lvl >= 3;
      return `<div class="row"><div class="grow"><div><strong>${name}</strong></div>
        <div class="sub dots">${'●'.repeat(lvl)}${'○'.repeat(3 - lvl)} ${learned ? 'Learned' : 'Practicing'}</div></div>
        <button class="btn ${learned ? '' : 'primary'}" data-trick="${k}">${learned ? 'Perform' : 'Practice'}</button></div>`;
    }).join('');
    openSheet('Tricks', `<p class="small">Practice a trick 3 times to learn it. Practicing uses a little energy.</p>${rows}`, (b) => {
      b.querySelectorAll('[data-trick]').forEach((el) => { el.onclick = () => doTrick(el.dataset.trick); });
    });
  }

  function openBook() {
    const html = Object.entries(SP()).map(([k, sp]) => {
      const cells = Object.entries(sp.coats).map(([ck, c]) => {
        const got = state.book[`${k}:${ck}`];
        const clue = c.food ? FOODS[c.food].e : '';
        return `<div class="coat ${c.kind}"><canvas width="32" height="32" data-file="${c.file}" data-got="${got ? 1 : 0}"></canvas>
          <span>${got ? esc(c.name) : '???'}</span>${!got && clue ? `<span class="clue">${clue}</span>` : ''}</div>`;
      }).join('');
      return `<h3>${esc(sp.name)}</h3><div class="coats">${cells}</div>`;
    }).join('');
    const total = Object.values(SP()).reduce((a, sp) => a + Object.keys(sp.coats).length, 0);
    openSheet('Pet book', `<p class="small">${Object.keys(state.book).length} of ${total} coats discovered. The emoji under a mystery coat is a clue: feed that food almost every day while your pet is growing up.</p>${html}`, (b) => {
      b.querySelectorAll('[data-file]').forEach((c) => thumb(c, c.dataset.file, 'adult_idle', c.dataset.got !== '1'));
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
          if (navigator.share) { await navigator.share({ title: 'Puffling', text, url }); return; }
        } catch (e) { if (e && e.name === 'AbortError') return; }
        try { await navigator.clipboard.writeText(url); toast('Link copied!'); }
        catch { openSheet('Your friend link', `<textarea class="field" readonly>${esc(url)}</textarea>`); }
      };
    });
  }

  function openSettings() {
    const p = state.pet;
    const speeds = [1, 60, 600, 3600];
    openSheet('Settings', `
      <h3>Backup</h3>
      <p class="small">Your pets live only on this device. Copy a backup code now and then, so you can restore it if you switch phones or clear your browser.</p>
      <button class="btn" id="copyBackup">📋 Copy backup code</button>
      <textarea class="field" id="restoreIn" placeholder="Paste a backup code to restore" style="margin-top:10px"></textarea>
      <button class="btn" id="restore">Restore from code</button>
      <h3>Test speed</h3>
      <p class="small">Speeds up time so you can watch hunger, sleep and growing up happen fast. Use 1× for real play.</p>
      <div class="seg">${speeds.map((s) => `<button class="btn ${state.speed === s ? 'on' : ''}" data-speed="${s}">${s}×</button>`).join('')}</div>
      <h3>Start over</h3>
      <button class="btn danger" id="reset">Empty the house and start over</button>`, (b) => {
      b.querySelector('#copyBackup').onclick = async () => {
        tick(); save();
        const code = enc(state);
        try { await navigator.clipboard.writeText(code); toast('Backup code copied!'); }
        catch { b.querySelector('#restoreIn').value = code; toast('Copy the code from the box'); }
      };
      b.querySelector('#restore').onclick = () => {
        try {
          const s = dec(b.querySelector('#restoreIn').value);
          if (!s || !((s.pet && s.pet.stats) || Array.isArray(s.pets))) throw new Error('bad');
          (s.pets || [s.pet]).forEach((q) => { q.last = Date.now(); });
          state = s; migrate(); save(); closeSheet(); syncUI(); toast(`Welcome back, ${(state.pet && state.pet.name) || 'egg'}!`);
        } catch { toast("That code didn't work."); }
      };
      b.querySelectorAll('[data-speed]').forEach((el) => {
        el.onclick = () => { tick(); state.speed = +el.dataset.speed; save(); openSettings(); };
      });
      const reset = b.querySelector('#reset');
      reset.onclick = () => {
        if (reset.dataset.armed) {
          state.pets = []; state.meadow = []; state.active = 0; state.hintDismissed = true; hatching.clear(); action = null;
          save(); syncUI(); openEggPicker(true);
        } else { reset.dataset.armed = '1'; reset.textContent = 'Tap again to say goodbye'; }
      };
    });
  }
  $('openSettings').onclick = openSettings;
  $('openHouse').onclick = () => { if (state.pets.length) openHouse(); else openEggPicker(true); };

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
    $('petName').textContent = !p ? 'Puffling' : egg ? eggLabel(p) : p.name;
    let stage = !p ? 'Pick an egg to begin' : egg ? 'Egg' : `${STAGE_LABEL[p.stage]} ${spName}`;
    if (p && p.stage === 'adult' && p.adultCoat) stage = `${SP()[p.species].coats[p.adultCoat].name} ${spName}`;
    if (p && p.asleep) stage += ' · sleeping';
    if (p && p.away) stage += " · at Grandma's";
    $('petStage').textContent = stage;
    $('eggPanel').hidden = !p || !egg;
    $('petPanel').hidden = egg;
    renderChips();
    if (!p) return;
    $('sleepBtn').innerHTML = p.asleep ? '<span>☀️</span>Wake' : '<span>🌙</span>Sleep';
    document.querySelectorAll('.actions button').forEach((b) => b.classList.toggle('dim', (p.asleep && !['sleep', 'book'].includes(b.dataset.act)) || (p.away && b.dataset.act !== 'book')));
    const hint = $('installHint');
    let framed = false; try { framed = window.self !== window.top; } catch { framed = true; }
    hint.hidden = isStandalone() || state.hintDismissed || framed;
    $('hintLead').textContent = egg ? 'add Puffling to your Home Screen before it hatches.' : 'add Puffling to your Home Screen so your save is kept.';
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
    if (streak) t += ` · ${p.name}'s coat has a ${FOODS[streak].hint} shimmer…`;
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
      return;
    }
    for (const k of ['hunger', 'energy', 'hygiene', 'fun']) {
      const v = p.stats[k], el = $(`bar-${k}`);
      el.style.width = `${Math.max(3, v)}%`;
      el.style.background = v < 25 ? 'var(--bad)' : v < 50 ? 'var(--warn)' : 'var(--good)';
    }
    $('growth').textContent = growthLine(p);
    renderChips();
  }

  function updateStatus(now) {
    const p = state.pet;
    let t;
    if (action && action.msg) t = action.msg;
    else if (now < msgUntil) t = msgText;
    else if (!p) t = 'Pick an egg to begin!';
    else if (p.away) t = `${p.name} is at Grandma's House. Back in ${fmtLeft(Math.max(0, p.away.left) / state.speed)}.`;
    else if (p.stage === 'egg') t = '…';
    else t = MOOD_TEXT[mood()](p.name);
    const el = $('status');
    if (el.textContent !== t) el.textContent = t;
  }

  // ---------- input ----------
  document.querySelectorAll('.actions button').forEach((b) => { b.onclick = () => doAction(b.dataset.act); });
  canvas.addEventListener('click', () => {
    const p = state.pet;
    if (!p) { openEggPicker(true); return; }
    if (p.stage === 'egg') { wiggleUntil = performance.now() + 900; say('It wiggled!', 1200); return; }
    doAction('pet');
  });
  $('dismissHint').onclick = () => { state.hintDismissed = true; save(); syncUI(); };
  $('installBtn').onclick = async () => {
    if (!deferredInstall) return;
    deferredInstall.prompt();
    try { await deferredInstall.userChoice; } catch {}
    deferredInstall = null; syncUI();
  };
  addEventListener('hashchange', () => { readFriendLink(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { tick(); save(); } else { tick(); syncUI(); } });

  // Friend codes travel in links and QR codes as #friend=<code>. Returns { f, t } or null.
  function parseFriend(text) {
    const m = String(text).match(/friend=([\w-]+)/);
    if (!m) return null;
    try {
      let f = dec(m[1]);
      if (f && !f.sp && f.v) f = { n: f.n, sp: 'puffling', c: f.v, s: f.s };   // links from v1
      if (!(f && f.n && SP()[f.sp] && SP()[f.sp].coats[f.c] && ['baby', 'teen', 'adult', 'scruffy'].includes(f.s))) return null;
      const out = { n: String(f.n).slice(0, 16), sp: f.sp, c: f.c, s: f.s };
      if (typeof f.i === 'string') out.i = f.i.slice(0, 12);
      if (out.s === 'teen' && !SP()[out.sp].coats[out.c]) return null;
      return { f: out, t: typeof f.t === 'number' ? f.t : 0 };
    } catch { return null; }
  }
  function addFriend(f) {
    if (f.i && state.pets.some((q) => q.id === f.i)) return null;   // one of my own pets
    const i = state.friends.findIndex((x) => (f.i && x.i === f.i) || (x.n === f.n && x.sp === f.sp));
    if (i >= 0) { state.friends[i] = { ...state.friends[i], ...f }; save(); return state.friends[i]; }
    state.friends.push(f); save();
    return f;
  }
  function readFriendLink() {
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

  function codeFor(p, withTime) {
    const s = p.stage === 'egg' ? 'baby' : p.stage;
    const o = { n: p.name, sp: p.species, c: s === 'adult' && p.adultCoat ? p.adultCoat : p.coat, s, i: p.id };
    if (withTime) o.t = Date.now();
    return `${location.href.split('#')[0]}#friend=${enc(o)}`;
  }

  function qrFor(text) {
    const qr = window.qrcode(0, 'M'); qr.addData(text); qr.make();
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
    const { size, paint } = qrFor(codeFor(state.pet, true));
    openSheet(`${state.pet.name}'s playdate code`, `
      <div class="qr-wrap"><canvas id="qrc" width="${size}" height="${size}" aria-label="Playdate QR code"></canvas></div>
      <p class="small center">On your friend's phone: open Puffling, tap 💌 Visit, then 📷 Scan code. This code works for 15 minutes.</p>
      <button class="btn primary" id="scanBack">📷 Now scan their code</button>`, (b) => {
      paint(b.querySelector('#qrc'));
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
      msg.textContent = 'The camera is blocked. Allow camera access for Puffling in your phone settings, then try again.';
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
          const egg = parseEgg(hit.data);
          if (egg) { stopScanner(); receiveEgg(egg); return; }
          const got = parseFriend(hit.data);
          if (got) { stopScanner(); gotPlaydate(got); return; }
          if (!warned) { msg.textContent = "That's not a Puffling playdate code."; warned = true; }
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

  function gotPlaydate({ f, t }) {
    const p = state.pet;
    const friend = addFriend(f);
    if (!friend) return toast("That's your own code! Scan your friend's code instead.");
    if (!t || Math.abs(Date.now() - t) > PLAYDATE_MS) {
      return toast(`${f.n} is now your friend. That code is old, so ask them to show a fresh one for a playdate.`, 4000);
    }
    tick();
    p.asleep = false;
    bump({ fun: 35, energy: -5, hunger: -4 });
    friend.h = (friend.h || 0) + 1;
    save(); syncUI();
    play('visit', 5200, {
      friend, playdate: true, msg: `Playdate with ${friend.n}! ❤️ ${friend.h}`,
      onEnd: () => openSheet('Your turn!', `<p class="small">Show your code so ${esc(friend.n)} gets a playdate too.</p>
        <button class="btn primary" id="myCode">📱 Show my code</button>`, (b) => { b.querySelector('#myCode').onclick = openMyCode; }),
    });
  }
  $('scanCancel').onclick = stopScanner;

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
    if (!egg) {
      away = p.away
        ? `<p class="small">${esc(p.name)} is having a lovely time at Grandma's House. Time stands still there, so nothing changes while they're away.</p>
           <button class="btn primary" id="pickUp">🚗 Pick up ${esc(p.name)} now</button>`
        : `<p class="small">Going on a trip? Grandma takes care of ${esc(p.name)} while you're away. Time stands still at her house, so ${esc(p.name)} won't get hungry, and won't grow either.</p>
           <div class="seg">${GRANDMA_DAYS.map((d) => `<button class="btn" data-grandma="${d}">${d} day${d > 1 ? 's' : ''}</button>`).join('')}</div>`;
    }
    openSheet(egg ? eggLabel(p) : p.name, `
      <div class="profile"><canvas width="32" height="32" id="pf"></canvas><div>
        <strong>${egg ? 'Egg' : esc(`${STAGE_LABEL[p.stage]} ${sp.name}`)}</strong>
        <div class="sub">${egg ? 'Hatching soon' : `${esc(coat.name)} coat · ${ageText(p)}`}</div>
        ${p.gift ? `<div class="sub">🎁 A gift from ${esc(p.gift.from)}</div>` : ''}
      </div></div>
      ${egg ? '' : `<button class="btn" id="rename">✏️ Rename ${esc(p.name)}</button>`}
      <h3>Room style</h3>
      <div class="themes">${THEMES.map((T, i) => `<button class="theme ${p.room === i ? 'on' : ''}" data-theme="${i}" style="background:${T.wall};border-color:${T.rug}"><span style="background:${T.floor}"></span>${T.n}</button>`).join('')}</div>
      ${egg ? '' : `<h3>Grandma's House</h3>${away}`}
      ${grownUp(p) && !p.away ? `<h3>Gift an egg</h3>
        <p class="small">Give a friend a ${esc(sp.name)} egg from ${esc(p.name)}.${coat.kind !== 'normal' ? ` If they raise it well, it may grow up with ${esc(p.name)}'s ${esc(coat.name)} coat!` : ''}</p>
        ${giftWait ? `<p class="small">${esc(p.name)} can give another egg in ${fmtLeft(giftWait / state.speed)}.</p>` : `<button class="btn primary" id="giftEgg">🥚 Make a gift egg</button>`}
        <h3>The Meadow</h3>
        <p class="small">A grown-up pet can retire to the Meadow, a sunny place to rest and play. It frees up ${esc(p.name)}'s room, and you can visit or bring ${esc(p.name)} home any time.</p>
        <button class="btn" id="retire">🌼 Retire ${esc(p.name)} to the Meadow</button>` : ''}`, (b) => {
      thumb(b.querySelector('#pf'), petFile(p), egg ? 'egg_idle' : `${p.stage}_idle`);
      const r = b.querySelector('#rename'); if (r) r.onclick = () => openName(false);
      b.querySelectorAll('[data-theme]').forEach((el) => { el.onclick = () => { p.room = +el.dataset.theme; roomKey = ''; save(); openProfile(); }; });
      b.querySelectorAll('[data-grandma]').forEach((el) => { el.onclick = () => sendToGrandma(p, +el.dataset.grandma); });
      const pu = b.querySelector('#pickUp'); if (pu) pu.onclick = () => { comeHome(p); closeSheet(); };
      const g = b.querySelector('#giftEgg'); if (g) g.onclick = () => openGiftEgg(p);
      const ret = b.querySelector('#retire');
      if (ret) ret.onclick = () => {
        if (!ret.dataset.armed) { ret.dataset.armed = '1'; ret.textContent = `Tap again: ${p.name} goes to the Meadow`; return; }
        retire(p);
      };
    });
  }
  $('openProfile').onclick = openProfile;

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
    state.meadow.push({ id: p.id, name: p.name, species: p.species, coat: p.coat, adultCoat: p.adultCoat, stage: p.stage, born: p.born, retired: Date.now() });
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
    return `${location.href.split('#')[0]}#egg=${enc(o)}`;
  }
  async function openGiftEgg(p) {
    try { await loadScript('vendor/qrcode.min.js'); } catch { return toast('Could not load the code maker. Check your connection.'); }
    p.lastGift = p.age || 0;
    save();
    const url = giftCode(p), { size, paint } = qrFor(url);
    openSheet(`A gift egg from ${p.name}`, `
      <div class="qr-wrap"><canvas id="qrg" width="${size}" height="${size}" aria-label="Gift egg QR code"></canvas></div>
      <p class="small center">Your friend scans this in Puffling (💌 Visit → 📷 Scan code), or you can send it as a link.</p>
      <button class="btn" id="sendEgg">💌 Send as a link</button>`, (b) => {
      paint(b.querySelector('#qrg'));
      b.querySelector('#sendEgg').onclick = async () => {
        const text = `${p.name} made you a ${SP()[p.species].name} egg in Puffling! 🥚`;
        try { if (navigator.share) { await navigator.share({ title: 'A Puffling egg for you', text, url }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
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
    const keys = Object.keys(SP());
    return keys[Math.floor(Math.random() * keys.length)];
  }

  // ---------- boot ----------
  async function boot() {
    atlas = await (await fetch('pets/pets.json')).json();
    migrate();
    state.pets.forEach((q) => sheet(petFile(q)));
    if (state.pet) sheet(petFile(state.pet));
    readFriendLink();
    tick(); save(); syncUI();
    if (!state.pet) openEggPicker(true);
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch {}
    let lastSave = performance.now(), lastBars = 0;
    const loop = (now) => {
      tick();
      render(now);
      updateStatus(now);
      if (now - lastBars > 250) { updateBars(); lastBars = now; }
      if (now - lastSave > 5000) { save(); lastSave = now; }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
  boot().catch((e) => { $('status').textContent = 'Could not load the pet. Check your connection and reload.'; console.error(e); });

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})();
