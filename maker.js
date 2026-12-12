/* The pet maker: draw a 32×32 pet, preview it moving, and get a pet code for Puffling. Nothing leaves the device. */
(function () {
  'use strict';
  const PC = window.PufflingCustom, N = 32, CELL = 16, SAVE = 'puffling.maker.v1';
  const $ = (id) => document.getElementById(id);
  const board = $('board'), bx = board.getContext('2d');
  let pal = PC.PALETTE.slice(), px = new Uint8Array(N * N), cur = 4, tool = 'draw', mirror = true;
  const undo = [];
  let atlas = null, sheetsByCoat = {}, stage = 'adult', move = 'idle', dirty = true;

  // ---------- saving the drawing on this device ----------
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (s && s.px && s.px.length === N * N) { px = Uint8Array.from(s.px); pal = s.pal && s.pal.length === 15 ? s.pal : pal; $('name').value = s.name || ''; return s; }
    } catch { /* fresh start */ }
    start('ears');
    return null;
  }
  let saveT = 0;
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { localStorage.setItem(SAVE, JSON.stringify({ px: Array.from(px), pal, name: $('name').value, food: $('food').value, home: $('home').value })); } catch { /* storage full or off */ } }, 300);
  }

  // ---------- drawing ----------
  function drawBoard() {
    bx.clearRect(0, 0, board.width, board.height);
    for (let i = 0; i < N * N; i++) if (px[i]) { bx.fillStyle = pal[px[i] - 1]; bx.fillRect((i % N) * CELL, Math.floor(i / N) * CELL, CELL, CELL); }
    bx.strokeStyle = 'rgba(66,38,58,.08)'; bx.lineWidth = 1; bx.beginPath();
    for (let k = 1; k < N; k++) { bx.moveTo(k * CELL + 0.5, 0); bx.lineTo(k * CELL + 0.5, board.height); bx.moveTo(0, k * CELL + 0.5); bx.lineTo(board.width, k * CELL + 0.5); }
    bx.stroke();
    if (mirror) { bx.strokeStyle = 'rgba(255,143,107,.55)'; bx.setLineDash([6, 6]); bx.beginPath(); bx.moveTo(256, 0); bx.lineTo(256, 512); bx.stroke(); bx.setLineDash([]); }
  }
  const snapshot = () => { undo.push(px.slice()); if (undo.length > 40) undo.shift(); };
  function setCell(x, y, v) {
    if (x < 0 || y < 0 || x >= N || y >= N) return;
    px[y * N + x] = v;
    if (mirror) px[y * N + (N - 1 - x)] = v;
  }
  function flood(x, y, v) {
    const from = px[y * N + x];
    if (from === v) return;
    const st = [[x, y]];
    while (st.length) {
      const [a, b] = st.pop();
      if (a < 0 || b < 0 || a >= N || b >= N || px[b * N + a] !== from) continue;
      px[b * N + a] = v;
      st.push([a + 1, b], [a - 1, b], [a, b + 1], [a, b - 1]);
    }
  }
  function fill(x, y, v) {
    const from = px[y * N + x];
    flood(x, y, v);
    if (mirror && px[y * N + (N - 1 - x)] === from) flood(N - 1 - x, y, v);
  }
  const cellAt = (e) => { const r = board.getBoundingClientRect(); return [Math.floor((e.clientX - r.left) / r.width * N), Math.floor((e.clientY - r.top) / r.height * N)]; };
  let last = null;
  board.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    try { board.setPointerCapture(e.pointerId); } catch { /* old browsers */ }
    snapshot();
    const [x, y] = cellAt(e);
    if (tool === 'fill') { fill(x, y, cur); changed(); return; }
    last = [x, y]; setCell(x, y, tool === 'erase' ? 0 : cur); changed();
  });
  board.addEventListener('pointermove', (e) => {
    if (!last) return;
    const [x, y] = cellAt(e), [x0, y0] = last, steps = Math.max(Math.abs(x - x0), Math.abs(y - y0));
    for (let k = 1; k <= steps; k++) setCell(Math.round(x0 + (x - x0) * k / steps), Math.round(y0 + (y - y0) * k / steps), tool === 'erase' ? 0 : cur);
    last = [x, y]; changed();
  });
  const stop = () => { last = null; };
  board.addEventListener('pointerup', stop); board.addEventListener('pointercancel', stop);

  function changed() { drawBoard(); dirty = true; persist(); $('out').hidden = true; }

  // ---------- starting shapes (outlined, with a face) ----------
  function start(kind) {
    px = new Uint8Array(N * N);
    const mask = new Uint8Array(N * N), inE = (x, y, cx, cy, rx, ry) => ((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 <= 1;
    const tri = (x, y, ax, ay, bx2, by, cx, cy) => { const s = (p1x, p1y, p2x, p2y, p3x, p3y) => (p1x - p3x) * (p2y - p3y) - (p2x - p3x) * (p1y - p3y); const d1 = s(x + 0.5, y + 0.5, ax, ay, bx2, by), d2 = s(x + 0.5, y + 0.5, bx2, by, cx, cy), d3 = s(x + 0.5, y + 0.5, cx, cy, ax, ay); return !((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)); };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let m = inE(x, y, 16, 20, 10.5, 9.5);
      if (kind === 'ears') m = m || tri(x, y, 7, 14, 9, 4, 14, 12) || tri(x, y, 25, 14, 23, 4, 18, 12);
      if (kind === 'bunny') m = m || inE(x, y, 11.5, 7, 2.6, 7) || inE(x, y, 20.5, 7, 2.6, 7);
      if (kind === 'bird') m = inE(x, y, 16, 20, 10, 9.5) || inE(x, y, 16, 9.5, 1.4, 2.5);
      mask[y * N + x] = m ? 1 : 0;
    }
    const body = kind === 'bird' ? 10 : kind === 'bunny' ? 2 : 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!mask[y * N + x]) continue;
      const edge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !mask[(y + b) * N + x + a] || x + a < 0 || x + a >= N || y + b < 0 || y + b >= N);
      px[y * N + x] = edge ? 1 : body;
    }
    // inner ears, face
    if (kind === 'ears') for (const [x, y] of [[10, 8], [10, 9], [11, 10], [21, 8], [21, 9], [20, 10]]) px[y * N + x] = 6;
    if (kind === 'bunny') for (let y = 3; y < 12; y++) { px[y * N + 11] = 6; px[y * N + 20] = 6; }
    for (const [x, y] of [[12, 18], [12, 19], [19, 18], [19, 19]]) px[y * N + x] = 1;
    px[18 * N + 12] = 2; px[18 * N + 19] = 2;
    for (const [x, y] of [[10, 22], [11, 22], [20, 22], [21, 22]]) px[y * N + x] = 6;
    if (kind === 'bird') { for (const [x, y] of [[15, 21], [16, 21], [15, 22], [16, 22]]) px[y * N + x] = 7; for (let y = 20; y < 26; y++) { px[y * N + 7] = 1; px[y * N + 24] = 1; } }
    else { px[22 * N + 15] = 1; px[22 * N + 16] = 1; }
    $('name').value = $('name').value || ({ blob: 'Bubble Blob', ears: 'Fuzzy Cat', bird: 'Puff Bird', bunny: 'Hop Bun' })[kind];
  }

  // ---------- palette ----------
  function drawPal() {
    $('pal').innerHTML = pal.map((c, i) => `<button class="sw ${cur === i + 1 ? 'on' : ''}" data-c="${i + 1}" style="background:${c}" aria-label="Color ${i + 1}"></button>`).join('');
    $('pal').querySelectorAll('[data-c]').forEach((b) => { b.onclick = () => { cur = +b.dataset.c; if (tool !== 'fill') setTool('draw'); $('pick').value = pal[cur - 1]; drawPal(); }; });
  }
  $('pick').oninput = () => { pal[cur - 1] = $('pick').value; drawPal(); changed(); };
  function setTool(t) { tool = t; document.querySelectorAll('[data-tool]').forEach((b) => b.classList.toggle('on', b.dataset.tool === t)); }
  document.querySelectorAll('[data-tool]').forEach((b) => { b.onclick = () => setTool(b.dataset.tool); });
  $('mirror').onclick = () => { mirror = !mirror; $('mirror').classList.toggle('on', mirror); drawBoard(); };
  $('undo').onclick = () => { if (undo.length) { px = undo.pop(); changed(); } };
  $('clear').onclick = () => { if (confirm('Clear the whole drawing?')) { snapshot(); px = new Uint8Array(N * N); changed(); } };
  document.querySelectorAll('[data-start]').forEach((b) => { b.onclick = () => { if (px.some((v) => v) && !confirm('Start over with this shape?')) return; snapshot(); start(b.dataset.start); changed(); }; });

  // ---------- choices ----------
  $('food').innerHTML = PC.FOOD_CHOICES.map((k) => `<option value="${k}">${PC.FOOD_LABELS[k] || k}</option>`).join('');
  $('home').innerHTML = PC.HOME_CHOICES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  for (const id of ['name', 'food', 'home']) $(id).addEventListener('input', () => { dirty = true; persist(); $('out').hidden = true; });

  const design = () => ({ name: $('name').value.trim() || 'My pet', food: $('food').value, home: $('home').value, pal, px });

  // ---------- live preview ----------
  const pv = $('preview'), pvx = pv.getContext('2d');
  function rebuild() {
    if (!atlas || !px.some((v) => v)) return;
    const d = design();
    sheetsByCoat = {};
    for (const c of PC.COATS) sheetsByCoat[c.key] = PC.buildSheet(d, c, atlas.animations, atlas.columns, atlas.rows);
    $('coats').innerHTML = PC.COATS.map((c) => `<div><canvas width="32" height="32" data-coat="${c.key}"></canvas><br>${c.name}</div>`).join('');
    $('coats').querySelectorAll('[data-coat]').forEach((cv) => { const a = atlas.animations.adult_happy; cv.getContext('2d').drawImage(sheetsByCoat[cv.dataset.coat], 0, a.row * 32, 32, 32, 0, 0, 32, 32); });
  }
  function frameLoop(t) {
    if (dirty) { dirty = false; rebuild(); }
    pvx.clearRect(0, 0, 32, 32);
    const name = move === 'egg' ? (Math.floor(t / 3000) % 2 ? 'egg_hatch' : 'egg_idle') : `${stage}_${move}`;
    const a = atlas && atlas.animations[name], sh = sheetsByCoat.original;
    if (a && sh) {
      let f = Math.floor(t / 1000 * a.fps);
      f = a.loop ? f % a.frames : Math.min(f % (a.frames + 3), a.frames - 1);
      pvx.drawImage(sh, f * 32, a.row * 32, 32, 32, 0, 0, 32, 32);
    }
    requestAnimationFrame(frameLoop);
  }
  const segPick = (id, attr, fn) => document.querySelectorAll(`#${id} [data-${attr}]`).forEach((b) => { b.onclick = () => { document.querySelectorAll(`#${id} [data-${attr}]`).forEach((x) => x.classList.toggle('on', x === b)); fn(b.dataset[attr]); }; });
  segPick('stages', 'stage', (v) => { stage = v; });
  segPick('moves', 'move', (v) => { move = v; });

  // ---------- the code ----------
  $('make').onclick = () => {
    if (!px.some((v) => v)) return alert('Draw your pet first!');
    const code = PC.encode(design()), link = `${new URL('play/', location.href).href}#pet=${code}`;
    $('codebox').textContent = code;
    $('open').href = `play/#pet=${code}`;
    const qr = window.qrcode(0, 'L'); qr.addData(link); qr.make();
    const n = qr.getModuleCount(), q = 4, size = n + q * 2, cv = $('qr'), cx = cv.getContext('2d');
    cv.width = size; cv.height = size; cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size); cx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cx.fillRect(c + q, r + q, 1, 1);
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(code); $('copy').textContent = '✓ Copied!'; setTimeout(() => { $('copy').textContent = '📋 Copy code'; }, 1500); } catch { prompt('Copy your pet code:', code); } };
    $('out').hidden = false;
    $('out').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const saved = load();
  if (saved) { if (saved.food) $('food').value = saved.food; if (saved.home) $('home').value = saved.home; }
  drawPal(); drawBoard();
  fetch('play/pets/pets.json').then((r) => r.json()).then((j) => { atlas = j; dirty = true; });
  requestAnimationFrame(frameLoop);
})();
