/* Puffling — tiny pixel pets. No build step, no server: the save lives on the device. */
(() => {
  'use strict';

  // ---------- tuning ----------
  const FW = 32, FH = 32, SW = 96, SH = 64;
  const MIN = 60e3, HOUR = 60 * MIN, DAY = 24 * HOUR;
  const EGG_MS = 45e3;            // game time until the egg hatches
  const BABY_DAYS = 3;            // a baby grows up after this many game days
  const BABY_MS = BABY_DAYS * DAY;
  const GOOD_CARE = 50;           // average wellness (0-100) needed to grow into an Adult instead of a Scruffy
  const RATES = {                 // stat change per game hour
    awake:  { hunger: -9, energy: -6, hygiene: -5, fun: -7 },
    asleep: { hunger: -4, energy: 16, hygiene: -2, fun: 0 },
  };
  const MAX_OFFLINE = 48 * HOUR;  // never simulate more than this much real time in one go
  const NAMES = ['Mochi', 'Pip', 'Biscuit', 'Nugget', 'Sprout', 'Pudding', 'Tofu', 'Waffles', 'Bean', 'Dumpling', 'Clover', 'Pepper'];
  const TRICKS = { roll: 'Roll over', dead: 'Play dead' };
  const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', adult: 'Adult', scruffy: 'Scruffy' };
  const KEY = 'puffling.save.v1';
  const PLAYDATE_MS = 15 * MIN;    // a playdate code only works this long after it is shown

  // Foods. Feeding the same rare food on every day of the baby stage reveals a rare coat.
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

  function newEgg(species) {
    return {
      id: Math.random().toString(36).slice(2, 10), name: '', species, coat: pick(normalCoats(species)), adultCoat: null, stage: 'egg', age: 0,
      stats: { hunger: 80, energy: 80, hygiene: 85, fun: 75 },
      asleep: false, care: { sum: 0, time: 0 }, tricks: { roll: 0, dead: 0 }, foods: {},
      last: Date.now(), born: Date.now(),
    };
  }
  function freshState() {
    return { v: 2, speed: 1, hintDismissed: false, pet: null, book: {},
      friends: [{ n: 'Bean', sp: 'puffling', c: 'mint', s: 'adult' }] };
  }

  let state;
  try { state = JSON.parse(store.get()) || freshState(); } catch { state = freshState(); }
  const save = () => store.set(JSON.stringify(state));

  // Older saves (v1) only had Pufflings.
  function migrate() {
    state.book = state.book || {};
    if (state.pet && !state.pet.species) {
      const p = state.pet;
      p.species = 'puffling'; p.coat = p.variant || 'coral'; p.adultCoat = null; p.foods = {};
      delete p.variant;
      if (p.stage === 'baby') p.age = Math.min(p.age, BABY_MS - HOUR);  // babies now grow over days
    }
    state.friends = (state.friends || []).map((f) => f.sp ? f : { n: f.n, sp: 'puffling', c: f.v || 'mint', s: f.s });
    if (state.pet && !state.pet.id) state.pet.id = Math.random().toString(36).slice(2, 10);
    if (state.pet) note2book(state.pet.species, state.pet.coat);
    state.v = 2;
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
  const petFile = (p) => coatFile(p.species, p.stage === 'adult' && p.adultCoat ? p.adultCoat : p.coat);

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------- simulation ----------
  const wellness = (s) => (s.hunger + s.energy + s.hygiene + s.fun) / 4;
  const babyDay = (p) => Math.min(BABY_DAYS - 1, Math.floor(p.age / DAY));

  function simulate(dt) {
    const p = state.pet;
    if (!p) return;
    if (p.stage === 'egg') {
      p.age += dt;
      if (p.age >= EGG_MS && !hatching) startHatch();
      return;
    }
    // walk through long gaps in chunks so sleep/wake transitions happen at the right time
    const chunk = Math.max(dt / 400, 5 * MIN);
    let left = dt;
    while (left > 0) {
      const step = Math.min(chunk, left); left -= step;
      const r = p.asleep ? RATES.asleep : RATES.awake;
      for (const k in r) p.stats[k] = clamp(p.stats[k] + r[k] * step / HOUR);
      if (p.asleep && p.stats.energy >= 100) { p.asleep = false; note(`${p.name} woke up refreshed!`); }
      if (!p.asleep && p.stats.energy <= 0) { p.asleep = true; note(`${p.name} was so tired they fell asleep.`); }
      p.age += step;
      if (p.stage === 'baby') {
        p.care.sum += wellness(p.stats) * step; p.care.time += step;
        if (p.age >= BABY_MS) { grow(); break; }
      }
    }
  }

  function tick() {
    const p = state.pet;
    if (!p) return;
    const now = Date.now();
    const real = Math.min(Math.max(0, now - p.last), MAX_OFFLINE);
    p.last = now;
    if (real > 0) simulate(real * state.speed);
  }

  // ---------- moods & animation ----------
  function mood() {
    const p = state.pet, s = p.stats;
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
  let hatching = false;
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
  function skyFor(h) {
    if (h >= 7 && h < 17) return { sky: '#9fd6ff', stars: false };
    if ((h >= 17 && h < 20) || (h >= 5 && h < 7)) return { sky: '#ffb38a', stars: false };
    return { sky: '#2b2e5a', stars: true };
  }
  function drawRoom() {
    const h = new Date().getHours(), key = String(skyFor(h).sky);
    if (key === roomKey) return;
    roomKey = key;
    const r = room.getContext('2d'), { sky, stars } = skyFor(h);
    const rect = (c, x, y, w, hh) => { r.fillStyle = c; r.fillRect(x, y, w, hh); };
    rect('#fbe6d6', 0, 0, SW, 44);                // wall
    for (let x = 2; x < SW; x += 6) rect('#f6dccb', x, 0, 2, 40); // wallpaper stripes
    rect('#e9c2a8', 0, 40, SW, 4);                // trim
    rect('#d9b08a', 0, 44, SW, 20);               // floor
    rect('#cfa27c', 0, 50, SW, 1); rect('#cfa27c', 0, 57, SW, 1);
    for (const [x, y] of [[14, 44], [40, 51], [70, 44], [22, 58], [60, 58], [86, 51]]) rect('#cfa27c', x, y, 1, 6);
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
      if (d <= 1) rect(d > .7 ? '#e98f8a' : '#f4b2a8', x, y, 1, 1);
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
    } else if (p.stage === 'egg') {
      drawSprite(file, 'egg_idle', now < wiggleUntil ? -now * 1.5 : 0, now, 32, y, false); // wiggles faster after a tap
    } else {
      drawSprite(file, `${prefix}_${mood()}`, 0, now, 32, y, false);
    }
    if (p.asleep && !action) { ctx.fillStyle = 'rgba(25, 20, 70, 0.45)'; ctx.fillRect(0, 0, SW, SH); }
  }

  function drawHeart(x, y) {
    ctx.fillStyle = '#f04262';
    for (const [dx, dy, w] of [[0, 0, 2], [3, 0, 2], [0, 1, 5], [1, 2, 3], [2, 3, 1]]) ctx.fillRect(x + dx, y + dy, w, 1);
  }

  // ---------- life events ----------
  function startHatch() {
    hatching = true;
    play('egg_hatch', 1900, {
      msg: 'Something is happening…',
      onEnd: () => {
        const p = state.pet;
        p.stage = 'baby'; p.age = 0; p.last = Date.now(); hatching = false;
        p.name = p.name || pick(NAMES);
        note2book(p.species, p.coat);
        save(); syncUI();
        play('baby_happy', 1500, { msg: 'It hatched!' });
        openName(true);
      },
    });
  }

  // Which rare food (if any) was fed on every day of the baby stage? Most feedings wins a tie.
  function rareFood(p, upToDay) {
    const coats = SP()[p.species].coats;
    let best = null, bestCount = 0;
    for (const [food, log] of Object.entries(p.foods || {})) {
      if (!Object.values(coats).some((c) => c.food === food)) continue;
      let every = true;
      for (let d = 0; d <= upToDay; d++) if (!log.d || !log.d.includes(d)) { every = false; break; }
      if (every && log.n > bestCount) { best = food; bestCount = log.n; }
    }
    return best;
  }

  function grow() {
    const p = state.pet, sp = SP()[p.species];
    const avg = p.care.time ? p.care.sum / p.care.time : 0;
    p.stage = avg >= GOOD_CARE ? 'adult' : 'scruffy';
    p.age = 0;
    let msg;
    if (p.stage === 'adult') {
      const food = rareFood(p, BABY_DAYS - 1);
      const coatKey = food && Object.keys(sp.coats).find((k) => sp.coats[k].food === food);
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
    play(`${p.stage}_happy`, 2800, { msg });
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
    if (!p || p.stage === 'egg' || hatching) return;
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

  function doFeed(food) {
    const p = state.pet, F = FOODS[food], n = p.name;
    closeSheet();
    if (p.asleep) return say(`Shh… ${n} is sleeping.`);
    if (p.stats.hunger >= 95) return say(`${n} is too full!`);
    bump({ hunger: F.hunger, fun: F.fun, hygiene: -3 });
    if (p.stage === 'baby') {
      const log = p.foods[food] || (p.foods[food] = { n: 0, d: [] });
      log.n++;
      const d = babyDay(p);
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

  function doVisit(i) {
    const p = state.pet, f = state.friends[i];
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

  function openEggPicker(first) {
    const keys = Object.keys(SP());
    const rows = keys.map((k) => `<button class="egg-pick" data-sp="${k}"><canvas width="32" height="32" data-egg="${k}"></canvas><span>${esc(SP()[k].name)}</span></button>`).join('');
    openSheet(first ? 'Choose your egg' : 'Choose a new egg', `
      <p class="small">Each egg hatches into a different pet. Its color is a surprise!</p>
      <div class="egg-grid">${rows}</div>`, (b) => {
      b.querySelectorAll('[data-egg]').forEach((c) => thumb(c, coatFile(c.dataset.egg, normalCoats(c.dataset.egg)[0]), 'egg_idle'));
      b.querySelectorAll('[data-sp]').forEach((el) => {
        el.onclick = () => {
          state.pet = newEgg(el.dataset.sp); hatching = false; action = null;
          save(); closeSheet(); syncUI(); say(`A ${SP()[el.dataset.sp].name} egg! Keep it warm.`, 3000);
        };
      });
    }, first);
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
    const baby = p.stage === 'baby', day = baby ? babyDay(p) : 0;
    const rows = list.map((k) => {
      const F = FOODS[k], log = (p.foods || {})[k], today = baby && log && log.d.includes(day);
      return `<button class="food" data-food="${k}"><span class="fe">${F.e}</span><span class="grow"><strong>${F.n}</strong>${k === special ? ` <span class="tag">favorite</span>` : ''}
        ${baby && k !== 'apple' ? `<span class="sub">${log ? `Fed on ${log.d.length} of ${BABY_DAYS} days` : 'Not tried yet'}${today ? ' · ✓ today' : ''}</span>` : ''}</span></button>`;
    }).join('');
    openSheet('Feed', `${baby ? `<p class="small">Day ${day + 1} of ${BABY_DAYS} as a baby. Some foods change the color your pet grows into… if you feed them every day.</p>` : ''}${rows}`, (b) => {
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
    openSheet('Pet book', `<p class="small">${Object.keys(state.book).length} of ${total} coats discovered. The emoji under a mystery coat is a clue: feed that food every day while your pet is a baby.</p>${html}`, (b) => {
      b.querySelectorAll('[data-file]').forEach((c) => thumb(c, c.dataset.file, 'adult_idle', c.dataset.got !== '1'));
    });
  }

  function openVisit() {
    const rows = state.friends.map((f, i) => `<div class="row"><canvas width="32" height="32" data-thumb="${i}"></canvas>
      <div class="grow"><strong>${esc(f.n)}</strong><div class="sub">${esc(STAGE_LABEL[f.s] || '')} ${esc((SP()[f.sp] || {}).name || '')}${f.h ? ` · ❤️ ${f.h}` : ''}</div></div>
      <button class="btn primary" data-visit="${i}">Visit</button></div>`).join('');
    openSheet('Visit a friend', `
      <h3>Playdate (when you're together)</h3>
      <p class="small">Show your code, or scan your friend's. A playdate gives a big happiness boost and a friendship heart ❤️.</p>
      <div class="seg"><button class="btn" id="showCode">📱 Show my code</button><button class="btn" id="scanCode">📷 Scan code</button></div>
      <h3>Friends</h3>${rows}
      <h3>Add friends</h3>
      <p class="small">Send your pet's link to a friend (AirDrop works great when you're together). When they open it, your pet shows up in their friend list.</p>
      <button class="btn" id="share">💌 Share ${esc(state.pet.name)}'s link</button>`, (b) => {
      b.querySelectorAll('[data-visit]').forEach((el) => { el.onclick = () => doVisit(+el.dataset.visit); });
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
    const speeds = [1, 60, 600];
    openSheet('Settings', `
      ${p && p.stage !== 'egg' ? `<button class="btn" id="rename">✏️ Rename ${esc(p.name)}</button>` : ''}
      <h3>Backup</h3>
      <p class="small">Your pet lives only on this device. Copy a backup code now and then, so you can restore it if you switch phones or clear your browser.</p>
      <button class="btn" id="copyBackup">📋 Copy backup code</button>
      <textarea class="field" id="restoreIn" placeholder="Paste a backup code to restore" style="margin-top:10px"></textarea>
      <button class="btn" id="restore">Restore from code</button>
      <h3>Test speed</h3>
      <p class="small">Speeds up time so you can watch hunger, sleep and growing up happen fast. Use 1× for real play.</p>
      <div class="seg">${speeds.map((s) => `<button class="btn ${state.speed === s ? 'on' : ''}" data-speed="${s}">${s}×</button>`).join('')}</div>
      <h3>Start over</h3>
      <button class="btn danger" id="reset">Get a new egg</button>`, (b) => {
      const r = b.querySelector('#rename'); if (r) r.onclick = () => openName(false);
      b.querySelector('#copyBackup').onclick = async () => {
        tick(); save();
        const code = enc(state);
        try { await navigator.clipboard.writeText(code); toast('Backup code copied!'); }
        catch { b.querySelector('#restoreIn').value = code; toast('Copy the code from the box'); }
      };
      b.querySelector('#restore').onclick = () => {
        try {
          const s = dec(b.querySelector('#restoreIn').value);
          if (!s || !s.pet || !s.pet.stats) throw new Error('bad');
          s.pet.last = Date.now(); state = s; migrate(); save(); closeSheet(); syncUI(); toast(`Welcome back, ${state.pet.name || 'egg'}!`);
        } catch { toast("That code didn't work."); }
      };
      b.querySelectorAll('[data-speed]').forEach((el) => {
        el.onclick = () => { tick(); state.speed = +el.dataset.speed; save(); openSettings(); };
      });
      const reset = b.querySelector('#reset');
      reset.onclick = () => {
        if (reset.dataset.armed) {
          state.pet = null; state.hintDismissed = true; hatching = false; action = null;
          save(); syncUI(); openEggPicker(false);
        } else { reset.dataset.armed = '1'; reset.textContent = 'Tap again to say goodbye'; }
      };
    });
  }
  $('openSettings').onclick = openSettings;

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
    $('petName').textContent = !p ? 'Puffling' : egg ? `${spName} egg` : p.name;
    let stage = !p ? 'Pick an egg to begin' : egg ? 'Egg' : `${STAGE_LABEL[p.stage]} ${spName}`;
    if (p && p.stage === 'adult' && p.adultCoat) stage = `${SP()[p.species].coats[p.adultCoat].name} ${spName}`;
    if (p && p.asleep) stage += ' · sleeping';
    $('petStage').textContent = stage;
    $('eggPanel').hidden = !p || !egg;
    $('petPanel').hidden = egg;
    if (!p) return;
    $('sleepBtn').innerHTML = p.asleep ? '<span>☀️</span>Wake' : '<span>🌙</span>Sleep';
    document.querySelectorAll('.actions button').forEach((b) => b.classList.toggle('dim', p.asleep && !['sleep', 'book'].includes(b.dataset.act)));
    const hint = $('installHint');
    let framed = false; try { framed = window.self !== window.top; } catch { framed = true; }
    hint.hidden = isStandalone() || state.hintDismissed || framed;
    $('hintLead').textContent = egg ? 'add Puffling to your Home Screen before it hatches.' : 'add Puffling to your Home Screen so your save is kept.';
    $('installBtn').hidden = !deferredInstall;
    $('installHow').textContent = deferredInstall ? '' : isIOS() ? 'In Safari, tap Share, then "Add to Home Screen".' : 'Use your browser menu: "Install app" or "Add to Home screen".';
    updateBars();
  }

  function growthLine(p) {
    if (p.stage !== 'baby') return `Tricks learned: ${Object.values(p.tricks).filter((v) => v >= 3).length} of ${Object.keys(TRICKS).length}`;
    let t = `Grows up in ${fmtLeft(Math.max(0, BABY_MS - p.age) / state.speed)}${state.speed > 1 ? ` (at ${state.speed}× speed)` : ''}`;
    const day = babyDay(p);
    const streak = day >= 1 ? rareFood(p, day - 1) : null;   // fed every day so far
    if (streak) t += ` · ${p.name}'s coat has a ${FOODS[streak].hint} shimmer…`;
    return t;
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
  }

  function updateStatus(now) {
    const p = state.pet;
    let t;
    if (action && action.msg) t = action.msg;
    else if (now < msgUntil) t = msgText;
    else if (!p) t = 'Pick an egg to begin!';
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
      if (!(f && f.n && SP()[f.sp] && SP()[f.sp].coats[f.c] && ['baby', 'adult', 'scruffy'].includes(f.s))) return null;
      const out = { n: String(f.n).slice(0, 16), sp: f.sp, c: f.c, s: f.s };
      if (typeof f.i === 'string') out.i = f.i.slice(0, 12);
      return { f: out, t: typeof f.t === 'number' ? f.t : 0 };
    } catch { return null; }
  }
  function addFriend(f) {
    if (state.pet && f.i && f.i === state.pet.id) return null;   // that's me
    const i = state.friends.findIndex((x) => (f.i && x.i === f.i) || (x.n === f.n && x.sp === f.sp));
    if (i >= 0) { state.friends[i] = { ...state.friends[i], ...f }; save(); return state.friends[i]; }
    state.friends.push(f); save();
    return f;
  }
  function readFriendLink() {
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

  async function openMyCode() {
    try { await loadScript('vendor/qrcode.min.js'); } catch { return toast('Could not load the code maker. Check your connection.'); }
    const qr = window.qrcode(0, 'M'); qr.addData(codeFor(state.pet, true)); qr.make();
    const n = qr.getModuleCount(), q = 4, size = n + q * 2;
    openSheet(`${state.pet.name}'s playdate code`, `
      <div class="qr-wrap"><canvas id="qrc" width="${size}" height="${size}" aria-label="Playdate QR code"></canvas></div>
      <p class="small center">On your friend's phone: open Puffling, tap 💌 Visit, then 📷 Scan code. This code works for 15 minutes.</p>
      <button class="btn primary" id="scanBack">📷 Now scan their code</button>`, (b) => {
      const c = b.querySelector('#qrc').getContext('2d');
      c.fillStyle = '#fff'; c.fillRect(0, 0, size, size); c.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) c.fillRect(k + q, r + q, 1, 1);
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

  // ---------- boot ----------
  async function boot() {
    atlas = await (await fetch('pets/pets.json')).json();
    migrate();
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
