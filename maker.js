/* The pet maker: draw a 32×32 pet, preview it moving, and get a pet code for Puffling. Nothing leaves the device. */
(function () {
  'use strict';
  const PC = window.PufflingCustom, N = 32, CELL = 16, SAVE = 'puffling.maker.v1';
  const $ = (id) => document.getElementById(id);
  const board = $('board'), bx = board.getContext('2d');
  let pal = PC.PALETTE.slice(), px = new Uint8Array(N * N), cur = 4, tool = 'draw', mirror = true;
  const undo = [];
  let atlas = null, sheetsByCoat = {}, stage = 'adult', pcoat = 'original', move = 'idle', dirty = true;
  // Hand-edited pictures for the baby and teen stages and each coat (see custom.js). `px`/`pal` are whatever the board shows:
  // the main drawing when variant is 'adult', otherwise that stage's or coat's own picture (the main drawing waits in mainSave).
  let over = {}, variant = 'adult', mainSave = null;
  const mainImg = () => (variant === 'adult' ? { px, pal } : mainSave);
  const padPal = (p) => p.concat(PC.PALETTE.slice(p.length));

  // ---------- saving the drawing on this device ----------
  function load() {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE) || 'null');
      if (s && s.px && s.px.length === N * N) {
        px = Uint8Array.from(s.px); pal = s.pal && s.pal.length === 15 ? s.pal : pal; $('name').value = s.name || '';
        for (const [k, o] of Object.entries(s.over || {})) if (PC.SLOTS.includes(k) && o && o.px && o.px.length === N * N && Array.isArray(o.pal) && o.pal.length <= 15) over[k] = { px: Uint8Array.from(o.px), pal: padPal(o.pal) };
        return s;
      }
    } catch { /* fresh start */ }
    start('ears');
    return null;
  }
  let saveT = 0;
  function persist() {
    clearTimeout(saveT);
    saveT = setTimeout(() => { try { const m = mainImg(), ov = {}; for (const [k, o] of Object.entries(over)) ov[k] = { px: Array.from(o.px), pal: o.pal }; localStorage.setItem(SAVE, JSON.stringify({ px: Array.from(m.px), pal: m.pal, over: ov, name: $('name').value, food: $('food').value, home: $('home').value })); } catch { /* storage full or off */ } }, 300);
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

  function changed() {
    if (variant !== 'adult') over[variant] = { px: px.slice(), pal: pal.slice() };
    drawBoard(); dirty = true; persist(); $('out').hidden = true; showVar();
  }

  // ---------- editing a stage or coat picture ----------
  const VAR_NAMES = { baby: 'Baby', teen: 'Teen', blueberry: 'Blueberry coat', strawberry: 'Rosy coat', lemon: 'Sunny coat', starry: 'Starry coat' };
  function showVar() {
    $('varbar').hidden = variant === 'adult';
    if (variant !== 'adult') { $('varname').textContent = VAR_NAMES[variant]; $('varReset').hidden = !over[variant]; }
    document.querySelectorAll('#stages [data-stage]').forEach((b) => b.classList.toggle('edited', !!over[b.dataset.stage]));
    document.querySelectorAll('#coats [data-pick]').forEach((b) => { b.classList.toggle('edited', !!over[b.dataset.pick]); b.classList.toggle('on', b.dataset.pick === pcoat); });
  }
  // put the automatic (or hand-edited) picture for this stage or coat on the board
  function loadVariant(k) {
    const img = over[k] || PC.variantImage({ pal: mainSave.pal, px: mainSave.px }, k) || { px: new Uint8Array(N * N), pal: [] };
    px = Uint8Array.from(img.px); pal = padPal(img.pal.slice());
  }
  function selectVariant(k) {
    if (k === variant) return;
    if (variant === 'adult') mainSave = { px, pal };
    variant = k; undo.length = 0;
    if (k === 'adult') { px = mainSave.px; pal = mainSave.pal; } else loadVariant(k);
    $('pick').value = pal[cur - 1]; drawPal(); drawBoard(); showVar();
  }
  function goAdult() {
    stage = 'adult'; pcoat = 'original';
    document.querySelectorAll('#stages [data-stage]').forEach((b) => b.classList.toggle('on', b.dataset.stage === 'adult'));
    selectVariant('adult'); showVar();
  }
  $('varReset').onclick = () => { if (!over[variant] || !confirm('Go back to the automatic picture?')) return; delete over[variant]; loadVariant(variant); undo.length = 0; drawBoard(); dirty = true; persist(); $('out').hidden = true; showVar(); };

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
  document.querySelectorAll('[data-start]').forEach((b) => { b.onclick = () => { goAdult(); if (px.some((v) => v) && !confirm('Start over with this shape?')) return; snapshot(); start(b.dataset.start); changed(); }; });

  // ---------- from a photo ----------
  // Photo -> 32x32 pixel pet, all in the browser: crop to a square, shrink, cut out the background (flood fill from the edges),
  // squeeze the colors down to the 15-color paint box with k-means, optionally mirror it and add an outline.
  let photoBmp = null;
  const hex = (c) => '#' + c.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  function photoToPixels() {
    if (!photoBmp) return;
    goAdult();
    const zoom = +$('pZoom').value, bgT = +$('pBg').value, K = +$('pCols').value, S = 128, B = S / N;
    // 1. center-crop to a square (then zoom in on the middle), draw at 128x128, average down to 32x32
    const cv = document.createElement('canvas'); cv.width = cv.height = S;
    const cx = cv.getContext('2d', { willReadFrequently: true }), side = Math.min(photoBmp.width, photoBmp.height) / zoom;
    cx.imageSmoothingQuality = 'high';
    cx.drawImage(photoBmp, (photoBmp.width - side) / 2, (photoBmp.height - side) / 2, side, side, 0, 0, S, S);
    const big = cx.getImageData(0, 0, S, S).data, rgb = [];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let r = 0, g = 0, b = 0;
      for (let v = 0; v < B; v++) for (let u = 0; u < B; u++) { const i = ((y * B + v) * S + x * B + u) * 4; r += big[i]; g += big[i + 1]; b += big[i + 2]; }
      rgb.push([r / (B * B), g / (B * B), b / (B * B)]);
    }
    // 2. background: median color of the border cells, then flood in from the edges while colors stay close to it
    const keep = new Uint8Array(N * N).fill(1);
    if (bgT > 0) {
      const edge = []; for (let k = 0; k < N; k++) edge.push(rgb[k], rgb[(N - 1) * N + k], rgb[k * N], rgb[k * N + N - 1]);
      const med = [0, 1, 2].map((c) => edge.map((p) => p[c]).sort((a, b) => a - b)[edge.length >> 1]), lim = bgT * bgT;
      const st = []; for (let k = 0; k < N; k++) st.push(k, (N - 1) * N + k, k * N, k * N + N - 1);
      while (st.length) {
        const i = st.pop();
        if (!keep[i] || d2(rgb[i], med) > lim) continue;
        keep[i] = 0;
        const x = i % N, y = (i / N) | 0;
        if (x > 0) st.push(i - 1); if (x < N - 1) st.push(i + 1); if (y > 0) st.push(i - N); if (y < N - 1) st.push(i + N);
      }
      // drop stray specks: keep only the biggest blob
      const lab = new Int16Array(N * N).fill(-1); let best = -1, bestN = 0, n = 0;
      for (let s = 0; s < N * N; s++) {
        if (!keep[s] || lab[s] >= 0) continue;
        let cnt = 0; const q = [s]; lab[s] = n;
        while (q.length) {
          const i = q.pop(); cnt++;
          const x = i % N, y = (i / N) | 0;
          for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + a, yy = y + b; if (xx < 0 || yy < 0 || xx >= N || yy >= N) continue; const j = yy * N + xx; if (keep[j] && lab[j] < 0) { lab[j] = n; q.push(j); } }
        }
        if (cnt > bestN) { bestN = cnt; best = n; } n++;
      }
      for (let i = 0; i < N * N; i++) if (keep[i] && lab[i] !== best) keep[i] = 0;
    }
    // 3. optional mirror (left half copied onto the right)
    if ($('pSym').checked) for (let y = 0; y < N; y++) for (let x = 0; x < N / 2; x++) { const a = y * N + x, b = y * N + N - 1 - x; rgb[b] = rgb[a]; keep[b] = keep[a]; }
    // 4. k-means on the pet's pixels (farthest-point start, so the same photo always gives the same pet)
    const idx = []; for (let i = 0; i < N * N; i++) if (keep[i]) idx.push(i);
    if (!idx.length) { alert('Hmm, nothing was left of the picture. Try lowering "Remove background".'); return; }
    const k = Math.min(K, idx.length), mean = [0, 1, 2].map((c) => idx.reduce((s, i) => s + rgb[i][c], 0) / idx.length);
    let cen = [rgb[idx.reduce((m, i) => (d2(rgb[i], mean) < d2(rgb[m], mean) ? i : m), idx[0])].slice()];
    while (cen.length < k) cen.push(rgb[idx.reduce((m, i) => (Math.min(...cen.map((c) => d2(rgb[i], c))) > Math.min(...cen.map((c) => d2(rgb[m], c))) ? i : m), idx[0])].slice());
    const asg = new Map();
    for (let it = 0; it < 10; it++) {
      const sum = cen.map(() => [0, 0, 0, 0]);
      for (const i of idx) { let bi = 0, bd = Infinity; cen.forEach((c, ci) => { const d = d2(rgb[i], c); if (d < bd) { bd = d; bi = ci; } }); asg.set(i, bi); const s = sum[bi]; s[0] += rgb[i][0]; s[1] += rgb[i][1]; s[2] += rgb[i][2]; s[3]++; }
      cen = cen.map((c, ci) => (sum[ci][3] ? [sum[ci][0] / sum[ci][3], sum[ci][1] / sum[ci][3], sum[ci][2] / sum[ci][3]] : c));
    }
    // 5. build the picture: palette slot 1 is the outline, the rest are the pet's colors, darkest first
    const order = cen.map((c, ci) => [ci, c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11]).sort((a, b) => a[1] - b[1]).map((o) => o[0]);
    const slot = new Map(order.map((ci, n) => [ci, n + 2])), np = PC.PALETTE.slice();
    np[0] = PC.PALETTE[0]; order.forEach((ci, n) => { np[n + 1] = hex(cen[ci]); });
    const out = new Uint8Array(N * N);
    for (const i of idx) out[i] = slot.get(asg.get(i));
    if ($('pOutline').checked) {
      const solid = (x, y) => x >= 0 && y >= 0 && x < N && y < N && keep[y * N + x];
      for (const i of idx) { const x = i % N, y = (i / N) | 0; if (!(solid(x + 1, y) && solid(x - 1, y) && solid(x, y + 1) && solid(x, y - 1))) out[i] = 1; }
    }
    pal = np; px = out; cur = Math.min(cur, 15);
    if (!$('name').value) $('name').value = 'My pet';
    drawPal(); changed();
  }
  async function loadPhoto(file) {
    if (!file) return;
    goAdult();
    if (px.some((v) => v) && !confirm('Replace your drawing with this photo?')) return;
    try { photoBmp = await createImageBitmap(file); }
    catch { photoBmp = await new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = no; im.src = URL.createObjectURL(file); }).catch(() => null); }
    if (!photoBmp) return alert('Sorry, that picture would not open. Try a JPG or PNG.');
    snapshot(); $('photoOpts').hidden = false; photoToPixels();
  }
  $('photo').onchange = (e) => { loadPhoto(e.target.files[0]); e.target.value = ''; };
  for (const id of ['pZoom', 'pBg', 'pCols']) $(id).addEventListener('input', photoToPixels);
  for (const id of ['pOutline', 'pSym']) $(id).addEventListener('change', photoToPixels);

  // ---------- choices ----------
  $('food').innerHTML = PC.FOOD_CHOICES.map((k) => `<option value="${k}">${PC.FOOD_LABELS[k] || k}</option>`).join('');
  $('home').innerHTML = PC.HOME_CHOICES.map(([k, n]) => `<option value="${k}">${n}</option>`).join('');
  for (const id of ['name', 'food', 'home']) $(id).addEventListener('input', () => { dirty = true; persist(); $('out').hidden = true; });

  const design = () => {
    const m = mainImg(), o = {};
    for (const k of PC.SLOTS) if (over[k] && over[k].px.some((v) => v)) o[k] = over[k];
    return { name: $('name').value.trim() || 'My pet', food: $('food').value, home: $('home').value, pal: m.pal, px: m.px, over: o };
  };

  // ---------- live preview ----------
  const pv = $('preview'), pvx = pv.getContext('2d');
  function rebuild() {
    if (!atlas || !mainImg().px.some((v) => v)) return;
    const d = design();
    sheetsByCoat = {};
    for (const c of PC.COATS) sheetsByCoat[c.key] = PC.buildSheet(d, c, atlas.animations, atlas.columns, atlas.rows);
    $('coats').innerHTML = PC.COATS.map((c) => `<div class="cthumb" data-pick="${c.key}" role="button" tabindex="0"><canvas width="32" height="32" data-coat="${c.key}"></canvas><br>${c.name}</div>`).join('');
    showVar();
    $('coats').querySelectorAll('[data-coat]').forEach((cv) => { const a = atlas.animations.adult_happy; cv.getContext('2d').drawImage(sheetsByCoat[cv.dataset.coat], 0, a.row * 32, 32, 32, 0, 0, 32, 32); });
  }
  function frameLoop(t) {
    if (dirty) { dirty = false; rebuild(); }
    pvx.clearRect(0, 0, 32, 32);
    const name = move === 'egg' ? (Math.floor(t / 3000) % 2 ? 'egg_hatch' : 'egg_idle') : `${stage}_${move}`;
    const a = atlas && atlas.animations[name], sh = sheetsByCoat[pcoat] || sheetsByCoat.original;
    if (a && sh) {
      let f = Math.floor(t / 1000 * a.fps);
      f = a.loop ? f % a.frames : Math.min(f % (a.frames + 3), a.frames - 1);
      pvx.drawImage(sh, f * 32, a.row * 32, 32, 32, 0, 0, 32, 32);
    }
    requestAnimationFrame(frameLoop);
  }
  const segPick = (id, attr, fn) => document.querySelectorAll(`#${id} [data-${attr}]`).forEach((b) => { b.onclick = () => { document.querySelectorAll(`#${id} [data-${attr}]`).forEach((x) => x.classList.toggle('on', x === b)); fn(b.dataset[attr]); }; });
  const toBoard = () => $('varbar').scrollIntoView({ behavior: 'smooth', block: 'start' });
  segPick('stages', 'stage', (v) => { stage = v; pcoat = 'original'; selectVariant(v); showVar(); if (v !== 'adult') toBoard(); });
  const pickCoat = (k) => {
    pcoat = k; stage = 'adult';
    document.querySelectorAll('#stages [data-stage]').forEach((b) => b.classList.toggle('on', b.dataset.stage === 'adult'));
    selectVariant(k === 'original' ? 'adult' : k); showVar(); if (k !== 'original') toBoard();
  };
  $('coats').addEventListener('click', (e) => { const t = e.target.closest('[data-pick]'); if (t) pickCoat(t.dataset.pick); });
  $('coats').addEventListener('keydown', (e) => { const t = e.target.closest('[data-pick]'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pickCoat(t.dataset.pick); } });
  segPick('moves', 'move', (v) => { move = v; });

  // ---------- the code ----------
  $('make').onclick = () => {
    if (!px.some((v) => v)) return alert('Draw your pet first!');
    const { code, dropped } = PC.encodeFull(design()), link = `${new URL('play/', location.href).href}#pet=${code}`;
    $('codebox').textContent = code;
    $('open').href = `play/#pet=${code}`;
    const cv = $('qr'); cv.hidden = false;
    try {
      const qr = window.qrcode(0, 'L'); qr.addData(link); qr.make();
      const n = qr.getModuleCount(), q = 4, size = n + q * 2, cx = cv.getContext('2d');
      cv.width = size; cv.height = size; cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size); cx.fillStyle = '#000';
      for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cx.fillRect(c + q, r + q, 1, 1);
    } catch { cv.hidden = true; }
    $('note').hidden = !(dropped.length || cv.hidden);
    $('note').textContent = (dropped.length ? `These touched-up pictures did not fit in the code, so the game will draw them automatically: ${dropped.map((k) => VAR_NAMES[k]).join(', ')}. ` : '') + (cv.hidden ? 'This code is too big for a QR picture. Use Copy code or Hatch it here.' : '');
    $('copy').onclick = async () => { try { await navigator.clipboard.writeText(code); $('copy').textContent = '✓ Copied!'; setTimeout(() => { $('copy').textContent = '📋 Copy code'; }, 1500); } catch { prompt('Copy your pet code:', code); } };
    $('out').hidden = false;
    $('out').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const saved = load();
  if (saved) { if (saved.food) $('food').value = saved.food; if (saved.home) $('home').value = saved.home; }
  drawPal(); drawBoard(); showVar();
  fetch('play/pets/pets.json').then((r) => r.json()).then((j) => { atlas = j; dirty = true; });
  requestAnimationFrame(frameLoop);
})();
