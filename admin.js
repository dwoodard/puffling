/* Puffling admin: creates signed codes for gifts, memberships and packs, and keeps a ledger in this browser. */
(() => {
  'use strict';
  const CFG = window.PUFFLING_CONFIG;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const LEDGER = 'puffling.admin.ledger', KEYSTORE = 'puffling.admin.key';
  const GAME_URL = new URL('play/', location.href).href;
  const b64u = (bytes) => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const b64uText = (s) => b64u(new TextEncoder().encode(s));
  const fromB64u = (s) => { s = s.replace(/-/g, '+').replace(/_/g, '/'); while (s.length % 4) s += '='; return atob(s); };
  const newId = () => b64u(crypto.getRandomValues(new Uint8Array(8)));

  let signKey = null, pets = null, seasons = null;
  const ledger = () => { try { return JSON.parse(localStorage.getItem(LEDGER)) || []; } catch { return []; } };
  const saveLedger = (l) => localStorage.setItem(LEDGER, JSON.stringify(l));

  // ---------- sign in ----------
  async function importAdminKey(text) {
    const jwk = JSON.parse(fromB64u(text.trim().replace(/^PUFFADMIN-/, '')));
    const priv = await crypto.subtle.importKey('jwk', jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
    const pub = await crypto.subtle.importKey('jwk', CFG.publicKey, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const probe = new TextEncoder().encode('puffling-admin-check');
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, priv, probe);
    if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, pub, sig, probe))) throw new Error('mismatch');
    return priv;
  }
  async function signIn(email, keyText, remember) {
    if (!CFG.admins.map((e) => e.toLowerCase()).includes(String(email).trim().toLowerCase())) throw new Error('That email is not on the admin list.');
    try { signKey = await importAdminKey(keyText); } catch { throw new Error("That admin key doesn't match this game."); }
    const session = JSON.stringify({ email: email.trim(), key: keyText.trim() });
    sessionStorage.setItem(KEYSTORE, session);
    if (remember) localStorage.setItem(KEYSTORE, session); else localStorage.removeItem(KEYSTORE);
    $('who').textContent = `Signed in as ${email.trim()}.`;
    $('signin').hidden = true; $('app').hidden = false;
    await loadData();
    renderAll();
  }
  $('go').onclick = async () => {
    try { await signIn($('email').value, $('key').value, $('remember').checked); } catch (e) { alert(e.message); }
  };
  $('signout').onclick = () => { sessionStorage.removeItem(KEYSTORE); localStorage.removeItem(KEYSTORE); location.reload(); };

  async function loadData() {
    try { pets = await (await fetch('play/pets/pets.json')).json(); } catch { pets = { species: {} }; }
    try { seasons = await (await fetch('play/seasons.json', { cache: 'no-cache' })).json(); } catch { seasons = { seasons: [] }; }
  }

  // ---------- creating codes ----------
  const MONTH = 30.44 * 24 * 3600e3;
  function optionsFor(kind) {
    if (kind === 'plan:family') return `<p class="muted">Works on up to 6 family phones and tablets: the family shares this one code (it shows up as a QR code in their Memberships screen).</p><label for="months">How long</label><select id="months"><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12" selected>1 year</option></select>`;
    if (kind === 'plan:individual') return `<p class="muted">Works on one phone or tablet.</p><label for="months">How long</label><select id="months"><option value="1">1 month</option><option value="3">3 months</option><option value="6">6 months</option><option value="12" selected>1 year</option></select>`;
    if (kind === 'plan:classroom') return `<p class="muted">One classroom account (one device) with up to 8 rooms for pets.</p><label for="months">How long</label><select id="months"><option value="12" selected>1 school year (12 months)</option><option value="6">6 months</option><option value="1">1 month (pilot)</option></select>`;
    if (kind === 'pack:season') return `<label for="season">Which season</label><select id="season">${seasonInstances().map((s) => `<option value="${s.key}">${esc(s.label)}</option>`).join('')}</select>`;
    if (kind === 'coins') return `<label for="qty">How many coins</label><input id="qty" type="number" min="1" max="1000000" value="100">`;
    if (kind === 'egg') return `<label for="sp">Which pet</label><select id="sp">${Object.entries(pets.species).map(([k, s]) => `<option value="${k}">${esc(s.name)}${s.group === 'seasonal' ? ' (seasonal)' : s.group === 'secret' ? ' (secret)' : ''}</option>`).join('')}</select><p class="muted">Secret pets aren't inside the App Store and Google Play apps. Redeeming this code in the app downloads the pet from the website (needs internet once), then it stays on that phone.</p>`;
    if (kind === 'furn') return `<div class="grid2"><div><label for="item">Which piece</label><select id="item">${Object.entries(CFG.furniture).map(([k, f]) => `<option value="${k}">${f.e} ${esc(f.n)}</option>`).join('')}</select></div><div><label for="qty">How many</label><input id="qty" type="number" min="1" max="10" value="1"></div></div>`;
    if (kind === 'admin') return '<label>&nbsp;</label><p class="muted">Just for you. Adds a 🛠️ Admin button to the game\'s bottom bar: speed up time to test growing up, put a pet in any mood, and see the game as a free player, a parent, a family member or a teacher. Don\'t share it; revoke it if it leaks.</p>';
    if (kind === 'owner') return '<label>&nbsp;</label><p class="muted">Just for you. Unlocks every seasonal egg (any season, any year) and every secret pet, anytime, on the device that redeems it. Don\'t share it; revoke it if it leaks.</p>';
    return '<label>&nbsp;</label><p class="muted">Forever, on the device that redeems it.</p>';
  }
  $('kind').onchange = () => { $('optBox').innerHTML = optionsFor($('kind').value); };

  function seasonInstances() {
    const out = [], y = new Date().getFullYear();
    for (const s of seasons.seasons || []) for (const Y of [y - 1, y, y + 1]) out.push({ key: `${s.id}-${Y}`, label: `${s.e} ${s.n} ${Y}` });
    const now = new Date();
    return out.filter((o) => +o.key.split('-').pop() >= now.getFullYear() - 1);
  }

  function describe(c) {
    if (c.k === 'plan') return `${CFG.plans[c.p].e} ${CFG.plans[c.p].n} until ${new Date(c.u).toLocaleDateString()}`;
    if (c.k === 'pack') return `${CFG.packs[c.p].e} ${CFG.packs[c.p].n}${c.s ? ` (${c.s})` : ''}`;
    if (c.k === 'coins') return `🪙 ${c.q} coins`;
    if (c.k === 'egg') return `🥚 ${(pets.species[c.p] || {}).name || c.p} egg`;
    if (c.k === 'owner') return '🔑 Owner pass';
    if (c.k === 'admin') return '🛠️ Admin tools pass';
    if (c.k === 'furn') return `${CFG.furniture[c.p].e} ${CFG.furniture[c.p].n} ×${c.q}`;
    return c.k;
  }

  async function makeCode() {
    const kind = $('kind').value, [k, p] = kind.split(':');
    const c = { v: 1, id: newId(), k, iat: Date.now() };
    if (k === 'plan') { c.p = p; c.u = Date.now() + (+$('months').value) * MONTH; c.m = p === 'family' ? 6 : 1; }   // seats: family codes work on 6 devices, the rest on one
    if (k === 'pack') { c.p = p; if (p === 'season') c.s = $('season').value; }
    if (k === 'coins') c.q = Math.max(1, Math.min(1000000, +$('qty').value | 0));
    if (k === 'egg') c.p = $('sp').value;
    if (k === 'furn') { c.p = $('item').value; c.q = Math.max(1, Math.min(10, +$('qty').value | 0)); }
    const payload = b64uText(JSON.stringify(c));
    const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signKey, new TextEncoder().encode(payload));
    const code = `${payload}.${b64u(sig)}`;
    const l = ledger();
    l.unshift({ id: c.id, created: c.iat, what: describe(c), note: $('note').value.trim().slice(0, 80), code, revoked: false });
    saveLedger(l);
    showCode(l[0]);
    renderLedger(); renderRevoked();
  }
  $('make').onclick = () => makeCode().catch((e) => alert('Could not create the code: ' + e.message));

  const linkFor = (code) => `${GAME_URL}#redeem=${code}`;
  function showCode(entry) {
    const link = linkFor(entry.code);
    const out = $('out'); out.hidden = false;
    out.innerHTML = `<p><strong>${esc(entry.what)}</strong>${entry.note ? ` for ${esc(entry.note)}` : ''}</p>
      <div class="qr"><canvas id="qr"></canvas></div>
      <p class="muted">Share the link (it redeems when opened), or have them scan the QR code in Pufflings (💌 Visit → 📷 Scan code), or paste the code in Settings → Memberships.</p>
      <div class="codebox">${esc(link)}</div>
      <div class="row-actions">
        <button class="btn primary" id="cpLink">📋 Copy link</button>
        <button class="btn" id="cpCode">📋 Copy code only</button>
        <a class="btn" href="mailto:?subject=${encodeURIComponent('A Pufflings gift for you')}&body=${encodeURIComponent(`Here's your Pufflings gift: ${entry.what}.\n\nOpen this link on the phone where you play Pufflings:\n${link}\n\nUsing the Home Screen app? Copy the link, then in Pufflings go to Settings → Memberships, packs and codes, and paste it.`)}">✉️ Email it</a>
      </div>`;
    const fam = familySeats(entry.code);
    if (fam) {
      out.insertAdjacentHTML('beforeend', `<h3>Family codes (one per family member)</h3>
        <p class="muted">Each code works on one device (with the family code server; see server/README.md). Usually you only need to give the parent code 1: the first device to use any of these codes becomes the parent's device, and its ⚙️ Settings → Family devices screen shows the rest, who's connected, and lets them remove devices.</p>
        <div class="seats">${fam.map((s, i) => `<div class="seat-card"><strong>Code ${i + 1}</strong><canvas data-seatqr="${i}"></canvas><button class="btn" data-seatcp="${i}">📋 Copy</button></div>`).join('')}</div>
        <button class="btn" id="printSeats">🖨️ Print the family codes</button>`);
      out.querySelectorAll('[data-seatqr]').forEach((cv) => drawQr(cv, linkFor(fam[+cv.dataset.seatqr])));
      out.querySelectorAll('[data-seatcp]').forEach((b) => { b.onclick = () => copy(linkFor(fam[+b.dataset.seatcp])); });
      $('printSeats').onclick = () => window.print();
    }
    const qr = window.qrcode(0, 'L'); qr.addData(link); qr.make();
    const n = qr.getModuleCount(), q = 4, size = n + q * 2, cv = $('qr'), cx = cv.getContext('2d');
    cv.width = size; cv.height = size; cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size); cx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cx.fillRect(c + q, r + q, 1, 1);
    $('cpLink').onclick = () => copy(link);
    $('cpCode').onclick = () => copy(entry.code);
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function familySeats(code) {
    try {
      const c = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(code.split('.')[0].replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((code.split('.')[0].length + 3) % 4)), (ch) => ch.charCodeAt(0))));
      return c.k === 'plan' && c.m > 1 ? Array.from({ length: c.m }, (_, i) => `${code}.s${i + 1}`) : null;
    } catch { return null; }
  }
  function drawQr(cv, text) {
    const qr = window.qrcode(0, 'L'); qr.addData(text); qr.make();
    const n = qr.getModuleCount(), q = 4, size = n + q * 2, cx = cv.getContext('2d');
    cv.width = size; cv.height = size; cx.fillStyle = '#fff'; cx.fillRect(0, 0, size, size); cx.fillStyle = '#000';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) cx.fillRect(c + q, r + q, 1, 1);
  }
  async function copy(text) { try { await navigator.clipboard.writeText(text); flash('Copied!'); } catch { prompt('Copy this:', text); } }
  function flash(t) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = t; document.body.appendChild(el); setTimeout(() => el.remove(), 1600); }

  // ---------- ledger ----------
  function renderLedger() {
    const l = ledger();
    $('ledger').innerHTML = l.length ? l.map((e, i) => `<tr><td>${new Date(e.created).toLocaleDateString()}</td><td>${esc(e.what)}</td><td>${esc(e.note || '')}</td>
      <td><span class="pill ${e.revoked ? 'off' : ''}">${e.revoked ? 'Off' : 'Active'}</span></td>
      <td><button class="btn" data-show="${i}">Show</button><button class="btn" data-rev="${i}">${e.revoked ? 'Turn on' : 'Turn off'}</button></td></tr>`).join('')
      : '<tr><td colspan="5" class="muted">No codes yet.</td></tr>';
    document.querySelectorAll('[data-show]').forEach((b) => { b.onclick = () => showCode(ledger()[+b.dataset.show]); });
    document.querySelectorAll('[data-rev]').forEach((b) => { b.onclick = () => { const l2 = ledger(); l2[+b.dataset.rev].revoked = !l2[+b.dataset.rev].revoked; saveLedger(l2); renderLedger(); renderRevoked(); }; });
  }
  function renderRevoked() {
    const ids = ledger().filter((e) => e.revoked).map((e) => e.id);
    $('revokedJson').textContent = JSON.stringify({ note: 'Code ids listed here stop working in the game (for example a refunded or leaked code).', ids }, null, 2);
  }
  $('copyRevoked').onclick = () => copy($('revokedJson').textContent);
  const download = (name, text, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); };
  $('exportJson').onclick = () => download('puffling-codes.json', JSON.stringify(ledger(), null, 2), 'application/json');
  $('exportCsv').onclick = () => {
    const rows = [['created', 'gift', 'for', 'status', 'id', 'link']].concat(ledger().map((e) => [new Date(e.created).toISOString(), e.what, e.note || '', e.revoked ? 'off' : 'active', e.id, linkFor(e.code)]));
    download('puffling-codes.csv', rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n'), 'text/csv');
  };
  $('importJson').onchange = async (ev) => {
    try {
      const incoming = JSON.parse(await ev.target.files[0].text());
      const l = ledger(), have = new Set(l.map((e) => e.id));
      for (const e of incoming) if (e && e.id && e.code && !have.has(e.id)) l.push(e);
      l.sort((x, y) => y.created - x.created); saveLedger(l); renderLedger(); renderRevoked(); flash(`Imported ${incoming.length} codes`);
    } catch { alert("That file isn't a Pufflings codes backup."); }
  };

  // ---------- seasons + plans ----------
  function renderSeasons() {
    const drawn = (k) => pets.species[k] ? `✓ ${esc(pets.species[k].name)}` : `<span class="muted">${esc(k)} (needs art)</span>`;
    const now = new Date(), from = new Date(now.getFullYear(), now.getMonth(), 1), to = new Date(now.getFullYear() + 2, now.getMonth(), 1);
    const rows = [];
    for (const s of seasons.seasons || []) {
      const first = s.firstYear || seasons.cycleStart || now.getFullYear();
      const [sm, sd] = s.start.split('-').map(Number), [em, ed] = s.end.split('-').map(Number);
      for (let Y = now.getFullYear() - 1; Y <= now.getFullYear() + 2; Y++) {
        if (Y < first) continue;
        const start = new Date(Y, sm - 1, sd), end = new Date((em < sm || (em === sm && ed < sd)) ? Y + 1 : Y, em - 1, ed, 23, 59);
        if (end < from || start >= to) continue;
        const cyc = (Y - first) % s.years.length;
        rows.push({ s, start, end, cyc, eggs: [...new Set([...(s.years[cyc] || []), ...(s.encore || [])])], live: now >= start && now <= end });
      }
    }
    rows.sort((a, b) => a.start - b.start);
    const fmt = (d) => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
    $('seasons').innerHTML = rows.map((r) => `<tr><td>${r.s.e} ${esc(r.s.n)}${r.live ? '<br><span class="pill">now</span>' : ''}</td>
      <td>${fmt(r.start)} →<br>${fmt(r.end)}</td><td>Year ${r.cyc + 1}</td><td>${r.eggs.map(drawn).join('<br>')}</td></tr>`).join('');
  }
  function renderPlans() {
    $('plans').innerHTML = Object.values(CFG.plans).map((p) => `<p><strong>${p.e} ${esc(p.n)}</strong> · ${esc(p.price)}<br><span class="muted">${p.perks.map(esc).join(' · ')}</span></p>`).join('')
      + Object.values(CFG.packs).map((p) => `<p><strong>${p.e} ${esc(p.n)}</strong> · ${esc(p.price)}<br><span class="muted">${esc(p.desc)}</span></p>`).join('');
  }
  function renderAll() { $('optBox').innerHTML = optionsFor($('kind').value); renderLedger(); renderRevoked(); renderSeasons(); renderPlans(); }

  // ---------- auto sign-in ----------
  const saved = sessionStorage.getItem(KEYSTORE) || localStorage.getItem(KEYSTORE);
  if (saved) {
    try { const s = JSON.parse(saved); signIn(s.email, s.key, !!localStorage.getItem(KEYSTORE)).catch(() => {}); } catch { /* ignore */ }
  }
})();
