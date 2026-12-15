/* Pets you make yourself.
   A kid draws one 32×32 picture on the website (maker.html). This file turns that picture into a short
   "pet code" (no server, nothing uploaded) and, inside the game, turns the code back into a full pet:
   egg, baby, teen, grown-up and scruffy, every animation, a normal coat plus rare and super-rare coats.
   Shared by play/app.js and maker.js. */
(function () {
  'use strict';
  const W = 32, H = 32, PREFIX = 'PUFFPET1.';

  // Favorite foods a made-up pet can pick (all exist in the game's FOODS).
  const FOOD_CHOICES = ['starfruit', 'cookie', 'fish', 'flower', 'chili', 'bamboo', 'honey', 'snowcone', 'melon', 'mushroom', 'carrot', 'icecream',
    'chocolate', 'lollipop', 'corn', 'peach', 'cupcake', 'banana', 'cake', 'watermelon', 'sushi', 'taco', 'pretzel', 'cheese', 'grapes', 'mango', 'waffle', 'mochi'];
  const FOOD_LABELS = { 'starfruit': '⭐ Starfruit', 'cookie': '🍪 Cookie', 'fish': '🐟 Fish', 'flower': '🌸 Flower petals', 'chili': '🌶️ Chili pepper', 'bamboo': '🎋 Bamboo', 'honey': '🍯 Honey', 'snowcone': '🍧 Snow cone', 'melon': '🍈 Moon melon', 'mushroom': '🍄 Mushroom', 'carrot': '🥕 Carrot', 'icecream': '🍦 Ice cream', 'chocolate': '🍫 Chocolate', 'lollipop': '🍭 Lollipop', 'corn': '🌽 Corn', 'peach': '🍑 Peach', 'cupcake': '🧁 Cupcake', 'banana': '🍌 Banana', 'cake': '🍰 Cake', 'watermelon': '🍉 Watermelon', 'sushi': '🍣 Sushi', 'taco': '🌮 Taco', 'pretzel': '🥨 Pretzel', 'cheese': '🧀 Cheese', 'grapes': '🍇 Grapes', 'mango': '🥭 Mango', 'waffle': '🧇 Waffle', 'mochi': '🍡 Rainbow mochi' };
  const HOME_CHOICES = [['cozy', 'Cozy room'], ['backyard', 'Backyard'], ['sunroom', 'Sunroom'], ['burrow', 'Burrow'], ['cave', 'Dragon cave'],
    ['bamboo', 'Bamboo grove'], ['forest', 'Fairy forest'], ['sky', 'Sky'], ['night', 'Night garden'], ['crystal', 'Crystal cave'],
    ['snow', 'Snowy den'], ['garden', 'Flower garden'], ['beach', 'Beach'], ['woods', 'Deep woods'], ['hutch', 'Cozy hutch']];
  // The maker's paint box (a kid can change any color).
  const PALETTE = ['#42263a', '#ffffff', '#f6c1a1', '#f08a5d', '#e8455e', '#ff9ec0', '#ffd24a', '#7dbb5a', '#3f9e8c', '#5a9cf0', '#7b6be0', '#b065d8', '#8a5a3a', '#a6a2b8', '#2b2b38'];

  // ---------- code <-> design ----------
  // design = { name, food, home, pal: ['#rrggbb', …] (1–15), px: Uint8Array(1024) of 0 (empty) or 1..15 }
  const te = new TextEncoder(), td = new TextDecoder();
  const b64u = (bytes) => { let s = ''; for (const b of bytes) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
  const unb64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; const bin = atob(s); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; };
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const toHex = (r, g, b) => `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;

  // Hand-edited pictures: the baby and teen stages, and the four colored coats (the grown-up original is the main drawing).
  // Each is its own little picture with its own colors. They ride after the main drawing in the same code, so older
  // copies of the game still read the code and just ignore them.
  const SLOTS = ['baby', 'teen', 'blueberry', 'strawberry', 'lemon', 'starry'];
  const MAX_CODE = 2600;   // characters: keeps the QR code scannable and playdate codes small
  function packImage(px, pal) {
    const out = [];
    // only colors actually used, renumbered
    const used = [...new Set(Array.from(px).filter((v) => v))].sort((a, b) => a - b), map = {};
    used.forEach((v, i) => { map[v] = i + 1; });
    out.push(used.length);
    for (const v of used) out.push(...hex(pal[v - 1]));
    // runs: high 4 bits = run length - 1 (1..16), low 4 bits = color
    let i = 0;
    while (i < W * H) {
      const v = px[i] ? map[px[i]] : 0;
      let n = 1;
      while (n < 16 && i + n < W * H && (px[i + n] ? map[px[i + n]] : 0) === v) n++;
      out.push(((n - 1) << 4) | v); i += n;
    }
    return out;
  }
  function unpackImage(b, i) {
    const pc = b[i++];
    if (!pc || pc > 15 || i + pc * 3 > b.length) return null;
    const pal = [];
    for (let k = 0; k < pc; k++) { pal.push(toHex(b[i], b[i + 1], b[i + 2])); i += 3; }
    const px = new Uint8Array(W * H);
    let p = 0;
    while (p < W * H && i < b.length) { const run = (b[i] >> 4) + 1, v = b[i] & 15; i++; if (v > pc) return null; px.fill(v, p, Math.min(W * H, p + run)); p += run; }
    return p === W * H ? { pal, px, next: i } : null;
  }
  // returns { code, dropped }: dropped lists any hand-edited pictures that would not fit in the size limit
  function encodeFull(d, max = MAX_CODE) {
    const out = [1];
    const str = (s, n) => { const b = te.encode(String(s || '').slice(0, n)); out.push(b.length, ...b); };
    str(d.name, 20); str(d.food, 24); str(d.home, 16);
    out.push(...packImage(d.px, d.pal));
    const extra = [], dropped = []; let count = 0;
    SLOTS.forEach((key, n) => {
      const o = d.over && d.over[key];
      if (!o || !o.px.some((v) => v)) return;
      const bytes = [n, ...packImage(o.px, o.pal)];
      if (PREFIX.length + Math.ceil((out.length + 2 + extra.length + bytes.length) * 4 / 3) > max) { dropped.push(key); return; }
      extra.push(...bytes); count++;
    });
    if (count) out.push(2, count, ...extra);
    return { code: PREFIX + b64u(Uint8Array.from(out)), dropped };
  }
  const encode = (d, max) => encodeFull(d, max).code;
  function decode(code) {
    try {
      const m = String(code || '').match(/PUFFPET1\.([A-Za-z0-9_-]{20,4000})/);
      if (!m) return null;
      const b = unb64u(m[1]);
      let i = 0;
      if (b[i++] !== 1) return null;
      const str = () => { const n = b[i++]; const s = td.decode(b.slice(i, i + n)); i += n; return s; };
      const name = str().trim().slice(0, 20), food = str(), home = str();
      const img = unpackImage(b, i);
      if (!img || !img.px.some((v) => v)) return null;
      let over;
      try {
        let j = img.next;
        if (b[j] === 2) {
          const n = b[j + 1]; j += 2; over = {};
          for (let k = 0; k < n; k++) {
            const slot = SLOTS[b[j++]], o = unpackImage(b, j);
            if (!o) break;
            j = o.next;
            if (slot && o.px.some((v) => v)) over[slot] = { pal: o.pal, px: o.px };
          }
          if (!Object.keys(over).length) over = undefined;
        }
      } catch { over = undefined; }
      const d = { name: name || 'My pet', food: FOOD_CHOICES.includes(food) ? food : 'cookie', home: HOME_CHOICES.some(([k]) => k === home) ? home : 'cozy', pal: img.pal, px: img.px };
      if (over) d.over = over;
      return d;
    } catch { return null; }
  }
  // same picture, same key: importing a code twice doesn't make two kinds
  function keyOf(code) {
    let h = 2166136261;
    const s = String(code).match(/PUFFPET1\.[A-Za-z0-9_-]+/)[0];
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
    return `my${h.toString(36)}`;
  }

  // ---------- picture helpers ----------
  // RGBA (Uint8ClampedArray, 32×32) from a design, with the coat's color change applied
  function baseRGBA(d, tint) {
    const a = new Uint8ClampedArray(W * H * 4);
    for (let i = 0; i < W * H; i++) {
      const v = d.px[i];
      if (!v) continue;
      let [r, g, bl] = hex(d.pal[v - 1]);
      if (tint) [r, g, bl] = tint(r, g, bl, i);
      a.set([r, g, bl, 255], i * 4);
    }
    return a;
  }
  function rgb2hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    if (mx === mn) return [0, 0, l];
    const dd = mx - mn, s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
    const h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4;
    return [h * 60, s, l];
  }
  function hsl2rgb(h, s, l) {
    const k = (n) => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return [Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255)];
  }
  // recolor everything except outlines, whites and greys
  const hueTint = (hue, sat) => (r, g, b) => {
    const [, s, l] = rgb2hsl(r, g, b);
    if (l < 0.18 || l > 0.93 || s < 0.12) return [r, g, b];
    return hsl2rgb(hue, Math.max(s, sat), l);
  };
  const COATS = [
    { key: 'original', name: 'Original', kind: 'normal', tint: null },
    { key: 'blueberry', name: 'Blueberry', kind: 'rare', food: 'blueberry', tint: hueTint(225, 0.55) },
    { key: 'strawberry', name: 'Rosy', kind: 'rare', food: 'strawberry', tint: hueTint(345, 0.6) },
    { key: 'lemon', name: 'Sunny', kind: 'rare', food: 'lemon', tint: hueTint(50, 0.75) },
    { key: 'starry', name: 'Starry', kind: 'signature', food: null, tint: (r, g, b, i) => { const [h2, s, l] = rgb2hsl(r, g, b); if (l < 0.18 || s < 0.12 || l > 0.93) return [r, g, b]; const sp = (i * 7919) % 23 === 0; return sp ? [255, 236, 140] : hsl2rgb(255 + (h2 % 40) - 20, 0.55, Math.min(0.62, l * 0.85)); } },
  ];

  // bounding box of the drawing
  function bbox(a) {
    let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (a[(y * W + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1 };
  }
  function rotate(a, steps) {
    let r = a;
    for (let k = 0; k < steps; k++) {
      const o = new Uint8ClampedArray(W * H * 4);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const si = (y * W + x) * 4; o.set(r.subarray(si, si + 4), (x * W + (W - 1 - y)) * 4); }
      r = o;
    }
    return r;
  }
  // Draw the picture into a 32×32 frame: scaled, squashed, moved, flipped or turned, standing on the floor.
  function frame(src, box, o) {
    const out = new Uint8ClampedArray(W * H * 4);
    const fit = Math.min(1, 30 / Math.max(box.w, box.h)), rot = ((o.rot || 0) / 90) & 3;
    if (rot) { src = rotate(src, rot); box = bbox(src); }
    const s = (o.s || 1) * fit, sx = s * (o.sx || 1), sy = s * (o.sy || 1);
    const rw = box.w * sx, rh = box.h * sy, left = 16 - rw / 2 + (o.dx || 0), top = 31 - rh + (o.dy || 0);
    const shrink = sx < 0.95 || sy < 0.95;
    for (let ty = 0; ty < H; ty++) for (let tx = 0; tx < W; tx++) {
      if (!shrink) {
        let u = (tx + 0.5 - left) / sx;
        const v = (ty + 0.5 - top) / sy;
        if (u < 0 || v < 0 || u >= box.w || v >= box.h) continue;
        if (o.flip) u = box.w - 0.001 - u;
        const si = ((box.y0 + Math.floor(v)) * W + box.x0 + Math.floor(u)) * 4;
        if (src[si + 3]) out.set(src.subarray(si, si + 4), (ty * W + tx) * 4);
        continue;
      }
      // Shrinking: look at every source pixel this one covers, so 1-pixel eyes and outlines don't vanish.
      let u0 = (tx - left) / sx, u1 = (tx + 1 - left) / sx;
      const v0 = (ty - top) / sy, v1 = (ty + 1 - top) / sy;
      if (u1 <= 0 || v1 <= 0 || u0 >= box.w || v0 >= box.h) continue;
      if (o.flip) [u0, u1] = [box.w - u1, box.w - u0];
      const tally = new Map(); let total = 0, solidW = 0;
      for (let y = Math.floor(v0); y < Math.ceil(v1); y++) for (let x = Math.floor(u0); x < Math.ceil(u1); x++) {
        const w = (Math.min(x + 1, u1) - Math.max(x, u0)) * (Math.min(y + 1, v1) - Math.max(y, v0));
        if (w <= 0) continue;
        total += w;
        if (x < 0 || y < 0 || x >= box.w || y >= box.h) continue;
        const si = ((box.y0 + y) * W + box.x0 + x) * 4;
        if (!src[si + 3]) continue;
        solidW += w;
        const k = (src[si] << 16) | (src[si + 1] << 8) | src[si + 2];
        tally.set(k, (tally.get(k) || 0) + w);
      }
      if (!total || solidW / total < 0.4) continue;
      let best = -1, bw = -1, feat = -1, fw = 0;
      for (const [k, w] of tally) {
        if (w > bw) { bw = w; best = k; }
        const r = k >> 16, g = (k >> 8) & 255, b = k & 255, l = (Math.max(r, g, b) + Math.min(r, g, b)) / 510;
        const score = l < 0.3 ? w * 2 : l > 0.93 ? w : 0;      // dark details (eyes, outlines) win over shine
        if (score && w / total >= (l < 0.3 ? 0.12 : 0.22) && score > fw) { fw = score; feat = k; }
      }
      const k = feat >= 0 ? feat : best;
      out.set([k >> 16, (k >> 8) & 255, k & 255, 255], (ty * W + tx) * 4);
    }
    return out;
  }
  const put = (f, x, y, c) => { if (x < 0 || y < 0 || x >= W || y >= H) return; const [r, g, b] = typeof c === 'string' ? hex(c) : c; f.set([r, g, b, 255], (y * W + x) * 4); };
  const solid = (f, x, y) => x >= 0 && y >= 0 && x < W && y < H && f[(y * W + x) * 4 + 3];
  function topOf(f) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (f[(y * W + x) * 4 + 3]) return y; return 16; }
  function rightOf(f) { for (let x = W - 1; x >= 0; x--) for (let y = 0; y < H; y++) if (f[(y * W + x) * 4 + 3]) return x; return 24; }
  // little extras drawn on top of a frame
  const FX = {
    z(f, n) { const t = Math.max(0, topOf(f) - 2), x = Math.min(28, rightOf(f) - 1); for (let k = 0; k <= n % 3; k++) { const zx = x + k * 2, zy = t - k * 3; for (const [a, b] of [[0, 0], [1, 0], [2, 0], [1, 1], [0, 2], [1, 2], [2, 2]]) put(f, zx + a, zy + b, '#5a5ac8'); } },
    tear(f, n) { const t = topOf(f); put(f, 12, t + 7 + (n % 2), '#5ab4f0'); put(f, 12, t + 8 + (n % 2), '#9ad8ff'); },
    sparkle(f, n) { const t = Math.max(1, topOf(f) - 2); for (const [x, y] of n % 2 ? [[6, t + 2], [26, t]] : [[25, t + 3], [7, t - 1]]) { put(f, x, y, '#ffd24a'); put(f, x - 1, y, '#ffe680'); put(f, x + 1, y, '#ffe680'); put(f, x, y - 1, '#ffe680'); put(f, x, y + 1, '#ffe680'); } },
    heart(f) { const t = Math.max(1, topOf(f) - 5); for (const [x, y] of [[14, 0], [15, 0], [17, 0], [18, 0], [13, 1], [14, 1], [15, 1], [16, 1], [17, 1], [18, 1], [19, 1], [14, 2], [15, 2], [16, 2], [17, 2], [18, 2], [15, 3], [16, 3], [17, 3], [16, 4]]) put(f, x, t + y, '#f04262'); },
    crumbs(f, n) { for (const [x, y] of [[10, 30], [21, 30], [14, 29], [18, 30]].slice(0, 2 + (n % 3))) put(f, x, y, '#c48a5a'); },
    bubbles(f, n) { const t = topOf(f); for (const [x, y, r] of [[8, t + 3, 1], [24, t + 6, 2], [12, t - 2, 1], [21, t, 1]].map(([x, y, r], k) => [x, y - ((n + k) % 3), r])) { for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) if (Math.abs(a) + Math.abs(b) === r) put(f, x + a, y + b, '#bfe6ff'); put(f, x, y, '#ffffff'); } },
    mud(f, n) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(f, x, y) && ((x * 13 + y * 7 + n) % 17 === 0)) put(f, x, y, '#7a5230'); },
    flies(f, n) { const t = Math.max(1, topOf(f) - 3); put(f, 8 + (n % 2), t, '#42263a'); put(f, 23 - (n % 2), t + 2, '#42263a'); },
    scruff(f) { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (solid(f, x, y)) { const i = (y * W + x) * 4; if ((x * 31 + y * 17) % 9 === 0) f.set([120, 110, 115, 255], i); else { f[i] = f[i] * 0.85 + 20; f[i + 1] = f[i + 1] * 0.85 + 18; f[i + 2] = f[i + 2] * 0.85 + 22; } } },
    blue(f) { for (let i = 0; i < f.length; i += 4) if (f[i + 3]) { f[i] = f[i] * 0.85; f[i + 1] = f[i + 1] * 0.88; f[i + 2] = Math.min(255, f[i + 2] * 0.95 + 20); } },
    dim(f) { for (let i = 0; i < f.length; i += 4) if (f[i + 3]) { f[i] *= 0.88; f[i + 1] *= 0.88; f[i + 2] *= 0.92; } },
    wave(f, n) { const t = topOf(f) + 6, x = rightOf(f) + 1; for (let k = 0; k < 3; k++) put(f, x + (n % 2), t + k - (n % 2), '#42263a'); },
  };
  // four frames per animation: [frame options, extras]
  const MOVES = {
    idle: [[{}], [{ sy: 0.96 }], [{}], [{ dy: -1 }]],
    happy: [[{ sy: 0.92 }], [{ dy: -3 }, 'sparkle'], [{ dy: -4 }, 'sparkle'], [{ dy: -1 }]],
    eat: [[{ sy: 0.96 }], [{ dy: 1, sy: 0.93 }, 'crumbs'], [{ sy: 0.96 }], [{ dy: 1, sy: 0.93 }, 'crumbs']],
    sleep: [[{ sy: 0.9 }, 'dim', 'z'], [{ sy: 0.9 }, 'dim', 'z'], [{ sy: 0.88 }, 'dim', 'z'], [{ sy: 0.88 }, 'dim', 'z']],
    sad: [[{ dy: 1, sy: 0.95 }, 'blue'], [{ dy: 1, sy: 0.95 }, 'blue'], [{ dy: 1, sy: 0.94 }, 'blue', 'tear'], [{ dy: 1, sy: 0.94 }, 'blue', 'tear']],
    hungry: [[{ dx: -1 }], [{ dx: 1 }], [{ dx: -1 }], [{ dx: 1 }]],
    playful: [[{ dx: -1, dy: -1 }], [{ dx: 1 }], [{ dx: 1, dy: -1, flip: true }], [{ dx: -1, flip: true }]],
    dirty: [[{}, 'mud', 'flies'], [{ dy: -1 }, 'mud', 'flies'], [{}, 'mud', 'flies'], [{}, 'mud', 'flies']],
    walk: [[{}], [{ dy: -1, sx: 0.97 }], [{}], [{ dy: -1, sx: 1.03 }]],
    trick_roll: [[{}], [{ rot: 90 }], [{ rot: 180 }], [{ rot: 270 }]],
    trick_dead: [[{ rot: 90 }], [{ rot: 90 }], [{ rot: 90, sy: 0.97 }], [{ rot: 90 }]],
    bath: [[{}, 'bubbles'], [{ dy: -1 }, 'bubbles'], [{}, 'bubbles'], [{ dy: -1 }, 'bubbles']],
    visit: [[{}, 'wave'], [{ dy: -1 }, 'wave'], [{}, 'wave'], [{ dy: -1 }, 'heart']],
  };
  const STAGE_SCALE = { baby: 0.62, teen: 0.8, adult: 1, scruffy: 1 };
  // the egg: the pet's own main colors
  function eggFrames(d, tint) {
    const count = {};
    for (const v of d.px) if (v) count[v] = (count[v] || 0) + 1;
    const ranked = Object.keys(count).map(Number).filter((v) => { const [, s, l] = rgb2hsl(...hex(d.pal[v - 1])); return l > 0.2 && l < 0.92 && s > 0.1; }).sort((a, b) => count[b] - count[a]);
    const col = (v, fb) => { const c = v ? hex(d.pal[v - 1]) : hex(fb); return tint ? tint(...c, 0) : c; };
    const shell = col(ranked[0], '#fff3dc'), spot = col(ranked[1] || ranked[0], '#f0a050');
    const egg = (wob, crack) => {
      const f = new Uint8ClampedArray(W * H * 4);
      for (let y = 12; y < 31; y++) for (let x = 7; x < 25; x++) {
        const nx = (x + 0.5 - 16) / 8.5, ny = (y + 0.5 - 22) / (y < 22 ? 10 : 8.5);
        const e = nx * nx + ny * ny;
        if (e > 1) continue;
        const X = x + wob;
        put(f, X, y, e > 0.8 ? '#42263a' : ((x * 3 + y * 5) % 11 === 0 || (x - 12) ** 2 + (y - 18) ** 2 < 3 || (x - 19) ** 2 + (y - 25) ** 2 < 4) ? spot : shell);
      }
      put(f, 12 + wob, 16, '#ffffff'); put(f, 12 + wob, 17, '#ffffff');
      if (crack) for (const [x, y] of [[13, 21], [14, 20], [15, 21], [16, 20], [17, 21], [18, 20], [19, 21]].slice(0, crack * 3)) put(f, x + wob, y, '#42263a');
      return f;
    };
    const opened = () => { const f = egg(0, 3); for (let y = 12; y < 21; y++) for (let x = 0; x < W; x++) f.set([0, 0, 0, 0], (y * W + x) * 4); FX.sparkle(f, 0); return f; };
    return { egg_idle: [egg(0), egg(-1), egg(0), egg(1)], egg_hatch: [egg(0, 1), egg(-1, 2), egg(1, 3), opened()] };
  }
  // Squeeze a 32x32 RGBA picture into a little picture of its own (up to 15 exact colors, most used first).
  function quantize(a) {
    const count = new Map(), key = (i) => (a[i * 4] << 16) | (a[i * 4 + 1] << 8) | a[i * 4 + 2];
    for (let i = 0; i < W * H; i++) if (a[i * 4 + 3]) count.set(key(i), (count.get(key(i)) || 0) + 1);
    const cols = [...count.entries()].sort((x, y) => y[1] - x[1]).map((e) => e[0]).slice(0, 15);
    const px = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) {
      if (!a[i * 4 + 3]) continue;
      const k = key(i);
      let idx = cols.indexOf(k);
      if (idx < 0) { let bd = Infinity; cols.forEach((c, n) => { const dd = ((c >> 16) - (k >> 16)) ** 2 + (((c >> 8) & 255) - ((k >> 8) & 255)) ** 2 + ((c & 255) - (k & 255)) ** 2; if (dd < bd) { bd = dd; idx = n; } }); }
      px[i] = idx + 1;
    }
    return { pal: cols.map((k) => toHex(k >> 16, (k >> 8) & 255, k & 255)), px };
  }
  // The picture for one stage ('baby', 'teen') or colored coat as the game would draw it right now, ready to edit.
  function variantImage(d, key) {
    if (d.over && d.over[key]) return { pal: d.over[key].pal.slice(), px: d.over[key].px.slice() };
    const coat = COATS.find((c) => c.key === key);
    if (coat) return quantize(baseRGBA(d, coat.tint));
    const src = baseRGBA(d, null), box = bbox(src);
    return box.w > 0 ? quantize(frame(src, box, { s: STAGE_SCALE[key] || 1 })) : null;
  }
  // Paint a full sprite sheet (the same layout as every other pet: 4 columns, one row per animation).
  function buildSheet(d, coat, animations, cols, rows) {
    const cv = document.createElement('canvas');
    cv.width = (cols || 4) * W; cv.height = (rows || 54) * H;
    const cx = cv.getContext('2d'), src = baseRGBA(d, coat.tint), box = bbox(src);
    const eggs = eggFrames(d, coat.tint), over = d.over || {}, picked = {};
    // Which picture a stage is drawn from: a hand-edited coat wins, then a hand-edited stage (with the coat's colors on top).
    const pick = (stage) => {
      if (picked[stage]) return picked[stage];
      let s2 = src, scale = STAGE_SCALE[stage] || 1;
      if (over[coat.key]) s2 = baseRGBA(over[coat.key], null);
      else if (over[stage]) { s2 = baseRGBA(over[stage], coat.tint); scale = 1; }
      const b2 = bbox(s2);
      return (picked[stage] = b2.w > 0 ? { src: s2, box: b2, scale } : { src, box, scale: STAGE_SCALE[stage] || 1 });
    };
    for (const [name, a] of Object.entries(animations)) {
      let frames;
      if (eggs[name]) frames = eggs[name];
      else {
        const stage = name.split('_')[0], move = name.slice(stage.length + 1), plan = MOVES[move] || MOVES.idle;
        frames = plan.map(([o, ...fx], n) => {
          const pk = pick(stage), f = frame(pk.src, pk.box, Object.assign({ s: pk.scale }, o));
          for (const k of fx) FX[k](f, n);
          if (stage === 'scruffy') FX.scruff(f);
          return f;
        });
      }
      frames.slice(0, a.frames || 4).forEach((f, n) => cx.putImageData(new ImageData(f, W, H), n * W, a.row * H));
    }
    return cv;
  }
  // Everything the game needs for a made pet: a species entry and a sheet per coat.
  function makeSpecies(code, animations, opts = {}) {
    const d = decode(code);
    if (!d) return null;
    const key = keyOf(code), coats = {}, sheets = {};
    for (const c of COATS) {
      const file = `${key}_${c.key}.png`;
      coats[c.key] = { name: c.name, kind: c.kind, file, ...(c.food || c.kind === 'signature' ? { food: c.food || d.food } : {}) };
      sheets[file] = buildSheet(d, c, animations, opts.cols, opts.rows);
    }
    return { key, design: d, def: { name: d.name, group: opts.group || 'mine', special: d.food, habitat: d.home, coats, mine: true, code }, sheets };
  }

  window.PufflingCustom = { W, H, PREFIX, PALETTE, FOOD_CHOICES, FOOD_LABELS, HOME_CHOICES, encode, encodeFull, decode, keyOf, buildSheet, makeSpecies, variantImage, SLOTS, COATS };
})();
