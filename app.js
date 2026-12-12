/* Puffling — a tiny pixel pet. No build step, no server: the save lives on the device. */
(() => {
  'use strict';

  // ---------- tuning ----------
  const FW = 32, FH = 32, SW = 96, SH = 64;
  const MIN = 60e3, HOUR = 60 * MIN;
  const EGG_MS = 45e3;            // game time until the egg hatches
  const BABY_MS = 12 * HOUR;      // game time as a baby before growing up
  const GOOD_CARE = 50;           // average wellness (0-100) needed to grow into an Adult instead of a Scruffy
  const RATES = {                 // stat change per game hour
    awake:  { hunger: -9, energy: -6, hygiene: -5, fun: -7 },
    asleep: { hunger: -4, energy: 16, hygiene: -2, fun: 0 },
  };
  const MAX_OFFLINE = 48 * HOUR;  // never simulate more than this much real time in one go
  const VARIANTS = ['coral', 'mint', 'lavender'];
  const NAMES = ['Mochi', 'Pip', 'Biscuit', 'Nugget', 'Sprout', 'Pudding', 'Tofu', 'Waffles', 'Bean', 'Dumpling'];
  const TRICKS = { roll: 'Roll over', dead: 'Play dead' };
  const STAGE_LABEL = { egg: 'Egg', baby: 'Baby', adult: 'Adult', scruffy: 'Scruffy' };
  const KEY = 'puffling.save.v1';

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

  function newEgg() {
    return {
      name: '', variant: pick(VARIANTS), stage: 'egg', age: 0,
      stats: { hunger: 80, energy: 80, hygiene: 85, fun: 75 },
      asleep: false, care: { sum: 0, time: 0 }, tricks: { roll: 0, dead: 0 },
      last: Date.now(), born: Date.now(),
    };
  }
  function freshState() {
    return { v: 1, speed: 1, hintDismissed: false, pet: newEgg(), friends: [{ n: 'Bean', v: 'mint', s: 'adult' }] };
  }

  let state;
  try { state = JSON.parse(store.get()) || freshState(); } catch { state = freshState(); }
  const save = () => store.set(JSON.stringify(state));

  // ---------- assets ----------
  let atlas = null;
  const sheets = {};
  const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const canvas = $('scene'), ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  // ---------- simulation ----------
  const wellness = (s) => (s.hunger + s.energy + s.hygiene + s.fun) / 4;

  function simulate(dt) {
    const p = state.pet;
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
    const p = state.pet, now = Date.now();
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

  function drawSprite(variant, name, t0, now, x, y, flip) {
    const fr = animFrame(name, t0, now), img = sheets[variant];
    if (!fr || !img) return;
    ctx.save();
    if (flip) { ctx.translate(x + FW, y); ctx.scale(-1, 1); x = 0; y = 0; }
    ctx.drawImage(img, fr.f * FW, fr.row * FH, FW, FH, x, y, FW, FH);
    ctx.restore();
  }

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
    const p = state.pet, y = SH - FH - 1;
    const prefix = p.stage;
    if (action && now > action.until) {
      const done = action; action = null;
      if (done.onEnd) done.onEnd();
    }
    if (action && action.friend) {
      const f = action.friend;
      drawSprite(p.variant, `${prefix}_visit`, action.start, now, 14, y, false);
      drawSprite(f.v, `${f.s}_visit`, action.start - 500, now, 50, y, true);
    } else if (action) {
      let x = 32, flip = false;
      if (action.path) ({ x, flip } = action.path((now - action.start) / (action.until - action.start)));
      drawSprite(p.variant, action.anim, action.start, now, x, y, flip);
    } else if (p.stage === 'egg') {
      const fast = now < wiggleUntil;
      drawSprite(p.variant, 'egg_idle', fast ? -now * 1.5 : 0, now, 32, y, false); // wiggles faster after a tap
    } else {
      drawSprite(p.variant, `${prefix}_${mood()}`, 0, now, 32, y, false);
    }
    if (p.asleep && !action) { ctx.fillStyle = 'rgba(25, 20, 70, 0.45)'; ctx.fillRect(0, 0, SW, SH); }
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
        save(); syncUI();
        play('baby_happy', 1500, { msg: 'It hatched!' });
        openName(true);
      },
    });
  }

  function grow() {
    const p = state.pet;
    const avg = p.care.time ? p.care.sum / p.care.time : 0;
    p.stage = avg >= GOOD_CARE ? 'adult' : 'scruffy';
    p.age = 0;
    save();
    const msg = p.stage === 'adult'
      ? `${p.name} grew up into a happy Adult!`
      : `${p.name} grew up a little Scruffy. Lots of love will help!`;
    play(`${p.stage}_happy`, 2500, { msg });
    toast(msg, 4000);
    syncUI();
  }

  // ---------- actions ----------
  const ACT_MS = { feed: 2400, bath: 3200, play: 3000, walk: 4400, trick: 2600, visit: 4000, pet: 1400 };
  function bump(changes) { const s = state.pet.stats; for (const k in changes) s[k] = clamp(s[k] + changes[k]); }

  function doAction(kind) {
    tick();
    const p = state.pet, s = p.stats, st = p.stage, n = p.name;
    if (st === 'egg' || hatching) return;
    if (kind === 'sleep') {
      p.asleep = !p.asleep;
      action = null;
      say(p.asleep ? `Goodnight, ${n}.` : `Good morning, ${n}!`);
      save(); syncUI(); return;
    }
    if (p.asleep) { say(`Shh… ${n} is sleeping. Wake them first.`); return; }
    if (kind === 'tricks') return openTricks();
    if (kind === 'visit') return openVisit();
    const tired = () => say(`${n} is too tired. Try a nap.`);
    switch (kind) {
      case 'feed':
        if (s.hunger >= 95) return say(`${n} is too full!`);
        bump({ hunger: 35, hygiene: -3 });
        play(`${st}_eat`, ACT_MS.feed, { msg: 'Nom nom nom!' }); break;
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
  function openSheet(title, html, bind) {
    $('sheetTitle').textContent = title;
    $('sheetBody').innerHTML = html;
    sheetWrap.hidden = false;
    if (bind) bind($('sheetBody'));
  }
  function closeSheet() { sheetWrap.hidden = true; }
  $('closeSheet').onclick = closeSheet;
  sheetWrap.addEventListener('click', (e) => { if (e.target === sheetWrap) closeSheet(); });

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function openName(first) {
    const p = state.pet;
    openSheet(first ? 'Your Puffling hatched!' : 'Rename your pet', `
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

  function friendLink() {
    const p = state.pet;
    const base = location.href.split('#')[0];
    return `${base}#friend=${enc({ n: p.name, v: p.variant, s: p.stage === 'egg' ? 'baby' : p.stage })}`;
  }

  function openVisit() {
    const rows = state.friends.map((f, i) => `<div class="row"><canvas width="32" height="32" data-thumb="${i}"></canvas>
      <div class="grow"><strong>${esc(f.n)}</strong><div class="sub">${esc(STAGE_LABEL[f.s] || '')} · ${esc(f.v)}</div></div>
      <button class="btn primary" data-visit="${i}">Visit</button></div>`).join('');
    openSheet('Visit a friend', `${rows}
      <h3>Add friends</h3>
      <p class="small">Send your pet's link to a friend. When they open it, your Puffling shows up in their friend list (and you can add theirs the same way).</p>
      <button class="btn" id="share">💌 Share ${esc(state.pet.name)}'s link</button>`, (b) => {
      b.querySelectorAll('[data-visit]').forEach((el) => { el.onclick = () => doVisit(+el.dataset.visit); });
      b.querySelectorAll('[data-thumb]').forEach((c) => {
        const f = state.friends[+c.dataset.thumb], cx = c.getContext('2d'), fr = animFrame(`${f.s}_idle`, 0, 0);
        cx.imageSmoothingEnabled = false;
        if (fr && sheets[f.v]) cx.drawImage(sheets[f.v], 0, fr.row * FH, FW, FH, 0, 0, FW, FH);
      });
      b.querySelector('#share').onclick = async () => {
        const url = friendLink(), text = `Come meet ${state.pet.name}, my Puffling!`;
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
      ${p.stage !== 'egg' ? `<button class="btn" id="rename">✏️ Rename ${esc(p.name)}</button>` : ''}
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
          s.pet.last = Date.now(); state = s; save(); closeSheet(); syncUI(); toast(`Welcome back, ${state.pet.name || 'egg'}!`);
        } catch { toast("That code didn't work."); }
      };
      b.querySelectorAll('[data-speed]').forEach((el) => {
        el.onclick = () => { tick(); state.speed = +el.dataset.speed; save(); openSettings(); };
      });
      const reset = b.querySelector('#reset');
      reset.onclick = () => {
        if (reset.dataset.armed) {
          const friends = state.friends, speed = state.speed;
          state = freshState(); state.friends = friends; state.speed = speed; state.hintDismissed = true;
          hatching = false; action = null; save(); closeSheet(); syncUI(); toast('A new egg appeared!');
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
    const total = Math.ceil(ms / MIN), h = Math.floor(total / 60), m = total % 60;
    return h ? `${h}h ${m}m` : `${m}m`;
  }

  function syncUI() {
    const p = state.pet, egg = p.stage === 'egg';
    $('petName').textContent = egg ? 'Mystery egg' : p.name;
    $('petStage').textContent = egg ? 'Egg' : `${STAGE_LABEL[p.stage]}${p.asleep ? ' · sleeping' : ''}`;
    $('eggPanel').hidden = !egg;
    $('petPanel').hidden = egg;
    $('sleepBtn').innerHTML = p.asleep ? '<span>☀️</span>Wake' : '<span>🌙</span>Sleep';
    document.querySelectorAll('.actions button').forEach((b) => b.classList.toggle('dim', p.asleep && b.dataset.act !== 'sleep'));
    const hint = $('installHint');
    let framed = false; try { framed = window.self !== window.top; } catch { framed = true; }
    hint.hidden = isStandalone() || state.hintDismissed || framed;
    $('hintLead').textContent = egg ? 'add Puffling to your Home Screen before it hatches.' : 'add Puffling to your Home Screen so your save is kept.';
    $('installBtn').hidden = !deferredInstall;
    $('installHow').textContent = deferredInstall ? '' : isIOS() ? 'In Safari, tap Share, then "Add to Home Screen".' : 'Use your browser menu: "Install app" or "Add to Home screen".';
    updateBars();
  }

  function updateBars() {
    const p = state.pet;
    if (p.stage === 'egg') {
      $('eggBar').style.width = `${Math.min(100, (p.age / EGG_MS) * 100)}%`;
      return;
    }
    for (const k of ['hunger', 'energy', 'hygiene', 'fun']) {
      const v = p.stats[k], el = $(`bar-${k}`);
      el.style.width = `${Math.max(3, v)}%`;
      el.style.background = v < 25 ? 'var(--bad)' : v < 50 ? 'var(--warn)' : 'var(--good)';
    }
    $('growth').textContent = p.stage === 'baby'
      ? `Grows up in ${fmtLeft(Math.max(0, BABY_MS - p.age) / state.speed)}${state.speed > 1 ? ` (at ${state.speed}× speed)` : ''}`
      : `Tricks learned: ${Object.values(p.tricks).filter((v) => v >= 3).length} of ${Object.keys(TRICKS).length}`;
  }

  function updateStatus(now) {
    const p = state.pet;
    let t;
    if (action && action.msg) t = action.msg;
    else if (now < msgUntil) t = msgText;
    else if (p.stage === 'egg') t = '…';
    else t = MOOD_TEXT[mood()](p.name);
    const el = $('status');
    if (el.textContent !== t) el.textContent = t;
  }

  // ---------- input ----------
  document.querySelectorAll('.actions button').forEach((b) => { b.onclick = () => doAction(b.dataset.act); });
  canvas.addEventListener('click', () => {
    const p = state.pet;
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

  // friend links: #friend=<code>
  function readFriendLink() {
    const m = location.hash.match(/friend=([\w-]+)/);
    if (!m) return;
    try {
      const f = dec(m[1]);
      if (f && f.n && VARIANTS.includes(f.v) && ['baby', 'adult', 'scruffy'].includes(f.s)) {
        f.n = String(f.n).slice(0, 16);
        const i = state.friends.findIndex((x) => x.n === f.n && x.v === f.v);
        if (i >= 0) state.friends[i] = f; else state.friends.push(f);
        save();
        setTimeout(() => toast(`${f.n} is now your friend! Visit them from 💌`, 3500), 600);
      }
    } catch { /* ignore bad links */ }
    history.replaceState(null, '', location.href.split('#')[0]);
  }

  // ---------- boot ----------
  async function boot() {
    atlas = await (await fetch('sprites/puffling.json')).json();
    await Promise.all(VARIANTS.map(async (v) => { sheets[v] = await loadImg(`sprites/puffling_${v}.png`); }));
    readFriendLink();
    tick(); save(); syncUI();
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
