/* Puffling pet editor: paint sprite sheets, edit coats and pet details, make new pets, and publish to GitHub.
   Sheets are 4 frames wide (32x32 each) with one row per animation, as listed in play/pets/pets.json. */
(() => {
  'use strict';
  const CFG = window.PUFFLING_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const GH = { owner: 'dwoodard', repo: 'puffling', branch: 'main' };
  const TOKEN_KEY = 'puffling.editor.github', KEYSTORE = 'puffling.admin.key';
  const FW = 32, FH = 32, OUTLINE = '#42263a';

  let pets = null, FOODS = [], ROOMS = [], ACTS = [], PROPS = [];
  // room traits and who dislikes them, read from the game too
  let ROOM_TRAITS = {}, HOME_DISLIKES = {}, HABITAT_FOR = {}, TRAIT_E = {}, TRAITS = [];
  const WALLS = { stripes: 'Stripes', dots: 'Dots', plain: 'Plain', bricks: 'Bricks', planks: 'Wood planks', pebbles: 'Pebbles', sparkles: 'Sparkles', snow: 'Snowflakes' };
  const GROUNDS = { grass: 'Grass', sand: 'Sand', snow: 'Snow', stone: 'Stone', hay: 'Hay', cloud: 'Clouds' };
  const sheets = {};             // file -> canvas
  const dirtyFiles = new Set(), deletedFiles = new Set();
  let jsonDirty = false;
  let sp = null, ct = null, anim = 'adult_idle', frame = 0;
  let tool = 'pencil', mirror = false, onion = false, showGrid = true;
  let clip = null;
  const undo = [], redo = [];

  // ---------- sign-in check (same admin key as the admin page) ----------
  const fromB64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return atob(s); };
  async function adminOk() {
    try {
      const saved = JSON.parse(sessionStorage.getItem(KEYSTORE) || localStorage.getItem(KEYSTORE) || 'null');
      if (!saved || !CFG.admins.map((e) => e.toLowerCase()).includes(String(saved.email).toLowerCase())) return false;
      const jwk = JSON.parse(fromB64u(saved.key.trim().replace(/^PUFFADMIN-/, '')));
      const priv = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
      const pub = await crypto.subtle.importKey('jwk', CFG.publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
      const probe = new TextEncoder().encode('puffling-editor-check');
      const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, probe);
      return crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, sig, probe);
    } catch { return false; }
  }

  // ---------- loading ----------
  // Food, room and activity choices are read straight from the game's code so they always match it.
  async function loadGameLists() {
    const src = await (await fetch(`play/app.js?t=${Date.now()}`)).text();
    const block = (start, end) => { const a = src.indexOf(start); return a < 0 ? '' : src.slice(a, src.indexOf(end, a)); };
    FOODS = [...block('const FOODS = {', '\n  };').matchAll(/^\s{4}(\w+):\s*\{ e: '([^']+)', n: '([^']+)'/gm)].map((m) => ({ k: m[1], e: m[2], n: m[3] }));
    ROOMS = [...block('const HABITATS = {', '\n  };').matchAll(/^\s{4}(\w+):\s*\{ n: '([^']+)'/gm)].map((m) => ({ k: m[1], n: m[2] }));
    PROPS = [...new Set([...block('// ----- props -----', 'for (const side of').matchAll(/case '(\w+)':/g)].map((m) => m[1]))];
    const objArr = (t) => Object.fromEntries([...t.matchAll(/(\w+): \[([^\]]*)\]/g)].map((m) => [m[1], [...m[2].matchAll(/'(\w+)'/g)].map((x) => x[1])]));
    const objStr = (t) => Object.fromEntries([...t.matchAll(/(\w+): '([^']+)'/g)].map((m) => [m[1], m[2]]));
    ROOM_TRAITS = objArr(block('const ROOM_TRAITS = {', '\n  };'));
    HOME_DISLIKES = objArr(block('const HOME_DISLIKES = {', '\n  };'));
    HABITAT_FOR = objStr(block('const HABITAT_FOR = {', '};'));
    TRAIT_E = objStr(block('const TRAIT_E = {', '};'));
    TRAITS = Object.keys(TRAIT_E);
    ACTS = [...block('const ACTS = {', '\n  };').matchAll(/^\s{4}(\w+):\s*\{ t: \(n\) => `\$\{n\} ([^`]*)`/gm)].map((m) => ({ k: m[1], n: m[2] }));
  }
  async function loadPets() {
    const tok = token();
    if (tok) {
      try {
        const r = await gh(`/contents/play/pets/pets.json?ref=${GH.branch}`);
        pets = JSON.parse(new TextDecoder().decode(b64ToBytes(r.content)));
        return;
      } catch { /* fall back to the published copy */ }
    }
    pets = await (await fetch(`play/pets/pets.json?t=${Date.now()}`)).json();
  }
  function mergeCustom() {
    for (const [k, f] of Object.entries(pets.foods || {})) if (!FOODS.some((x) => x.k === k)) FOODS.push({ k, e: f.e, n: f.n });
    for (const [k, r] of Object.entries(pets.rooms || {})) if (!ROOMS.some((x) => x.k === k)) ROOMS.push({ k, n: r.n, custom: true });
  }
  // at least the standard size; taller if the pet has extra rows of its own (species.anims)
  const blankSheet = (h) => { const c = document.createElement('canvas'); c.width = pets.columns * FW; c.height = Math.max(pets.rows * FH, h || 0); return c; };
  function loadSheet(file) {
    if (sheets[file]) return Promise.resolve(sheets[file]);
    return new Promise((res) => {
      const img = new Image();
      img.onload = () => { const c = blankSheet(img.naturalHeight); c.getContext('2d').drawImage(img, 0, 0); sheets[file] = c; res(c); };
      img.onerror = () => { sheets[file] = blankSheet(); res(sheets[file]); };
      img.src = `play/pets/${file}?t=${Date.now()}`;
    });
  }

  // ---------- helpers ----------
  const S = () => pets.species[sp];
  const C = () => S().coats[ct];
  const A = (name) => pets.animations[name || anim];
  const curSheet = () => C() && sheets[C().file];   // undefined for a moment while switching pets
  const ctx2 = (c) => c.getContext('2d', { willReadFrequently: true });
  const fx = (f) => f * FW, fy = () => A().row * FH;
  function hexToRgba(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 255]; }
  const rgbHex = (r, g, b) => `#${((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)}`;
  const frameData = (f = frame, name) => ctx2(curSheet()).getImageData(fx(f), pets.animations[name || anim].row * FH, FW, FH);
  const putFrame = (data, f = frame, name) => ctx2(curSheet()).putImageData(data, fx(f), pets.animations[name || anim].row * FH);
  function snapshot(file, x, y, w, h) { return { file, x, y, data: ctx2(sheets[file]).getImageData(x, y, w, h) }; }
  function pushUndo(entry) { undo.push(entry); if (undo.length > 80) undo.shift(); redo.length = 0; }
  function snapFrame(f = frame, name) { pushUndo(snapshot(C().file, fx(f), pets.animations[name || anim].row * FH, FW, FH)); }
  function restore(stackFrom, stackTo) {
    const e = stackFrom.pop(); if (!e) return;
    stackTo.push(snapshot(e.file, e.x, e.y, e.data.width, e.data.height));
    ctx2(sheets[e.file]).putImageData(e.data, e.x, e.y);
    markFile(e.file); drawAll();
  }
  function markFile(file) {
    dirtyFiles.add(file);
    for (const s of Object.values(pets.species)) for (const c of Object.values(s.coats)) if (c.file === file) { c.edited = true; s.edited = true; }
    jsonDirty = true; renderChanges();
  }
  function markJson() { jsonDirty = true; S().edited = true; renderChanges(); }

  // ---------- drawing ----------
  const big = $('big'), bctx = big.getContext('2d');
  const CELL = big.width / FW;
  function drawBig() {
    bctx.imageSmoothingEnabled = false;
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { bctx.fillStyle = (x + y) % 2 ? '#f4eee9' : '#ffffff'; bctx.fillRect(x * CELL, y * CELL, CELL, CELL); }
    const sh = curSheet(); if (!sh) return;
    if (onion) {
      const prev = frame > 0 ? frame - 1 : A().frames - 1;
      bctx.globalAlpha = 0.28; bctx.drawImage(sh, fx(prev), fy(), FW, FH, 0, 0, big.width, big.height); bctx.globalAlpha = 1;
    }
    bctx.drawImage(sh, fx(frame), fy(), FW, FH, 0, 0, big.width, big.height);
    if (showGrid) {
      bctx.fillStyle = 'rgba(66,38,58,0.08)';
      for (let i = 1; i < FW; i++) { bctx.fillRect(i * CELL, 0, 1, big.height); bctx.fillRect(0, i * CELL, big.width, 1); }
      bctx.fillStyle = 'rgba(66,38,58,0.22)';
      for (let i = 8; i < FW; i += 8) { bctx.fillRect(i * CELL, 0, 1, big.height); bctx.fillRect(0, i * CELL, big.width, 1); }
    }
    if (mirror) { bctx.fillStyle = 'rgba(255,143,107,0.6)'; bctx.fillRect(big.width / 2 - 1, 0, 2, big.height); }
  }
  function drawStrip() {
    const strip = $('strip'); const n = A().frames;
    if (strip.children.length !== n) {
      strip.innerHTML = Array.from({ length: n }, (_, i) => `<canvas width="32" height="32" data-f="${i}"></canvas>`).join('');
      strip.querySelectorAll('canvas').forEach((c) => { c.onclick = () => { frame = +c.dataset.f; drawAll(); }; });
    }
    strip.querySelectorAll('canvas').forEach((c, i) => {
      const x = c.getContext('2d'); x.clearRect(0, 0, 32, 32); x.drawImage(curSheet(), fx(i), fy(), FW, FH, 0, 0, 32, 32);
      c.classList.toggle('on', i === frame);
    });
  }
  function drawSwatches() {
    const d = ctx2(curSheet()).getImageData(0, 0, curSheet().width, curSheet().height).data, count = {};
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) { const h = rgbHex(d[i], d[i + 1], d[i + 2]); count[h] = (count[h] || 0) + 1; }
    const top = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 28).map(([h]) => h);
    $('swatches').innerHTML = top.map((h) => `<button style="background:${h}" data-c="${h}" title="${h}"></button>`).join('');
    $('swatches').querySelectorAll('button').forEach((b) => { b.onclick = () => { $('color').value = b.dataset.c; }; });
  }
  function drawCoats() {
    $('coats').innerHTML = Object.entries(S().coats).map(([k, c]) => `<button data-ct="${k}" class="${k === ct ? 'on' : ''}" title="${esc(c.name)}"><canvas width="32" height="32" data-file="${esc(c.file)}"></canvas></button>`).join('');
    $('coats').querySelectorAll('canvas').forEach(async (c) => {
      const sh = await loadSheet(c.dataset.file), a = pets.animations.adult_idle;
      c.getContext('2d').drawImage(sh, 0, a.row * FH, FW, FH, 0, 0, 32, 32);
    });
    $('coats').querySelectorAll('button').forEach((b) => { b.onclick = () => selectCoat(b.dataset.ct); });
  }
  function refreshThumb() {
    const c = $('coats').querySelector(`button[data-ct="${ct}"] canvas`), a = pets.animations.adult_idle;
    if (c) { const x = c.getContext('2d'); x.clearRect(0, 0, 32, 32); x.drawImage(curSheet(), 0, a.row * FH, FW, FH, 0, 0, 32, 32); }
  }
  function drawAll() { drawBig(); drawStrip(); refreshThumb(); }

  let pt0 = performance.now();
  function previewLoop(now) {
    const p = $('preview'), x = p.getContext('2d'), a = A();
    if (curSheet() && a) {
      const f = Math.floor(((now - pt0) / 1000) * a.fps) % a.frames;
      x.clearRect(0, 0, 32, 32); x.drawImage(curSheet(), fx(f), a.row * FH, FW, FH, 0, 0, 32, 32);
    }
    requestAnimationFrame(previewLoop);
  }

  // pointer painting
  let painting = false, lastPx = null;
  function pixelAt(e) {
    const r = big.getBoundingClientRect();
    return [Math.floor(((e.clientX - r.left) / r.width) * FW), Math.floor(((e.clientY - r.top) / r.height) * FH)];
  }
  function setPx(x, y, rgba) {
    if (x < 0 || y < 0 || x >= FW || y >= FH) return;
    const c = ctx2(curSheet()), id = c.createImageData(1, 1);
    id.data.set(rgba || [0, 0, 0, 0]);
    c.putImageData(id, fx(frame) + x, fy() + y);
  }
  function paint(x, y) {
    const rgba = tool === 'eraser' ? null : hexToRgba($('color').value);
    setPx(x, y, rgba);
    if (mirror) setPx(FW - 1 - x, y, rgba);
  }
  function line(a, b) {   // so fast strokes don't leave gaps
    let [x0, y0] = a; const [x1, y1] = b;
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) { paint(x0, y0); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  }
  function fill(x, y) {
    const id = frameData(), d = id.data, at = (px, py) => (py * FW + px) * 4;
    const target = Array.from(d.slice(at(x, y), at(x, y) + 4)), rep = hexToRgba($('color').value);
    if (target.every((v, i) => v === rep[i])) return;
    const same = (i) => d[i] === target[0] && d[i + 1] === target[1] && d[i + 2] === target[2] && d[i + 3] === target[3];
    const stack = [[x, y]];
    while (stack.length) {
      const [px, py] = stack.pop();
      if (px < 0 || py < 0 || px >= FW || py >= FH) continue;
      const i = at(px, py); if (!same(i)) continue;
      d.set(rep, i);
      stack.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
    }
    putFrame(id);
  }
  big.addEventListener('pointerdown', (e) => {
    if (!curSheet()) return;
    e.preventDefault();
    const [x, y] = pixelAt(e);
    if (tool === 'picker') {
      const d = frameData().data, i = (y * FW + x) * 4;
      if (d[i + 3]) $('color').value = rgbHex(d[i], d[i + 1], d[i + 2]);
      return;
    }
    snapFrame();
    if (tool === 'fill') { fill(x, y); markFile(C().file); drawAll(); return; }
    painting = true; lastPx = [x, y]; big.setPointerCapture(e.pointerId);
    paint(x, y); drawBig();
  });
  big.addEventListener('pointermove', (e) => {
    if (!painting) return;
    const p = pixelAt(e);
    line(lastPx, p); lastPx = p; drawBig();
  });
  const endPaint = () => { if (painting) { painting = false; markFile(C().file); drawAll(); drawSwatches(); } };
  big.addEventListener('pointerup', endPaint); big.addEventListener('pointercancel', endPaint);

  // ---------- tool bar and frame actions ----------
  $('tools').querySelectorAll('[data-tool]').forEach((b) => { b.onclick = () => {
    tool = b.dataset.tool; $('tools').querySelectorAll('[data-tool]').forEach((x) => x.classList.toggle('on', x === b));
  }; });
  $('mirror').onclick = () => { mirror = !mirror; $('mirror').classList.toggle('on', mirror); drawBig(); };
  $('onion').onclick = () => { onion = !onion; $('onion').classList.toggle('on', onion); drawBig(); };
  $('grid').onclick = () => { showGrid = !showGrid; $('grid').classList.toggle('on', showGrid); drawBig(); };
  $('grid').classList.add('on');
  $('undo').onclick = () => restore(undo, redo);
  $('redo').onclick = () => restore(redo, undo);
  addEventListener('keydown', (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); restore(e.shiftKey ? redo : undo, e.shiftKey ? undo : redo); }
  });
  $('outline').onclick = () => { $('color').value = OUTLINE; };
  $('copyF').onclick = () => { clip = frameData(); flash('Frame copied'); };
  $('pasteF').onclick = () => { if (!clip) return; snapFrame(); putFrame(clip); markFile(C().file); drawAll(); };
  $('allF').onclick = () => {
    const d = frameData();
    pushUndo(snapshot(C().file, 0, fy(), pets.columns * FW, FH));
    for (let f = 0; f < A().frames; f++) putFrame(d, f);
    markFile(C().file); drawAll();
  };
  $('flipF').onclick = () => {
    const d = frameData(), out = new ImageData(FW, FH);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const a = (y * FW + x) * 4, b = (y * FW + (FW - 1 - x)) * 4; out.data.set(d.data.slice(a, a + 4), b); }
    snapFrame(); putFrame(out); markFile(C().file); drawAll();
  };
  $('clearF').onclick = () => { snapFrame(); putFrame(new ImageData(FW, FH)); markFile(C().file); drawAll(); };
  document.querySelectorAll('[data-nudge]').forEach((b) => { b.onclick = () => {
    const [dx, dy] = b.dataset.nudge.split(',').map(Number), d = frameData(), out = new ImageData(FW, FH);
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) {
      const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= FW || ny >= FH) continue;
      const a = (y * FW + x) * 4; out.data.set(d.data.slice(a, a + 4), (ny * FW + nx) * 4);
    }
    snapFrame(); putFrame(out); markFile(C().file); drawAll();
  }; });
  $('copyAnim').onclick = () => {
    const from = $('fromAnim').value; if (!from || from === anim) return;
    pushUndo(snapshot(C().file, 0, fy(), pets.columns * FW, FH));
    for (let f = 0; f < A().frames; f++) putFrame(frameData(Math.min(f, pets.animations[from].frames - 1), from), f);
    markFile(C().file); drawAll(); flash(`Copied ${from} here`);
  };

  // ---------- pet, coat and animation pickers ----------
  const label = (a) => a.replace('_', ' · ').replace(/_/g, ' ');
  function fillAnimSelects() {
    const groups = {};
    for (const name of Object.keys(pets.animations)) (groups[name.split('_')[0]] = groups[name.split('_')[0]] || []).push(name);
    const html = Object.entries(groups).map(([g, list]) => `<optgroup label="${g}">${list.map((n) => `<option value="${n}">${label(n)}</option>`).join('')}</optgroup>`).join('');
    $('anim').innerHTML = html; $('fromAnim').innerHTML = html; $('anim').value = anim;
  }
  function fillSpecies() {
    const groups = pets.categories || {};
    $('species').innerHTML = Object.entries(pets.species).map(([k, s]) => `<option value="${k}">${esc(s.name)} · ${esc(groups[s.group] || s.group || '')}</option>`).join('');
    $('species').value = sp;
  }
  const foodOpts = (none, create) => (none ? '<option value="">(none)</option>' : '') + FOODS.map((f) => `<option value="${f.k}">${f.e} ${esc(f.n)}</option>`).join('')
    + (create ? '<option value="__new">➕ Invent a new food…</option>' : '');
  function fillPetForm() {
    const s = S();
    $('spName').value = s.name; $('spGroup').value = s.group || 'magical';
    $('spFood').innerHTML = foodOpts(true, true); $('spFood').value = s.special || '';
    $('spRoom').innerHTML = '<option value="">(game default)</option>' + ROOMS.map((r) => `<option value="${r.k}">${r.custom ? '🎨 ' : ''}${esc(r.n)}</option>`).join('') + '<option value="__new">➕ Design a new room…</option>';
    $('spRoom').value = s.habitat || '';
    $('editRoom').hidden = !(s.habitat && pets.rooms && pets.rooms[s.habitat]);
    $('spLife').value = s.rebirth ? 'rebirth' : '';
    $('spPlay').value = (s.play && s.play.label) || '';
    const actOpts = '<option value="">(game default)</option>' + ACTS.map((a) => `<option value="${a.k}">${esc(a.n)}</option>`).join('');
    $('spAct1').innerHTML = actOpts; $('spAct2').innerHTML = actOpts;
    $('spAct1').value = (s.acts || [])[0] || ''; $('spAct2').value = (s.acts || [])[1] || '';
    $('spHatch').value = s.defaultName || '';
    fillDislikes();
  }
  // the same rules as the game: a room's traits, the pet's home room, and which traits it dislikes
  const roomTraitsOf = (k) => { const r = (pets.rooms || {})[k] || {}; return r.traits || ROOM_TRAITS[k] || (r.walls === 'night' ? ['dark'] : []); };
  const homeOf = (k) => pets.species[k].habitat || HABITAT_FOR[k] || 'cozy';
  const ownDislikes = () => S().dislikes && S().dislikes.rooms;
  const dislikesOf = () => ownDislikes() || HOME_DISLIKES[homeOf(sp)] || [];
  const adj = (t) => (t === 'open' ? 'big and open' : t);
  const roomName = (k) => (ROOMS.find((r) => r.k === k) || { n: k }).n;
  function fillDislikes() {
    const dis = dislikesOf(), own = !!ownDislikes();
    $('spDis').innerHTML = TRAITS.map((t) => `<label class="${own ? '' : 'def'}"><input type="checkbox" value="${t}" ${dis.includes(t) ? 'checked' : ''}> ${TRAIT_E[t] || ''} ${esc(adj(t))}</label>`).join('');
    const home = homeOf(sp), bad = ROOMS.map((r) => r.k).filter((k) => roomTraitsOf(k).some((t) => dis.includes(t)));
    const homeBad = roomTraitsOf(home).filter((t) => dis.includes(t));
    $('spDisNote').innerHTML = (own ? 'Set for this pet. <button class="btn sm" id="spDisReset">↺ Use the default for its room</button><br>' : `The game's default for a pet whose home is the ${esc(roomName(home))}. Tick or untick to choose your own.<br>`)
      + (bad.length ? `👎 Grumpy in: ${bad.map((k) => esc(roomName(k))).join(', ')}.` : '👍 Happy in every room.')
      + (homeBad.length ? `<br>⚠️ Its own room is ${homeBad.map((t) => esc(adj(t))).join(' and ')}, which it doesn't like.` : '');
    const reset = $('spDisReset');
    if (reset) reset.onclick = () => { delete S().dislikes.rooms; if (!Object.keys(S().dislikes).length) delete S().dislikes; markJson(); fillDislikes(); };
  }
  $('spDis').onchange = () => {
    const picked = [...$('spDis').querySelectorAll('input:checked')].map((x) => x.value);
    S().dislikes = Object.assign({}, S().dislikes, { rooms: picked });
    markJson(); fillDislikes();
  };
  function fillCoatForm() {
    const c = C();
    $('ctName').value = c.name; $('ctKind').value = c.kind;
    $('ctFood').innerHTML = foodOpts(true, false); $('ctFood').value = c.food || ''; $('ctFood').disabled = c.kind === 'normal';
  }
  async function selectSpecies(k) {
    sp = k; $('species').value = k;
    const coats = Object.keys(S().coats);
    await Promise.all(Object.values(S().coats).map((c) => loadSheet(c.file)));
    fillPetForm();
    await selectCoat(coats[0]);
  }
  async function selectCoat(k) {
    ct = k; await loadSheet(C().file);
    fillCoatForm(); drawCoats(); drawSwatches(); drawAll();
  }
  $('species').onchange = () => selectSpecies($('species').value);
  $('anim').onchange = () => { anim = $('anim').value; frame = 0; pt0 = performance.now(); drawAll(); };

  // pet details
  const bindField = (id, apply) => { $(id).onchange = () => { apply($(id).value); markJson(); fillSpecies(); }; };
  bindField('spName', (v) => { S().name = v.trim() || S().name; });
  bindField('spGroup', (v) => { S().group = v; });
  $('spFood').onchange = () => {
    const v = $('spFood').value;
    if (v === '__new') { $('spFood').value = S().special || ''; return openFoodMaker((k) => { S().special = k; markJson(); fillPetForm(); }); }
    if (v) S().special = v; else delete S().special;
    markJson();
  };
  $('spRoom').onchange = () => {
    const v = $('spRoom').value;
    if (v === '__new') { $('spRoom').value = S().habitat || ''; return openRoomDesigner(null); }
    if (v) S().habitat = v; else delete S().habitat;
    markJson(); fillPetForm();
  };
  $('editRoom').onclick = () => openRoomDesigner(S().habitat);
  bindField('spLife', (v) => { if (v === 'rebirth') S().rebirth = { adultDays: 10, fadeDays: 2 }; else delete S().rebirth; });
  bindField('spPlay', (v) => { v = v.trim(); if (v) S().play = { label: v.slice(0, 30), msg: (S().play && S().play.msg) || `${v.replace(/^\W+/, '')}! 🎉` }; else delete S().play; });
  $('tryIt').onclick = () => {
    const m = modal(`<h2>▶︎ ${esc(S().name)} in its room</h2><p class="muted">This is the real game, showing your unsaved drawing. Your pet does its bored activities every few seconds.</p>
      <iframe class="pv" id="pv" title="Preview"></iframe>
      <label for="pvAct">Play an activity now</label><select id="pvAct"><option value="">(wait and see)</option>${ACTS.map((a) => `<option value="${a.k}">${esc(a.n)}</option>`).join('')}</select>
      <div class="row2"><div><label for="pvStage">Stage</label><select id="pvStage"><option>adult</option><option>teen</option><option>baby</option><option>scruffy</option></select></div><div></div></div>
      <div class="btns"><button class="btn sm" id="pvClose">Close</button></div>`);
    const pv = preview(m.querySelector('#pv'));
    const send = () => pv.send(previewData({ act: m.querySelector('#pvAct').value, stage: m.querySelector('#pvStage').value }));
    send(); m.querySelector('#pvAct').onchange = send; m.querySelector('#pvStage').onchange = send;
    m.querySelector('#pvClose').onclick = () => m.remove();
  };
  bindField('spHatch', (v) => { if (v.trim()) S().defaultName = v.trim().slice(0, 14); else delete S().defaultName; });
  const setActs = () => { const a = [$('spAct1').value, $('spAct2').value].filter(Boolean); if (a.length) S().acts = a; else delete S().acts; };
  bindField('spAct1', setActs); bindField('spAct2', setActs);
  // coat details
  $('ctName').onchange = () => { C().name = $('ctName').value.trim() || C().name; C().edited = true; markJson(); drawCoats(); };
  $('ctKind').onchange = () => {
    const k = $('ctKind').value;
    if (C().kind === 'normal' && k !== 'normal' && Object.values(S().coats).filter((c) => c.kind === 'normal').length < 2) { alert('Every pet needs at least one normal coat.'); $('ctKind').value = 'normal'; return; }
    C().kind = k; if (k === 'normal') delete C().food; C().edited = true; markJson(); fillCoatForm();
  };
  $('ctFood').onchange = () => { if ($('ctFood').value) C().food = $('ctFood').value; else delete C().food; C().edited = true; markJson(); };

  const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '').slice(0, 18) || 'pet';
  const uniq = (base, taken) => { let k = base, i = 2; while (taken(k)) k = `${base}${i++}`; return k; };

  $('dupCoat').onclick = async () => {
    const name = prompt('Name for the new coat?', `${C().name} 2`); if (!name) return;
    const key = uniq(slug(name), (k) => S().coats[k] || pets.species[sp].coats[k]);
    const file = uniq(`${sp}_${key}`, (f) => Object.values(pets.species).some((s) => Object.values(s.coats).some((c) => c.file === `${f}.png`))) + '.png';
    const c = blankSheet(curSheet().height); c.getContext('2d').drawImage(curSheet(), 0, 0); sheets[file] = c;
    S().coats[key] = { name: name.trim(), kind: 'normal', file, edited: true };
    markFile(file); markJson(); await selectCoat(key);
    openRecolor();
  };
  $('delCoat').onclick = async () => {
    const coats = Object.keys(S().coats);
    if (coats.length < 2) return alert('A pet needs at least one coat.');
    if (C().kind === 'normal' && Object.values(S().coats).filter((c) => c.kind === 'normal').length < 2) return alert('Every pet needs at least one normal coat.');
    if (!confirm(`Delete the ${C().name} coat? Pets that already have it will switch to another coat.`)) return;
    deletedFiles.add(C().file); dirtyFiles.delete(C().file);
    delete S().coats[ct]; markJson();
    await selectCoat(Object.keys(S().coats)[0]);
  };

  // recolor: swap any color across the whole coat (every frame)
  function openRecolor() {
    const d = ctx2(curSheet()).getImageData(0, 0, curSheet().width, curSheet().height).data, count = {};
    for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 0) { const h = rgbHex(d[i], d[i + 1], d[i + 2]); count[h] = (count[h] || 0) + 1; }
    const colors = Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, 40);
    const m = modal(`<h2>🎨 Recolor ${esc(C().name)}</h2><p class="muted">Change any color and it changes in every frame of this coat.</p>
      <div class="recolor">${colors.map(([h, n]) => `<div><input type="color" value="${h}" data-from="${h}"><span>${n}px</span></div>`).join('')}</div>
      <div class="btns"><button class="btn primary sm" id="rcApply">Apply</button><button class="btn sm" id="rcCancel">Cancel</button></div>`);
    m.querySelector('#rcCancel').onclick = () => m.remove();
    m.querySelector('#rcApply').onclick = () => {
      const map = {};
      m.querySelectorAll('[data-from]').forEach((inp) => { if (inp.value !== inp.dataset.from) map[inp.dataset.from] = hexToRgba(inp.value); });
      if (Object.keys(map).length) {
        const c = ctx2(curSheet()), id = c.getImageData(0, 0, curSheet().width, curSheet().height), px = id.data;
        pushUndo(snapshot(C().file, 0, 0, curSheet().width, curSheet().height));
        for (let i = 0; i < px.length; i += 4) if (px[i + 3] > 0) { const to = map[rgbHex(px[i], px[i + 1], px[i + 2])]; if (to) { px[i] = to[0]; px[i + 1] = to[1]; px[i + 2] = to[2]; } }
        c.putImageData(id, 0, 0); markFile(C().file); drawAll(); drawSwatches(); drawCoats();
      }
      m.remove();
    };
  }
  $('recolor').onclick = openRecolor;

  // new pets
  $('newPet').onclick = () => {
    const opts = Object.entries(pets.species).map(([k, s]) => `<option value="${k}">${esc(s.name)}</option>`).join('');
    const m = modal(`<h2>➕ New pet</h2>
      <label for="npName">Name</label><input type="text" id="npName" placeholder="e.g. Glimmerbug">
      <label for="npStart">Start from</label>
      <select id="npStart"><option value="blank">A blank pet (I'll draw it myself)</option>${Object.entries(pets.species).map(([k, s]) => `<option value="copy:${k}">A copy of ${esc(s.name)}</option>`).join('')}</select>
      <label for="npEgg">Egg (blank pets only)</label><select id="npEgg">${opts}</select>
      <p class="muted">New pets start as 🤫 Secret, so only an owner pass can hatch them. Change "Where it shows up" when you're ready to share. Frames you leave empty use the pet's idle frames in the game.</p>
      <div class="btns"><button class="btn primary sm" id="npGo">Create</button><button class="btn sm" id="npCancel">Cancel</button></div>`);
    m.querySelector('#npCancel').onclick = () => m.remove();
    m.querySelector('#npGo').onclick = async () => {
      const name = m.querySelector('#npName').value.trim(); if (!name) return alert('Give your pet a name.');
      const key = uniq(slug(name), (k) => pets.species[k]), start = m.querySelector('#npStart').value;
      const s = { name, group: 'secret', custom: true, edited: true, coats: {} };
      if (start.startsWith('copy:')) {
        const src = pets.species[start.slice(5)];
        Object.assign(s, { special: src.special, habitat: src.habitat, acts: src.acts });
        for (const [ck, c] of Object.entries(src.coats)) {
          const file = `${key}_${ck}.png`, from = await loadSheet(c.file), cv = blankSheet();
          cv.getContext('2d').drawImage(from, 0, 0); sheets[file] = cv;
          s.coats[ck] = { name: c.name, kind: c.kind, file, ...(c.food ? { food: c.food } : {}), edited: true };
          dirtyFiles.add(file);
        }
      } else {
        const eggSrc = pets.species[m.querySelector('#npEgg').value], from = await loadSheet(Object.values(eggSrc.coats)[0].file);
        const file = `${key}_original.png`, cv = blankSheet();
        for (const name of ['egg_idle', 'egg_hatch']) { const r = pets.animations[name].row * FH; cv.getContext('2d').drawImage(from, 0, r, cv.width, FH, 0, r, cv.width, FH); }
        sheets[file] = cv; s.coats.original = { name: 'Original', kind: 'normal', file, edited: true };
        dirtyFiles.add(file);
      }
      pets.species[key] = s; jsonDirty = true;
      m.remove(); fillSpecies(); anim = start === 'blank' ? 'adult_idle' : anim; $('anim').value = anim;
      await selectSpecies(key); renderChanges();
    };
  };

  // ---------- live preview: the game itself, in an iframe, saving nothing ----------
  function preview(frame) {
    let ready = false, pending = null;
    const onMsg = (e) => { if (e.source === frame.contentWindow && e.data && e.data.type === 'puffling-preview-ready') { ready = true; if (pending) frame.contentWindow.postMessage(pending, location.origin); } };
    addEventListener('message', onMsg);
    frame.src = `play/index.html?preview=1&t=${Date.now()}`;
    return { send(d) { pending = Object.assign({ type: 'puffling-preview' }, d); if (ready) frame.contentWindow.postMessage(pending, location.origin); } };
  }
  function previewData(extra) {
    computeMissing(sp);
    const coat = C(), sheetsOut = {};
    for (const c of Object.values(S().coats)) if (sheets[c.file]) sheetsOut[c.file] = sheets[c.file].toDataURL('image/png');
    return Object.assign({ species: sp, spec: JSON.parse(JSON.stringify(S())), sheets: sheetsOut, coat: ct, foods: pets.foods || {}, rooms: pets.rooms || {}, room: S().habitat || '' }, extra || {});
  }

  // ---------- new foods ----------
  function openFoodMaker(done) {
    const m = modal(`<h2>➕ New food</h2>
      <div class="row2"><div><label for="fdE">Emoji</label><input type="text" id="fdE" maxlength="4" placeholder="🍩"></div><div><label for="fdN">Name</label><input type="text" id="fdN" placeholder="Sprinkle donut"></div></div>
      <label for="fdH">Coat clue (finishes "feed it for a … coat")</label><input type="text" id="fdH" placeholder="sprinkly">
      <p class="muted">Pick an emoji that's been around a while so it shows on older phones (iPhone 7 = iOS 15).</p>
      <div class="btns"><button class="btn primary sm" id="fdGo">Add food</button><button class="btn sm" id="fdX">Cancel</button></div>`);
    m.querySelector('#fdX').onclick = () => m.remove();
    m.querySelector('#fdGo').onclick = () => {
      const e = m.querySelector('#fdE').value.trim(), n = m.querySelector('#fdN').value.trim();
      if (!e || !n) return alert('Give the food an emoji and a name.');
      const key = uniq(slug(n), (k) => FOODS.some((f) => f.k === k));
      pets.foods = pets.foods || {};
      pets.foods[key] = { e, n: n.slice(0, 20), hunger: 26, fun: 7, hint: (m.querySelector('#fdH').value.trim() || 'special').slice(0, 24) };
      FOODS.push({ k: key, e, n });
      jsonDirty = true; renderChanges(); m.remove(); done(key);
    };
  }

  // ---------- room designer ----------
  function openRoomDesigner(key) {
    const cur = key && pets.rooms && pets.rooms[key];
    const r = cur ? JSON.parse(JSON.stringify(cur)) : { n: `${S().name}'s room`, wall: '#fbe6d6', stripe: '#f6dccb', floor: '#d9b08a', line: '#cfa27c', rug: '#f4b2a8', walls: 'stripes', window: true, props: [] };
    const style = r.walls === 'sky' ? 'outdoor' : r.walls === 'night' ? 'night' : 'indoor';
    const color = (id, label, v) => `<div><label for="${id}">${label}</label><input type="color" class="c" id="${id}" value="${v}"></div>`;
    const m = modal(`<h2>🎨 ${cur ? 'Edit room' : 'Design a room'}</h2>
      <iframe class="pv" id="pv" title="Room preview"></iframe>
      <label for="rmN">Name</label><input type="text" id="rmN" value="${esc(r.n)}">
      <div class="row2"><div><label for="rmStyle">Style</label><select id="rmStyle"><option value="indoor">🏠 Indoor</option><option value="outdoor">🌳 Outdoor (sky follows the time of day)</option><option value="night">🌙 Night sky</option></select></div>
        <div id="rmWallBox"><label for="rmWalls">Wallpaper</label><select id="rmWalls">${Object.entries(WALLS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div>
        <div id="rmGroundBox"><label for="rmGround">Ground</label><select id="rmGround">${Object.entries(GROUNDS).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></div></div>
      <label id="rmWinBox" style="display:flex;gap:6px;align-items:center;color:var(--ink)"><input type="checkbox" id="rmWin"> Window</label>
      <div class="cols3">${color('rmWall', 'Wall / sky', r.wall)}${color('rmStripe', 'Pattern', r.stripe)}${color('rmFloor', 'Floor / ground', r.floor)}${color('rmLine', 'Floor lines', r.line)}${color('rmRug', 'Rug', r.rug || '#f4b2a8')}</div>
      <label>This room is… <span class="muted">(pets that don't like it get grumpy here)</span></label>
      <div class="props traits" id="rmTraits">${TRAITS.map((t) => `<label><input type="checkbox" value="${t}" ${(r.traits || (r.walls === 'night' ? ['dark'] : [])).includes(t) ? 'checked' : ''}> ${TRAIT_E[t] || ''} ${adj(t)}</label>`).join('')}</div>
      <label>Things in the room</label><div class="props" id="rmProps">${PROPS.map((p) => `<label><input type="checkbox" value="${p}" ${(r.props || []).includes(p) ? 'checked' : ''}> ${p}</label>`).join('')}</div>
      <div class="btns"><button class="btn primary sm" id="rmGo">${cur ? 'Save room' : 'Add room and use it'}</button><button class="btn sm" id="rmX">Cancel</button></div>`);
    m.querySelector('#rmStyle').value = style;
    m.querySelector('#rmWalls').value = WALLS[r.walls] ? r.walls : 'stripes';
    m.querySelector('#rmGround').value = r.ground || 'grass';
    m.querySelector('#rmWin').checked = !!r.window;
    const pv = preview(m.querySelector('#pv'));
    const read = () => {
      const st = m.querySelector('#rmStyle').value, v = (id) => m.querySelector(`#${id}`).value;
      const out = { n: v('rmN').trim() || 'My room', wall: v('rmWall'), stripe: v('rmStripe'), floor: v('rmFloor'), line: v('rmLine'), rug: v('rmRug'),
        props: [...m.querySelectorAll('#rmProps input:checked')].map((x) => x.value),
        traits: [...m.querySelectorAll('#rmTraits input:checked')].map((x) => x.value) };
      if (st === 'indoor') { out.walls = v('rmWalls'); if (m.querySelector('#rmWin').checked) out.window = true; }
      else { out.walls = st === 'night' ? 'night' : 'sky'; out.ground = v('rmGround'); }
      m.querySelector('#rmWallBox').hidden = st !== 'indoor'; m.querySelector('#rmWinBox').hidden = st !== 'indoor'; m.querySelector('#rmGroundBox').hidden = st === 'indoor';
      return out;
    };
    const show = () => pv.send(previewData({ theme: read() }));
    m.querySelectorAll('input, select').forEach((el) => { el.addEventListener('input', show); el.addEventListener('change', show); });
    show();
    m.querySelector('#rmX').onclick = () => m.remove();
    m.querySelector('#rmGo').onclick = () => {
      const room = read();
      const k = key || uniq(slug(room.n), (x) => ROOMS.some((q) => q.k === x));
      pets.rooms = pets.rooms || {};
      pets.rooms[k] = room;
      const i = ROOMS.findIndex((q) => q.k === k);
      if (i >= 0) ROOMS[i] = { k, n: room.n, custom: true }; else ROOMS.push({ k, n: room.n, custom: true });
      S().habitat = k; markJson(); fillPetForm(); m.remove();
    };
  }

  function modal(html) { const m = document.createElement('div'); m.className = 'modal'; m.innerHTML = `<div class="box">${html}</div>`; document.body.appendChild(m); return m; }
  let flashT = 0;
  function flash(t) { $('saveMsg').textContent = t; clearTimeout(flashT); flashT = setTimeout(() => { $('saveMsg').textContent = 'Saving publishes to GitHub; the game updates about a minute later.'; }, 2500); }

  // ---------- missing animations (empty rows fall back to idle in the game) ----------
  function computeMissing(k) {
    const s = pets.species[k], normal = Object.values(s.coats).find((c) => c.kind === 'normal');
    if (!normal || !sheets[normal.file]) return;
    const d = ctx2(sheets[normal.file]).getImageData(0, 0, sheets[normal.file].width, sheets[normal.file].height).data, w = sheets[normal.file].width;
    const miss = [];
    for (const [name, a] of Object.entries(pets.animations)) {
      let any = false;
      for (let y = a.row * FH; y < (a.row + 1) * FH && !any; y++) for (let x = 0; x < a.frames * FW; x++) if (d[(y * w + x) * 4 + 3]) { any = true; break; }
      if (!any) miss.push(name);
    }
    if (miss.length) s.missing = miss; else delete s.missing;
  }

  // ---------- changes, download, GitHub ----------
  function renderChanges() {
    const list = [...dirtyFiles].map((f) => `🖼️ ${f}`).concat([...deletedFiles].map((f) => `🗑️ ${f}`));
    if (jsonDirty) list.push('📄 pet details (pets.json)');
    $('changes').innerHTML = list.length ? list.map(esc).join('<br>') : 'No changes yet.';
  }
  const token = () => localStorage.getItem(TOKEN_KEY) || '';
  async function gh(path, opts = {}) {
    const r = await fetch(`https://api.github.com/repos/${GH.owner}/${GH.repo}${path}`, {
      ...opts, headers: { Authorization: `Bearer ${token()}`, Accept: 'application/vnd.github+json', ...(opts.body ? { 'Content-Type': 'application/json' } : {}) },
    });
    if (!r.ok) throw new Error(`GitHub said ${r.status}: ${(await r.text()).slice(0, 160)}`);
    return r.json();
  }
  function b64ToBytes(b64) { const s = atob(b64.replace(/\s/g, '')); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  function bytesToB64(u) { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  const textB64 = (t) => bytesToB64(new TextEncoder().encode(t));
  const pngB64 = (file) => sheets[file].toDataURL('image/png').split(',')[1];
  function cleanJson() {
    for (const k of Object.keys(pets.species)) if (pets.species[k].edited || pets.species[k].custom) computeMissing(k);
    return JSON.stringify(pets, null, 1) + '\n';
  }
  // keep the game's offline list in step: every sprite listed, and a new version so phones refresh
  function updateSw(src) {   // new version so phones fetch the new pet list; sprites cache themselves on first use
    return src.replace(/const VERSION = '[^']*';/, `const VERSION = 'puffling-play-e${Date.now().toString(36)}';`);
  }


  $('ghBtn').onclick = () => {
    const m = modal(`<h2>🔗 Connect GitHub</h2>
      <p class="muted">Saving publishes your changes straight to the game. Make a <strong>fine-grained personal access token</strong> on GitHub (Settings → Developer settings → Fine-grained tokens) with access to only the <strong>${GH.owner}/${GH.repo}</strong> repository and <strong>Contents: Read and write</strong>. It's stored only in this browser.</p>
      <label for="tok">Token</label><input type="text" id="tok" value="${token() ? '••••••••' : ''}" placeholder="github_pat_…" autocomplete="off">
      <div class="btns"><button class="btn primary sm" id="tokSave">Save</button><button class="btn sm" id="tokForget">Forget token</button><button class="btn sm" id="tokClose">Close</button></div>`);
    m.querySelector('#tokSave').onclick = async () => {
      const v = m.querySelector('#tok').value.trim();
      if (v && !v.startsWith('•')) localStorage.setItem(TOKEN_KEY, v);
      try { await gh(''); flash('Connected to GitHub ✓'); m.remove(); $('ghBtn').textContent = '🔗 GitHub ✓'; } catch (e) { alert(`That token didn't work. ${e.message}`); }
    };
    m.querySelector('#tokForget').onclick = () => { localStorage.removeItem(TOKEN_KEY); $('ghBtn').textContent = '🔗 GitHub'; m.remove(); };
    m.querySelector('#tokClose').onclick = () => m.remove();
  };

  $('save').onclick = async () => {
    if (!dirtyFiles.size && !deletedFiles.size && !jsonDirty) return flash('Nothing to save yet.');
    if (!token()) return $('ghBtn').onclick();
    const btn = $('save'); btn.disabled = true; flash('Saving…');
    try {
      const ref = await gh(`/git/ref/heads/${GH.branch}`), head = ref.object.sha;
      const commit = await gh(`/git/commits/${head}`);
      const sw = await gh(`/contents/play/sw.js?ref=${head}`);
      const files = [];
      for (const f of dirtyFiles) if (!deletedFiles.has(f)) files.push({ path: `play/pets/${f}`, b64: pngB64(f) });
      files.push({ path: 'play/pets/pets.json', b64: textB64(cleanJson()) });
      files.push({ path: 'play/sw.js', b64: textB64(updateSw(new TextDecoder().decode(b64ToBytes(sw.content)))) });
      const tree = [];
      for (const f of files) {
        const blob = await gh('/git/blobs', { method: 'POST', body: JSON.stringify({ content: f.b64, encoding: 'base64' }) });
        tree.push({ path: f.path, mode: '100644', type: 'blob', sha: blob.sha });
      }
      for (const f of deletedFiles) tree.push({ path: `play/pets/${f}`, mode: '100644', type: 'blob', sha: null });
      const t = await gh('/git/trees', { method: 'POST', body: JSON.stringify({ base_tree: commit.tree.sha, tree }) });
      const names = Object.values(pets.species).filter((s) => s.edited).map((s) => s.name).slice(0, 4).join(', ') || 'pets';
      const c = await gh('/git/commits', { method: 'POST', body: JSON.stringify({ message: `Pet editor: update ${names}`, tree: t.sha, parents: [head] }) });
      await gh(`/git/refs/heads/${GH.branch}`, { method: 'PATCH', body: JSON.stringify({ sha: c.sha }) });
      dirtyFiles.clear(); deletedFiles.clear(); jsonDirty = false; renderChanges();
      flash('Saved! ✓ The game updates in about a minute.');
    } catch (e) {
      alert(`Couldn't save. ${e.message}`); flash('Not saved.');
    } finally { btn.disabled = false; }
  };

  $('download').onclick = () => {
    const dl = (name, href) => { const a = document.createElement('a'); a.href = href; a.download = name; a.click(); };
    for (const f of dirtyFiles) if (!deletedFiles.has(f)) dl(f, sheets[f].toDataURL('image/png'));
    if (jsonDirty) dl('pets.json', URL.createObjectURL(new Blob([cleanJson()], { type: 'application/json' })));
  };
  addEventListener('beforeunload', (e) => { if (dirtyFiles.size || jsonDirty) { e.preventDefault(); e.returnValue = ''; } });

  // ---------- start ----------
  (async () => {
    if (!(await adminOk())) { $('gate').hidden = false; return; }
    $('ed').hidden = false;
    if (token()) $('ghBtn').textContent = '🔗 GitHub ✓';
    await loadGameLists();
    await loadPets();
    mergeCustom();
    fillAnimSelects();
    sp = Object.keys(pets.species)[0]; fillSpecies();
    await selectSpecies(sp);
    requestAnimationFrame(previewLoop);
  })();
})();
