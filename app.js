'use strict';
// Fruit Flop: 6-max preflop trainer (vanilla JS, Rive characters)
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const POS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'];
const R = 'AKQJT98765432';
const HANDS = [];
for (let i = 0; i < 13; i++) for (let j = 0; j < 13; j++) HANDS.push(i === j ? R[i] + R[j] : i < j ? R[i] + R[j] + 's' : R[j] + R[i] + 'o');
// spot label from the real line (user 12-17: a 3-way all-in + call must not read as a plain 3-bet): every action since the hero last acted,
// e.g. 'Open', 'vs CO open + BTN call', 'vs SB all-in + BB call', 'vs BB squeeze'
const typeName = sp => {
  if (sp.type === 'push') return 'Shove?';
  const line = sp.line.filter(x => !/:Fold$/.test(x)), last = line.map(x => x.split(':')[0]).lastIndexOf(sp.hero);
  const after = line.slice(last + 1);
  if (!after.length) return sp.type === 'RFI' ? 'Open' : TYPE[sp.type] || sp.type;
  let raised = line.slice(0, last + 1).some(x => /:(Raise|Limp|3-bet|4-bet|5-bet|All-in)/.test(x));
  const words = after.map((x, k) => {
    const [who, a] = x.split(':'), v = a.split(' ')[0];
    const w = v === 'Raise' ? (raised ? 'raise' : 'open') : v === '3-bet' && k === 0 && last >= 0 && /:Call/.test(line[last]) ? 'squeeze' : v.toLowerCase();
    if (/^(Raise|3-bet|4-bet|5-bet|All-in)$/.test(v)) raised = true;
    return who + ' ' + w;
  });
  return 'vs ' + words.join(' + ');
};
const TYPE = { RFI: 'Open', vs_open: 'vs Open', vs_open_callers: 'Squeeze spot', vs_3bet: 'vs 3-bet', vs_3bet_multi: 'vs 3-bet', vs_squeeze: 'vs Squeeze', cold_4bet: 'Cold 4-bet', vs_4bet: 'vs 4-bet', vs_4bet_other: 'vs 4-bet', vs_jam: 'vs All-in', push: 'Shove?', call_push: 'vs Shove' };
const TABLES = [   // Casino > Cash rows by street (Preflop now; Flop/Turn/River later): 100 > 60 > 40 > 20 > a final table with every stack
  { id: 'starter', row: 'Preflop', name: 'Starter table', sub: '100bb · open', mark: '♣', felt: '#E4F2D6', data: 'cash', filter: s => s.st === 100 && s.type === 'RFI' },
  { id: 'cash', name: 'Cash 100', sub: '100bb · open, call, 3-bet, 4-bet, all-in', mark: '100', felt: '#CFE6CF', data: 'cash', filter: s => s.st === 100 },
  { id: 'short', name: 'Cash 60', sub: '60bb · open, call, 3-bet, 4-bet, all-in', mark: '60', felt: '#D9E8C4', data: 'cash', filter: s => s.st === 60 },
  { id: 'c40', name: 'Cash 40', sub: '40bb · open, call, 3-bet, 4-bet, all-in', mark: '40', felt: '#E2E8B8', data: 'cash', filter: s => s.st === 40 },
  { id: 'c20', name: 'Cash 20', sub: '20bb · open, call, 3-bet, all-in', mark: '20', felt: '#EBDDA8', data: 'cash', filter: s => s.st === 20 },
  { id: 'alley', name: 'Back Alley', sub: '20-100bb · every spot', mark: '🌙', felt: '#3A3440', data: 'cash' },
  ...[100, 60, 40, 20].map((st, i) => ({ id: 'f' + st, row: i ? undefined : 'Flop', name: 'Flop ' + st, sub: st + 'bb · heads-up, check, bet, call, raise', mark: st, felt: '#BFD7FF', flop: 1, st: [st] })),
  ...[100, 60, 40, 20].map((st, i) => ({ id: 'u' + st, row: i ? undefined : 'Turn', name: 'Turn ' + st, sub: st + 'bb · heads-up, check, bet, call, raise', mark: st, felt: '#C9D2F5', flop: 1, turn: 1, dir: 'turn', src: 'flop', st: [st] })),   // turn tables (user 12-21): Pro, like the flop
  { id: 'r100', row: 'River', name: 'River 100', sub: '100bb · heads-up, check, bet, call, raise', mark: 100, felt: '#BFD7FF', flop: 1, river: 1, dir: 'river', src: 'flop', st: [100] },
  { id: 'river', name: 'River 20-60', sub: '20-60bb · river', mark: '♠', felt: '#BFD7FF', soon: true },
  { id: 'hu', row: 'More tables', name: 'Heads-up', sub: '20-100bb · two players, every street', mark: 'HU', felt: '#E8D4F5', soon: true },   // user 12-22: coming soon
  { id: 'max3', name: '3-max', sub: '20-100bb · three players, every street', mark: '3', felt: '#F5E0C8', soon: true },
  { id: 't100', kind: 'tourney', row: 'Preflop', name: 'Tourney 100', sub: '100bb · open, limp, call, 3-bet, 4-bet, all-in', mark: '100', felt: '#FFF0B8', data: 't100', dead: 1 },
  { id: 'tourney', kind: 'tourney', name: 'Tourney 40', sub: '40bb · open, limp, call, 3-bet, 4-bet, all-in', mark: '40', felt: '#FFE08A', data: 'tourney', dead: 1, filter: s => s.st === 40 },
  { id: 'tmid', kind: 'tourney', name: 'Tourney 25', sub: '20-25bb · open, limp, call, 3-bet, all-in', mark: '25', felt: '#FFD3A0', data: 'tourney', dead: 1, filter: s => s.st === 20 || s.st === 25 },
  { id: 't15', kind: 'tourney', name: 'Tourney 15', sub: '15bb · open, limp, call, 3-bet, all-in', mark: '15', felt: '#FFC4A0', data: 'tourney', dead: 1, filter: s => s.st === 15 },
  { id: 'tpush', kind: 'tourney', name: 'Push/Fold 10', sub: '4-10bb · all-in, call, SB limp', mark: '10', felt: '#FFB8A0', data: 'tourney', dead: 1, filter: s => s.st <= 10 },
  { id: 'tmain', kind: 'tourney', name: 'Main Event', sub: '4-40bb · every spot', mark: '🏆', felt: '#2E2A3A', data: 'tourney', dead: 1 },
  { id: 'bubble', kind: 'tourney', row: 'ICM', pro: 1, name: 'Bubble', sub: '10-30bb · all-in, call (ICM)', mark: 'ICM', felt: '#FFC9B8', data: 'icm', dead: 1, filter: s => s.sc.startsWith('bubble') },
  { id: 'ftable', kind: 'tourney', pro: 1, name: 'Final table', sub: '8-40bb · all-in, call (ICM)', mark: 'FT', felt: '#FFB0A0', data: 'icm', dead: 1, filter: s => s.sc.startsWith('final') },
  ...[40, 25, 20, 15].map((st, i) => ({ id: 'tf' + st, kind: 'tourney', row: i ? undefined : 'Flop', name: 'Flop ' + st, sub: st + 'bb · heads-up, BB ante, check, bet, call, raise', mark: st, felt: '#BFD7FF', flop: 1, dir: 'tflop', st: [st] })),
  ...[40, 25, 20, 15].map((st, i) => ({ id: 'tu' + st, kind: 'tourney', row: i ? undefined : 'Turn', name: 'Turn ' + st, sub: st + 'bb · heads-up, BB ante, check, bet, call, raise', mark: st, felt: '#C9D2F5', flop: 1, turn: 1, dir: 'turn', src: 'tflop', st: [st] })),   // turn tables (user 12-21): Pro, like the flop
  { id: 'triver', kind: 'tourney', row: 'River', name: 'River tables', sub: '15-40bb · river', mark: '♠', felt: '#BFD7FF', soon: true },
];
// seats clockwise from hero; x/head = scene coords of the head centre, S = canvas size, bx/by = bet spot on the felt
const GEO = [
  { name: 'You', hero: true, bx: 195, by: 452 },
  { name: 'Jun', x: 38, head: 372, S: 164, bx: 100, by: 404 },
  { name: 'Theo', x: 84, head: 214, S: 132, bx: 126, by: 300 },
  { name: 'Mika', x: 195, head: 152, S: 116, bx: 195, by: 262 },
  { name: 'Dex', x: 306, head: 214, S: 132, bx: 264, by: 300 },
  { name: 'Rosa', x: 352, head: 372, S: 164, bx: 290, by: 404 }
];
const RUN = 10;   // hands per run (user 12-21: 10)

// ---------- storage ----------
const store = {
  get() { try { return JSON.parse(localStorage.getItem('ppals') || '{}'); } catch (e) { return {}; } },
  set(p) { try { localStorage.setItem('ppals', JSON.stringify(Object.assign(store.get(), p))); } catch (e) {} }
};
const opt = k => store.get()[k] !== false;
if (store.get().locks === false && store.get().dev === undefined) store.set({ dev: true });   // old 'Locks off' = developer mode (everything open)
const NATIVE = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());   // the store app (Android/iOS), not the web app
const unlocked = () => store.get().dev === true;
// in the store app, turning developer mode on asks for the owner's code (only its salted SHA-256 is here), so it cannot hand out Pro (12-22)
const DEV_HASH = '684c768d46913bf5e2d628ac337f1e8ec9fdae4c660a0b762102f549fcea93d8';
function askDevCode() {   // the WebView in the store app has no prompt(): a small field under the switches instead
  return new Promise(res => {
    const f = document.createElement('form'); f.className = 'devCode';
    f.innerHTML = '<input type="password" autocomplete="off" placeholder="Developer code"><button>OK</button>';
    $('#setNote').before(f); const i = f.querySelector('input'); i.focus();
    f.onsubmit = e => { e.preventDefault(); f.remove(); res(i.value); };
  });
}
async function devCodeOk() {
  const c = ((await askDevCode()) || '').trim().toLowerCase(); if (!c) return false;
  try { const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('fruitflop-dev:' + c)); return [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join('') === DEV_HASH; } catch (e) { return false; }
}
const togOn = k => k === 'dev' ? store.get().dev === true : opt(k);                                    // settings: Locks off = every table, chapter and talk open
// best run per table in store.best (a run of PASS% or more counts as a good run)
const PASS = 80;
const bestOf = id => (store.get().best || {})[id] || 0;

// ---------- Juice + Pro (user 12-17): every table entry, new lesson and Bar story costs 1 Juice ----------
// Juice refills 1 every 10 minutes up to 10. Pro (monthly / yearly) = unlimited Juice, Range Lab, flop tables. Developer mode acts as Pro.
const JUICE_MAX = 10, JUICE_MS = 6e5;   // 1 every 10 minutes (user 12-22: an hour was too slow); counted from the clock, so it refills while the app is closed too
const isPro = () => store.get().pro === true || unlocked();
function juice() {
  const sv = store.get(); let n = sv.juice == null ? JUICE_MAX : sv.juice, t = sv.juiceT || Date.now();
  if (n < JUICE_MAX) { const k = Math.floor((Date.now() - t) / JUICE_MS); if (k > 0) { n = Math.min(JUICE_MAX, n + k); t = n >= JUICE_MAX ? Date.now() : t + k * JUICE_MS; store.set({ juice: n, juiceT: t }); } }
  return n;
}
const nextJuice = () => { const t = store.get().juiceT || Date.now(), m = Math.max(1, Math.ceil((JUICE_MS - (Date.now() - t)) / 6e4)); return m >= 60 ? '1h' : m + 'm'; };
function spendJuice(ok) {
  if (isPro()) return ok();
  const n = juice(); if (n <= 0) { sfx('nope'); buzz([20, 30, 20]); return showPro('juice'); }
  store.set({ juice: n - 1, juiceT: n >= JUICE_MAX ? Date.now() : store.get().juiceT || Date.now() });
  paintJuice(); sfx('pop'); ok();
}
// Pro changed (developer mode, a purchase, or the store's purchase list at launch/resume): repaint what depends on it
// privacy policy links: in the store app a link to another site opens the phone's browser (Capacitor hands navigations off the app to
// the system); target=_blank alone opens nothing inside the web view
document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a.privacy'); if (a && NATIVE) { e.preventDefault(); location.href = a.href; } });
function repaintPro() { paintJuice(); if (current === 'lobby') drawLobby(); }
function paintJuice() {
  const b = $('#juice'); if (!b) return;
  const show = ['home', 'lobby', 'academy', 'place'].includes(current);
  b.classList.toggle('hidden', !show); if (!show) return;
  if (isPro()) { b.innerHTML = '🧃 <b>∞</b><small>PRO</small>'; return; }
  const n = juice(); b.innerHTML = `🧃 <b>${n}</b>/${JUICE_MAX}${n < JUICE_MAX ? `<small>+1 in ${nextJuice()}</small>` : ''}`;
}
function showPro(why) {
  const n = juice();
  $('#proWhy').textContent = { juice: 'Out of Juice. It refills 1 every 10 minutes, or go Pro and never wait.', lab: 'Each Range Lab spot costs 1 Juice after your free visit. Pro keeps it open.', flop: 'Flop, turn and river tables are part of Pro.', icm: 'ICM tables are part of Pro.' }[why] || 'Train without limits.';
  $('#proJ').innerHTML = isPro() ? 'Pro is on' : `🧃 ${n}/${JUICE_MAX}${n < JUICE_MAX ? ` · next in ${nextJuice()}` : ''}`;
  $('#proNote').textContent = 'Juice refills 1 every 10 minutes, up to 10.';
  $('#proSheet').classList.remove('hidden'); reactRv('proRv', 'F_Hero', why === 'juice' ? 'cry' : 'wave');   // your peach peeks over the sheet
}
setInterval(paintJuice, 30000);
// tables open in order inside each lobby row (user 12-21): a table opens once the one before it had a perfect run (10/10).
// The first table of a row is always open; developer mode opens everything. Flop/turn/river and ICM tables also need Pro.
function prevTable(T) {
  const K = T.kind || 'cash'; let prev = null, row = null;
  for (const t of TABLES) {
    if ((t.kind || 'cash') !== K) continue;
    if (t.row && t.row !== row) { row = t.row; prev = null; }
    if (t === T) return prev;
    if (!t.soon) prev = t;
  }
  return null;
}
const cleared = T => { const p = prevTable(T); return !p || unlocked() || bestOf(p.id) >= 100 || bestOf(T.id) > 0; };   // a table you already played stays open
function saveBest(id, pct) { const b = Object.assign({}, store.get().best || {}); if (pct > (b[id] || 0)) { b[id] = pct; store.set({ best: b }); return true; } return false; }

// ---------- scale to screen ----------
// The app may draw under the phone's status and navigation bars (Android 15+ edge-to-edge, viewport-fit=cover): keep the stage inside
// the safe area (user 12-22: the top bar sat under the clock), centred in what is left, and paint the edges in the colour of the screen
const SAFE = document.createElement('div');
SAFE.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
document.body.appendChild(SAFE);
function fit() {
  const c = getComputedStyle(SAFE), [t, r, b, l] = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(c['padding' + k]) || 0);
  const W = innerWidth - l - r, H = innerHeight - t - b, s = Math.min(W / 390, H / 844), st = $('#stage');
  st.style.left = (l + W / 2) + 'px'; st.style.top = (t + Math.max(0, (H - 844 * s) / 2)) + 'px';
  st.style.transform = `translateX(-50%) scale(${s})`;
}
addEventListener('resize', fit); fit(); setTimeout(fit, 300);
// the bands around the stage take the colour of what is on screen (dark Bar/Gallery/Lab, paper Academy, night street...). A point can sit on
// a drawn canvas (the street sky), so canvases are read pixel by pixel; otherwise the first opaque background under the point counts.
const PAPER = 'rgb(243, 238, 228)';
function pixelAt(e, x, y) {   // an opaque pixel of canvas e under the point, or ''
  if (!e.width) return '';
  const r = e.getBoundingClientRect(); if (x < r.left || x >= r.right || y < r.top || y >= r.bottom) return '';
  try { const d = e.getContext('2d').getImageData(Math.min(e.width - 1, (x - r.left) / r.width * e.width | 0), Math.min(e.height - 1, (y - r.top) / r.height * e.height | 0), 1, 1).data;
    return d[3] > 250 ? `rgb(${d[0]}, ${d[1]}, ${d[2]})` : ''; } catch (err) { return ''; }
}
function colAt(x, y) {
  for (const e of document.elementsFromPoint(x, y)) {
    if (e === document.body || e === document.documentElement) break;
    let c = e.tagName === 'CANVAS' && pixelAt(e, x, y); if (c) return c;
    // canvases with pointer-events:none (the street sky #streetSky, Rive rooms like the lobby's) are not hit-tested: read the
    // element's own child canvases, the one drawn on top first, before its background colour
    for (const k of [...e.children].reverse()) if (k.tagName === 'CANVAS' && getComputedStyle(k).pointerEvents === 'none' && getComputedStyle(k).visibility !== 'hidden' && (c = pixelAt(k, x, y))) return c;
    const bg = getComputedStyle(e).backgroundColor; if (/^rgb\(/.test(bg)) return bg;   // opaque colours only (see-through ones are rgba)
  }
  return PAPER;
}
const hexOf = c => '#' + c.match(/\d+/g).slice(0, 3).map(v => (+v).toString(16).padStart(2, '0')).join('').toUpperCase();
let barCol = '';
setInterval(() => {
  if (document.hidden) return;
  const r = $('#stage').getBoundingClientRect(), top = colAt(r.left + r.width / 2, r.top + 3), mid = colAt(r.left + 3, r.top + r.height / 2), bot = colAt(r.left + r.width / 2, r.bottom - 3);
  // web page around the stage: top colour above, the screen's edge colour beside, bottom colour below
  const bg = `linear-gradient(${top} 0 ${r.top}px, ${mid} ${r.top}px ${r.bottom}px, ${bot} ${r.bottom}px)`;
  if (document.documentElement.style.background !== bg) { document.documentElement.style.background = bg; document.body.style.background = 'transparent'; }
  // store app: the system bar areas outside the web view (Android pads the web view there) take the top / bottom colours through the
  // app's own FFNative plugin (MainActivity.java); the status bar icons turn light on dark screens
  const key = top + bot; if (!NATIVE || key === barCol) return; barCol = key;
  const P = Capacitor.Plugins || {}, [R, G, B] = top.match(/\d+/g).map(Number);
  if (P.FFNative) P.FFNative.setBars({ top: hexOf(top), bottom: hexOf(bot) }).catch(() => {});
  if (P.StatusBar) { P.StatusBar.setBackgroundColor({ color: hexOf(top) }).catch(() => {}); P.StatusBar.setStyle({ style: R * .3 + G * .59 + B * .11 < 140 ? 'DARK' : 'LIGHT' }).catch(() => {}); }   // DARK = light icons
}, 500);

// ---------- sound ----------
let AC;
function sfx(kind) {
  if (!opt('sfx')) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const t = AC.currentTime;
    const beep = (fq, d, len, type, vol) => {
      const o = AC.createOscillator(), g = AC.createGain();
      o.type = type; o.frequency.value = fq;
      g.gain.setValueAtTime(0.0001, t + d); g.gain.exponentialRampToValueAtTime(vol, t + d + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + d + len);
      o.connect(g); g.connect(AC.destination); o.start(t + d); o.stop(t + d + len + 0.05);
    };
    const noise = (d, len, f1, f2, vol) => {
      const n = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), ch = n.getChannelData(0);
      for (let k = 0; k < ch.length; k++) ch[k] = (Math.random() * 2 - 1) * (1 - k / ch.length);
      const src = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain();
      src.buffer = n; bp.type = 'bandpass'; bp.Q.value = 1.2;
      bp.frequency.setValueAtTime(f1, t + d); bp.frequency.exponentialRampToValueAtTime(f2, t + d + len);
      g.gain.value = vol; src.connect(bp); bp.connect(g); g.connect(AC.destination); src.start(t + d);
    };
    const swish = (d, len, f1, f2, vol) => {   // soft card slide: noise that swells and fades (no hard attack)
      const n = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), ch = n.getChannelData(0);
      for (let k = 0; k < ch.length; k++) { const p = k / ch.length; ch[k] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.pow(p, 0.6)) * (1 - p * 0.4); }
      const src = AC.createBufferSource(), bp = AC.createBiquadFilter(), hp = AC.createBiquadFilter(), g = AC.createGain();
      src.buffer = n; bp.type = 'bandpass'; bp.Q.value = 0.8; hp.type = 'highpass'; hp.frequency.value = 700;
      bp.frequency.setValueAtTime(f1, t + d); bp.frequency.exponentialRampToValueAtTime(f2, t + d + len);
      g.gain.value = vol; src.connect(hp); hp.connect(bp); bp.connect(g); g.connect(AC.destination); src.start(t + d);
    };
    const v = 1 + (Math.random() - 0.5) * 0.08;          // small pitch variation so repeats differ
    const chip = (d, f, vol) => { beep(f * v, d, 0.04, 'triangle', vol); noise(d, 0.035, 5200 * v, 3800, vol * 2.2); };
    const S = {
      tap: () => beep(1600 * v, 0, 0.05, 'triangle', 0.05),
      back: () => { beep(1200 * v, 0, 0.05, 'triangle', 0.05); beep(900 * v, 0.05, 0.06, 'triangle', 0.04); },
      pop: () => { beep(500 * v, 0, 0.08, 'sine', 0.12); beep(900 * v, 0.04, 0.1, 'sine', 0.1); },
      deal: () => [0, 0.17].forEach((d, i) => { swish(d, 0.15, 1400 * v, 3600 * v, 0.28 - i * 0.04); beep(2400 * v, d + 0.14, 0.012, 'triangle', 0.012); }),
      flip: () => { swish(0, 0.1, 3200 * v, 1500 * v, 0.22); beep(1800 * v, 0.09, 0.01, 'triangle', 0.01); },
      fold: () => noise(0, 0.22, 900, 3200, 0.3),
      check: () => { noise(0, 0.03, 300, 200, 0.9); noise(0.11, 0.03, 300, 200, 0.8); },
      call: () => chip(0, 3000, 0.09),
      raise: () => [0, 0.06, 0.12].forEach((d, i) => chip(d, 3000 - i * 250, 0.09)),
      raise3: () => [0, 0.05, 0.1, 0.15, 0.2].forEach((d, i) => chip(d, 2900 - i * 200, 0.1)),
      allin: () => { for (let i = 0; i < 12; i++) chip(i * 0.035 + Math.random() * 0.02, 2400 + Math.random() * 1400, 0.08); noise(0, 0.5, 600, 2400, 0.25); beep(110, 0.05, 0.5, 'sine', 0.25); },
      think: () => { beep(2000 * v, 0, 0.02, 'square', 0.02); beep(2000 * v, 0.25, 0.02, 'square', 0.015); },
      theo: () => [0, 0.08, 0.16].forEach((d, i) => beep((520 - i * 40) * v, d, 0.07, 'sawtooth', 0.05)),
      turn: () => { beep(880, 0, 0.12, 'triangle', 0.12); beep(1320, 0.1, 0.18, 'triangle', 0.12); },
      good: () => { beep(660 * v, 0, 0.16, 'sine', 0.2); beep(880 * v, 0.08, 0.16, 'sine', 0.2); beep(1320 * v, 0.16, 0.3, 'sine', 0.2); chip(0.3, 3400, 0.08); },
      mix: () => { beep(600 * v, 0, 0.18, 'sine', 0.16); beep(750 * v, 0.1, 0.22, 'sine', 0.16); },
      bad: () => { beep(220 * v, 0, 0.18, 'triangle', 0.14); beep(165 * v, 0.14, 0.32, 'triangle', 0.14); },
      nope: () => beep(200, 0, 0.15, 'square', 0.06),
      coin: () => { beep(1975 * v, 0, 0.08, 'square', 0.05); beep(2637 * v, 0.07, 0.25, 'square', 0.05); },
      buy: () => { noise(0, 0.05, 3000, 2000, 0.3); beep(1568, 0.06, 0.12, 'triangle', 0.15); beep(2093, 0.14, 0.4, 'triangle', 0.15); [0.2, 0.26, 0.32].forEach(d => chip(d, 3600, 0.06)); },
      unlock: () => { noise(0, 0.6, 400, 4000, 0.2); [784, 988, 1175, 1568, 1976].forEach((f, i) => beep(f, 0.15 + i * 0.07, 0.4, 'sine', 0.08)); },
      peek: () => noise(0, 0.25, 3000, 900, 0.18),
      cut: () => { noise(0, 0.05, 6000, 4000, 0.4); noise(0.12, 0.05, 6500, 4500, 0.4); },
      bell: () => [0, 0.02].forEach((d, i) => beep(i ? 2637 : 1319, d, 1.2, 'sine', 0.12)),
      wah: () => [392, 370, 349, 330].forEach((f, i) => beep(f / 2, i * 0.3, i === 3 ? 0.9 : 0.3, 'triangle', 0.14))
    };
    (S[kind] || S.tap)();
  } catch (e) {}
}
const buzz = p => { if (opt('vibe')) try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
// ---------- music: one track per screen, 1.2 s crossfades, each track resumes where it left off ----------
const TRACK = { lobby: 'lobby_neon_lounge', academy: 'academy_study_hall', starter: 'starter_felt_doodles', cash: 'cash_smoke_room', tourney: 'tourney_final_table',
  alley: 'alley_back_room' };
const music = { el: {}, want: null, vol: {} };
const PLACE_TRACK = { bar: 'alley', museum: 'starter', lab: 'academy' };   // each place its own music, so leaving it is heard (user 12-22)
function wantTrack() {
  if (current === 'place') return PLACE_TRACK[window.PLACE_KIND] || 'lobby';
  return { tut: 'academy', academy: 'academy', table: !G.T ? 'starter' : TRACK[G.T.id] ? G.T.id : G.T.kind || 'cash' }[current] || 'lobby';
}
function trackEl(k) {
  if (!music.el[k]) { const a = new Audio('audio/' + TRACK[k] + '.mp3'); a.loop = true; a.volume = 0; music.el[k] = a; }
  return music.el[k];
}
addEventListener('pointerdown', () => { music.ok = true; bgm(); }, { once: true, capture: true });   // no audio download before the first tap
function bgm() {
  try {
    const on = opt('music') && music.ok, k = on ? wantTrack() : null;
    if (k && k !== music.want) { const a = trackEl(k); a.play().catch(() => {}); }
    music.want = k;
  } catch (e) {}
}
setInterval(() => {   // fade every track toward its target volume
  bgm();
  for (const [k, a] of Object.entries(music.el)) {
    const target = k === music.want && !document.hidden ? (music.vol[k] || 0.35) * (music.duck || 1) : 0;
    if (target === 0 && (!opt('music') || document.hidden || music.fixed)) { if (!a.paused) a.pause(); continue; }   // off, in the background, or no fading here: stop at once
    const v = Math.max(0, Math.min(1, a.volume + Math.sign(target - a.volume) * Math.min(Math.abs(target - a.volume), 0.03)));
    a.volume = v; if (Math.abs(a.volume - v) > 0.01) music.fixed = true;   // some WebViews ignore volume: then never let two tracks overlap
    if (target === 0 && a.volume === 0 && !a.paused) a.pause();
    else if (target > 0 && a.paused && music.ok) a.play().catch(() => {});
  }
}, 40);
// leaving the app: stop the music at once. Timers can be frozen in the background, so this cannot wait for the fade loop above
const hush = () => { for (const a of Object.values(music.el)) { a.volume = 0; if (!a.paused) a.pause(); } };
document.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else bgm(); });
addEventListener('pagehide', hush); document.addEventListener('pause', hush); document.addEventListener('resume', () => bgm());   // 'pause'/'resume' = Capacitor app events
function jingle(win) { if (!opt('music')) return; try { const a = new Audio('audio/jingle_' + (win ? 'win' : 'lose') + '.mp3'); a.volume = 0.6; music.duck = 0.25; a.play().catch(() => {}); setTimeout(() => (music.duck = 1), 2600); } catch (e) {} }
document.addEventListener('pointerdown', () => bgm(), { once: true });

// ---------- Rive cast ----------
let riveBuf = null;
// the cast: cast.riv (binary, written by deploy_pages.sh; ~25% smaller gzipped, no base64 decode) or, where .riv is not served
// (dev checkout, some hosts), cast.js, which carries the same file as base64. rive.js (760KB) loads after first paint.
const loadJS = src => new Promise(r => { const sc = document.createElement('script'); sc.src = src; sc.onload = sc.onerror = r; document.head.appendChild(sc); });
const castB64 = () => loadJS('cast.js').then(() => { const s = atob(window.CAST_RIV || ''); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); window.CAST_RIV = null; return u.length ? u.buffer : null; });
const castRiv = fetch('cast.riv').then(x => x.ok && !/text|html/.test(x.headers.get('content-type') || '') ? x.arrayBuffer() : null).then(b => b && new Uint8Array(b, 0, 4).join() === '82,73,86,69' ? b : castB64()).catch(castB64);
const riveReady = Promise.all([loadJS('lib/rive.js'), castRiv]).then(([, b]) => { riveBuf = b; });
// backgrounds v2 (bg2.riv / bg2.js, design/rive/bg2): loaded the first time a room needs one. Settings "New backgrounds" off = the old cast.riv rooms
const b64buf = name => loadJS(name + '.js').then(() => { const k = name.toUpperCase() + '_RIV', s = atob(window[k] || ''); const u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); window[k] = null; return u.length ? u.buffer : null; });
let bg2P = null;
const bg2Buf = () => bg2P || (bg2P = fetch('bg2.riv').then(x => x.ok && !/text|html/.test(x.headers.get('content-type') || '') ? x.arrayBuffer() : null).then(b => b && new Uint8Array(b, 0, 4).join() === '82,73,86,69' ? b : b64buf('bg2')).catch(() => b64buf('bg2')));
const V2 = { CasinoBG: 'V2_CasinoBG', TourneyBG: 'V2_TourneyBG', AcademyBG: 'V2_AcademyBG', N_MuseumWall: 'V2_GalleryBG', LabBG: 'V2_LabBG', SkyBG: 'V2_SkyBG' };   // LabBG and SkyBG exist only in v2
const v2Name = ab => !opt('bg2') ? null : /^N_BG_/.test(ab) ? ab.replace('N_BG_', 'V2_BG_') : V2[ab] || null;
// a room background: the v2 artboard when there is one, else the old cast.riv artboard
function makeBg(canvas, ab, layout) {
  const v = v2Name(ab);
  return riveReady.then(() => v ? bg2Buf() : null).then(buf => new Promise(res => {
    const src = buf || riveBuf; if (!src || !window.rive) return res(null);
    rive.RuntimeLoader.setWasmUrl('lib/rive.wasm');
    const o = { buffer: src.slice(0), artboard: buf ? v : ab, autoplay: true, canvas, onLoad: () => { r.resizeDrawingSurfaceToCanvas(); res(r); }, onLoadError: () => res(null) };
    if (layout) o.layout = layout;
    o.stateMachines = 'State Machine 1';   // bg2.riv: each V2_ artboard loops its ambient animation from State Machine 1
    const r = new rive.Rive(o);
  }));
}
// names on screen; the old names stay as internal ids (Rive artboards, voices, saved rivalry, bar.json)
const NICK = { Jun: 'Avo', Theo: 'Piney', Mika: 'Grapey', Dex: 'Blu', Rosa: 'Berry' }, nick = t => String(t).replace(/\b(Jun|Theo|Mika|Dex|Rosa)\b/g, n => NICK[n]);
const FRUIT = /^(Jun|Theo|Mika|Dex|Rosa)$/;   // the regulars are fruits: Rive F_<name> (Fruit VM think|raise|fold|correct|wrong|reset)
function makeRive(canvas, artboard, sm, bind) {
  if (FRUIT.test(artboard)) { artboard = 'F_' + artboard; sm = 'State Machine 1'; bind = true; }
  return riveReady.then(() => new Promise(res => {
    if (!riveBuf || !window.rive) return res(null);
    rive.RuntimeLoader.setWasmUrl('lib/rive.wasm');
    const r = new rive.Rive({ buffer: riveBuf.slice(0), artboard, stateMachine: sm || 'Seat', autoplay: true, autoBind: bind != null ? bind : !sm, canvas,
      onLoad: () => { r.resizeDrawingSurfaceToCanvas(); res(r); }, onLoadError: () => res(null) });
  }));
}

// ---------- animated screen backgrounds (Rive): built on first show, paused while hidden ----------
const BG = {};
function bgSync() {
  ['lobby', 'academy'].forEach(id => {
    const sc = $('#' + id), on = !sc.classList.contains('hidden');
    const ab = id === 'academy' ? 'AcademyBG' : (window.LOBBY === 'tourney' ? 'TourneyBG' : 'CasinoBG');
    let b = BG[id];
    if (on && (!b || b.ab !== ab)) {
      if (b && b.r) b.r.cleanup();
      let cv = sc.querySelector('.bgCv');
      if (!cv) { cv = document.createElement('canvas'); cv.className = 'bgCv'; sc.prepend(cv); }
      b = BG[id] = { ab, r: null };
      riveReady.then(() => window.rive && BG[id] === b && makeBg(cv, ab, new rive.Layout({ fit: rive.Fit.Cover, alignment: rive.Alignment.BottomCenter })).then(r => {
        if (!r) return; if (BG[id] !== b) return r.cleanup(); b.r = r; if ($('#' + id).classList.contains('hidden')) r.pause(); }));
    } else if (b && b.r) on ? b.r.play() : b.r.pause();
  });
}
new MutationObserver(bgSync).observe($('#lobby'), { attributes: true, attributeFilter: ['class'] });
new MutationObserver(bgSync).observe($('#academy'), { attributes: true, attributeFilter: ['class'] });

// ---------- character lines + synthesized voice reactions (original, no samples) ----------
const LINES = {
  Theo: { type: 'Raises everything', pitch: 125, tell: ['I raise. You fold. Simple.', 'Any two cards can win, kid.', 'You 3-bet me? I 4-bet. Always.'],
    raise: ['Raise.', 'Bigger.', 'Let\'s dance.'], fold: ['Fine. This once.'], call: ['I\'ll look.'], win: ['Too easy.', 'Thanks for the chips!'], laugh: ['Hah! Called it.', 'Oof. Rookie move.'], wow: ['Lucky.', 'Hm. Not bad.'] },
  Jun: { type: 'Calls a lot', pitch: 150, tell: ['I just like to see flops, man.', 'Raising feels rude. I call.', 'Suited? I\'m in.'],
    raise: ['Uh… raise?'], fold: ['Nah.'], call: ['Call!', 'Sure, why not.'], win: ['Wait, I won?'], laugh: ['Haha, same, dude.'], wow: ['Whoa, nice.'] },
  Mika: { type: 'Folds a lot', pitch: 235, tell: ['I fold 90% of hands. The rest are aces.', 'If I raise, I have it. Believe me.', 'Patience is a strategy.'],
    raise: ['I have it.'], fold: ['*sigh* Fold.', 'Not today.'], call: ['…Fine.'], win: ['As planned.'], laugh: ['Tsk.'], wow: ['Hm. Correct.'] },
  Dex: { type: 'Plays the chart', pitch: 105, tell: ['I play the chart. Nothing personal.', 'Ranges, not hands.', 'You can\'t exploit balance.'],
    raise: ['Raise.'], fold: ['Fold.'], call: ['Call.'], win: ['Expected value.'], laugh: ['That\'s a leak.'], wow: ['Solid.'] },
  Rosa: { type: 'Never folds', pitch: 210, tell: ['I never fold a pair, honey.', 'You might be bluffing!', 'Call. Always call.'],
    raise: ['Ooh, raise!'], fold: ['Aww, fine.'], call: ['I call, sweetie!', 'Let\'s see it!'], win: ['Told you!'], laugh: ['Oh honey…'], wow: ['Ooh, clever!'] }
};
// kind: laugh | sigh | hmm | gasp | grunt | tell — a sawtooth "voice" through two formant filters
function voice(name, kind) {
  if (!opt('sfx') || !LINES[name]) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const P = LINES[name].pitch * (1 + (Math.random() - 0.5) * 0.06), t0 = AC.currentTime;
    if (kind === 'tell') kind = { Theo: 'laugh', Jun: 'hmm', Mika: 'sigh', Dex: 'hmm', Rosa: 'laugh' }[name];
    const out = AC.createGain(); out.gain.value = 0.5; out.connect(AC.destination);
    const syl = (d, len, f0, f1, vow, vol) => {                         // one voiced syllable
      const o = AC.createOscillator(), g = AC.createGain(), F = vow === 'a' ? [800, 1200] : vow === 'm' ? [300, 2200] : vow === 'o' ? [500, 900] : [400, 2000];
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t0 + d); o.frequency.exponentialRampToValueAtTime(f1, t0 + d + len);
      F.forEach((f, i) => { const bp = AC.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = f * (P > 180 ? 1.15 : 1); bp.Q.value = 6; const gg = AC.createGain(); gg.gain.value = i ? 0.5 : 1; o.connect(bp); bp.connect(gg); gg.connect(g); });
      g.gain.setValueAtTime(0.0001, t0 + d); g.gain.exponentialRampToValueAtTime(vol, t0 + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + len);
      g.connect(out); o.start(t0 + d); o.stop(t0 + d + len + 0.05);
    };
    const breath = (d, len, f1, f2, vol) => {
      const n = AC.createBuffer(1, AC.sampleRate * len, AC.sampleRate), ch = n.getChannelData(0);
      for (let k = 0; k < ch.length; k++) ch[k] = (Math.random() * 2 - 1) * Math.sin(Math.PI * k / ch.length);
      const s = AC.createBufferSource(), bp = AC.createBiquadFilter(), g = AC.createGain(); s.buffer = n; bp.type = 'bandpass'; bp.Q.value = 2;
      bp.frequency.setValueAtTime(f1, t0 + d); bp.frequency.exponentialRampToValueAtTime(f2, t0 + d + len); g.gain.value = vol; s.connect(bp); bp.connect(g); g.connect(out); s.start(t0 + d);
    };
    if (kind === 'laugh') for (let i = 0; i < 4; i++) { breath(i * 0.13, 0.05, 1800, 1500, 0.25); syl(i * 0.13 + 0.03, 0.09, P * (1.5 - i * 0.08), P * (1.35 - i * 0.08), 'a', 0.5); }
    else if (kind === 'sigh') { breath(0, 0.7, 1400, 500, 0.5); syl(0.05, 0.55, P * 1.2, P * 0.8, 'a', 0.12); }
    else if (kind === 'hmm') { syl(0, 0.22, P, P * 1.08, 'm', 0.35); syl(0.25, 0.35, P * 1.12, P * 0.9, 'm', 0.35); }
    else if (kind === 'gasp') { breath(0, 0.22, 900, 2600, 0.6); syl(0.04, 0.16, P * 1.6, P * 2, 'o', 0.2); }
    else if (kind === 'grunt') syl(0, 0.18, P * 0.9, P * 0.7, 'o', 0.45);
  } catch (e) {}
}

// hero / dealer reactions (Rive F_Hero, F_Dealer: Fruit VM think|correct|wrong|reset), built on first use
const heroMood = (v, loss) => v === 'good' ? (G.st.streak >= 3 && G.st.streak % 3 === 0 ? (G.st.streak % 2 ? 'smug' : 'wink') : ['correct', 'correct', 'nod', 'correct', 'cheer'][G.st.runN % 5]) : v === 'bad' ? (loss > 1.5 ? 'cry' : ['wrong', 'sink', 'wrong', 'shake'][G.st.runN % 4]) : ['shrug', 'nervous', 'tilt'][G.st.runN % 3];   // every third in a row is a smug one; a close call sweats; a big mistake (over 1.5 bb) cries
const REACT = {};
// n pieces of paper confetti falling inside sel (0 clears): run end on a pass, a lesson finished well
function confetti(sel, n) {
  const host = $(sel), C = ['#FF5A36', '#FFD04A', '#5BAE5B', '#3D7BFF', '#A678DE', '#FF9FB0']; if (!host) return; host.querySelectorAll('.cf').forEach(e => host.removeChild(e));
  if (n) host.insertAdjacentHTML('afterbegin', Array.from({ length: n }, (_, i) => `<i class="cf" style="left:${(i * 61 + 13) % 100}%;background:${C[i % 6]};--r:${(i * 97) % 360}deg;--x:${(i * 37) % 60 - 30}px;animation-delay:${((i * 53) % 90) / 100}s;animation-duration:${1.9 + (i % 5) * .22}s${i % 3 ? '' : ';border-radius:50%'}"></i>`).join(''));
}
function reactRv(id, ab, trig) {
  const cv = $('#' + id); if (!cv) return;
  const go = r => { r.play(); r.resizeDrawingSurfaceToCanvas(); fire(r, 'reset'); setTimeout(() => fire(r, trig), 60); };
  if (REACT[id]) return REACT[id].then(r => r && go(r));
  REACT[id] = makeRive(cv, ab, 'State Machine 1', true).then(r => (r && go(r), r));
}
// win / lose burst (Rive FX_Win chips + sparkles, FX_Lose chips fall in a puff): a one-shot canvas over your cards
function fx(win) {
  const cv = document.createElement('canvas'); cv.className = 'fxRv'; $('#table').appendChild(cv);
  makeRive(cv, win ? 'FX_Win' : 'FX_Lose', 'State Machine 1', false).then(r => setTimeout(() => { if (r) r.cleanup(); cv.remove(); }, 1200));
}
// a fruit on its feet: the chair fades out (view model number 'stand', 0 = seated, 100 = no chair)
function stand(r, on) { try { r.viewModelInstance.number('stand').value = on === false ? 0 : 100; } catch (e) {} }
function fire(r, name) { try { r && r.viewModelInstance && r.viewModelInstance.trigger(name).trigger(); } catch (e) {} }

// ---------- navigation ----------
let current = 'home';
function go(id) {
  sfx('tap');
  $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== id));
  current = id;
  if (id === 'lobby') drawLobby();
}
$$('[data-go]').forEach(b => b.onclick = () => go(b.dataset.go));
// system back (Android gesture, browser back): do what the screen's own ‹ does instead of closing the app (user 12-15)
const BACK = { place: '#place .topbar .icon', academy: '#acBack', tut: '#tutSkip', lobby: '#lobby [data-go]', table: '#leave' };
let backArmed = false;
const armBack = () => { if (!backArmed && BACK[current]) { history.pushState({ bc: 1 }, ''); backArmed = true; } };
// one back step: an open sheet or pop-up closes first; the table entry scene cannot be skipped (user 12-22). false = nothing left (the street)
function sysBack() {
  if ($('#ent') || (window.BC_STORY && BC_STORY.walking())) return true;   // also while the peach walks to a door (before the scene starts)
  const pop = $('.soonPop'); if (pop) { pop.remove(); return true; }
  for (const [sh, btn] of [['#settings', '#closeSet'], ['#proSheet', '#proClose']]) if (!$(sh).classList.contains('hidden')) { $(btn).click(); return true; }
  if (!$('#range').classList.contains('hidden')) { $('#range').classList.add('hidden'); return true; }
  if (BACK[current]) { $(BACK[current]).click(); return true; }
  return false;
}
addEventListener('popstate', () => { backArmed = false; sysBack(); armBack(); });
// store app: Android's back button goes through the Capacitor App plugin (without it the app closes at once); only the street closes the app
{ const A = NATIVE && Capacitor.Plugins && Capacitor.Plugins.App; if (A) A.addListener('backButton', () => { if (!sysBack()) A.exitApp(); }); }
{ const mo = new MutationObserver(() => setTimeout(() => { armBack(); paintJuice(); })); $$('.screen').forEach(s => mo.observe(s, { attributes: true, attributeFilter: ['class'] })); }   // screens only

// ---------- home ----------
$('#play').onclick = () => go('lobby');
$('#gear').onclick = () => { sfx('tap'); paintToggles(); $('#settings').classList.remove('hidden'); reactRv('setRv', 'F_Hero', 'wave'); };   // your peach looks over the sheet
$('#closeSet').onclick = () => { sfx('tap'); $('#settings').classList.add('hidden'); };
function paintToggles() { $$('.tog').forEach(t => t.classList.toggle('on', togOn(t.dataset.k))); }
$$('.tog').forEach(t => t.onclick = () => {
  const k = t.dataset.k, v = !togOn(k); store.set({ [k]: v }); sfx('tap');
  paintToggles(); REACT.setRv && REACT.setRv.then(r => fire(r, ({ music: ['sink', 'cheer'], sfx: ['shrug', 'nod'], vibe: ['nod', 'nervous'] }[k] || ['shrug', 'wow'])[+v]));   // and has an opinion on every switch
  if (k === 'music') bgm(); if (k === 'vibe' && v) buzz(20);
  if (k === 'bg2') { Object.keys(BG).forEach(id => { BG[id].r && BG[id].r.cleanup(); delete BG[id]; }); roomAb = null; }   // rooms rebuild with the other set next time they show
});
// hidden developer mode (everything open): tap the word "Sound" in Settings 10 times in a row; same again turns it off
{ let n = 0, t = 0;
  $('#sfxLab').onclick = async () => {
    clearTimeout(t); t = setTimeout(() => n = 0, 1500);
    if (++n < 10) return; n = 0;
    const v = !unlocked();
    if (v && NATIVE && !await devCodeOk()) { const e = $('#setNote'); e.textContent = 'Wrong code'; clearTimeout(e.t); e.t = setTimeout(() => e.textContent = '', 2000); return; } store.set({ dev: v }); repaintPro(); sfx(v ? 'unlock' : 'tap'); buzz(30);   // the ∞ PRO pill and the lobby locks change at once (12-22: the pill stayed until the next screen)
    const e = $('#setNote'); e.textContent = v ? 'Developer mode ON' : 'Developer mode OFF'; clearTimeout(e.t); e.t = setTimeout(() => e.textContent = '', 2000);
  }; }

// ---------- lobby ----------
function drawLobby() {
  const box = $('#tables'); box.innerHTML = '';
  const K = window.LOBBY || 'cash'; bgSync();
  $('#lobbyT').textContent = 'Casino';
  $$('#gymTabs button').forEach(b => b.classList.toggle('on', b.dataset.k === K));
  let row = null;
  TABLES.filter(T => (T.kind || 'cash') === K).forEach(T => {
    if (T.row && T.row !== row) { row = T.row; const h = document.createElement('div'); h.className = 'secT'; h.innerHTML = `<span>${row}</span>`; box.appendChild(h); }
    const best = bestOf(T.id), pro = !!(T.flop || T.pro), gate = !T.soon && !cleared(T), open = !T.soon && !gate && (!pro || isPro());   // in order; flop/turn/river and ICM tables = Pro (user 12-22)
    const b = document.createElement('button');
    b.className = 'tbl' + (T.soon ? ' soon' : open ? '' : ' locked');
    // a poker chip with the stack, the name with its depth, the moves you practise as one line of dots, and on the right what it costs and your best
    const [depth, moves = ''] = T.sub.split(' · '), dark = parseInt(T.felt.slice(1, 3), 16) < 128;
    const tag = T.soon ? '<span class="tg">Soon</span>' : gate ? '<span class="tg lk">🔒</span>' : !open ? '<span class="tg pro">PRO</span>' : isPro() ? '' : '<span class="tg">🧃 1</span>';
    const need = gate ? `<div class="need">Clear ${prevTable(T).name} 10/10 to open</div>` : '';
    b.innerHTML = `<div class="mk${dark ? ' dk' : ''}${String(T.mark).length > 2 ? ' l3' : ''}" style="--f:${T.felt}"><b>${T.mark}</b></div>
      <div class="tx"><div class="nm">${T.name} <small>${depth}</small></div><div class="sb">${moves.split(', ').map(m => `<i>${m}</i>`).join('')}</div>${need}</div>
      <div class="rt">${tag}${best ? `<em>${best}%</em>` : ''}</div>`;
    b.onclick = () => {
      const host = t => window.BC_HOST && BC_HOST('lobby', t);   // the pineapple at the top of the list reacts
      if (T.soon) { sfx('nope'); host('shrug'); return; }
      if (open) { host('correct'); return spendJuice(() => startTable(T)); }
      if (gate) { sfx('nope'); host('shake'); b.classList.remove('nudge'); void b.offsetWidth; b.classList.add('nudge'); return; }
      sfx('nope'); host('shake'); showPro(T.flop ? 'flop' : 'icm');
    };
    box.appendChild(b);
  });
}
$$('#gymTabs button').forEach(b => b.onclick = () => { if (window.LOBBY === b.dataset.k) return; sfx('tap'); window.LOBBY = b.dataset.k; store.set({ gym: b.dataset.k }); drawLobby(); });   // Gym: Cash | Tournament

// ---------- table ----------
const DATA = {};
const getJSON = f => fetch('data/' + f + '.json').then(r => r.json());
const loadData = k => DATA[k] || (DATA[k] = getJSON(k).catch(e => { delete DATA[k]; throw e; }));   // one request per file, shared by every caller
const G = { T: null, spots: [], byKey: {}, rives: [], timers: [], st: null };
const later = (ms, fn) => G.timers.push(setTimeout(fn, ms));
const kindOf = l => /^Fold/.test(l) ? 'fold' : /^(Call|Check|Limp)/.test(l) ? 'call' : /^All-in/.test(l) ? 'jam' : 'raise';

// each table has its own room (Rive N_BG_<id>, laptop Rive work); other tables use the generic TableBG
const ROOM = { starter: 'starter', cash: 'cash100', short: 'cash60', c40: 'cash40', c20: 'cash20', alley: 'alley', t100: 't100', tourney: 'tourney', tmid: 'tmid', t15: 't15', tpush: 'tpush', tmain: 'tmain' };
let roomR = null, roomAb = null;
function setRoom() {
  const bg = $('#roomBg'); if (!bg) return;
  const ab = G.T && ROOM[G.T.id] ? 'N_BG_' + ROOM[G.T.id] : 'TableBG';
  if (ab === roomAb) return; roomAb = ab;
  if (roomR) { roomR.cleanup(); roomR = null; }
  makeBg(bg, ab).then(r => { if (roomAb === ab) roomR = r; else if (r) r.cleanup(); });
}
// characters are built once and kept between hands; seatChars() moves them to seats
const CAST = ['Jun', 'Theo', 'Mika', 'Dex', 'Rosa'], CHARS = {};
function buildSeats() {
  if (Object.keys(CHARS).length) return Promise.resolve();
  const box = $('#seats');
  const bg = document.createElement('canvas'); bg.width = 780; bg.height = 1688; bg.id = 'roomBg';
  $('#cam').insertBefore(bg, box); setRoom();
  return Promise.all(CAST.map(name => {
    const c = document.createElement('canvas'); c.width = c.height = 400;
    box.appendChild(c); CHARS[name] = { canvas: c };
    return makeRive(c, name).then(r => (CHARS[name].rive = r));
  })).then(() => seatChars(CAST));
}
function seatChars(order) {
  GEO.slice(1).forEach((g, k) => {
    const ch = CHARS[order[k]]; g.name = order[k]; g.canvas = ch.canvas; g.rive = ch.rive;
    const c = ch.canvas; c.style.width = c.style.height = g.S + 'px';
    c.style.left = (g.x - g.S / 2) + 'px'; c.style.top = (g.head - 125 * g.S / 400) + 'px';
  });
}

// entry scenes: playCut(T) comes from entry.js

function startTable(T) {
  G.T = T; sfx('tap'); $('#board').classList.add('hidden'); $('#table').classList.toggle('flopT', !!T.flop);
  $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'table')); current = 'table';
  $('#curtain').classList.remove('off');
  const fp = $('#felt').querySelectorAll('path');
  fp[2].setAttribute('fill', T.felt === '#FFE08A' ? '#F4E2A8' : '#CFE6CF');
  fp[3].setAttribute('stroke', '#9FC49F');
  setRoom();
  if (T.flop) return Promise.all([loadData((T.dir || 'flop') + '/index'), buildSeats(), playCut(T), new Promise(r => setTimeout(r, 300))]).then(() => {
    G.st = { streak: 0, runN: 0, runPts: 0, runLoss: 0, wrong: [], deal: 0 }; $('#curtain').classList.add('off'); newFlopHand();
  });
  Promise.all([loadData(T.data), buildSeats(), playCut(T), new Promise(r => setTimeout(r, 300))]).then(([d]) => {
    G.spots = d.filter(s => s.acts.length > 1 && (!T.filter || T.filter(s)));
    G.byKey = {}; G.spots.forEach((s, i) => G.byKey[s.st + '|' + s.line.join('/')] = i);
    const sv = store.get();
    G.WK = T.id === 'starter' ? 'wrong_s' : T.kind === 'tourney' ? 'wrong_t' : 'wrong';
    G.st = { streak: 0, runN: 0, runPts: 0, runLoss: 0, wrong: sv[G.WK] || [], deal: 0 };
    $('#curtain').classList.add('off');
    newHand();
  });
}

function pickW(list) { let t = 0; for (const [, w] of list) t += w; let x = Math.random() * t; for (const [k, w] of list) if ((x -= w) <= 0) return k; return list[list.length - 1][0]; }
// how often a hand is dealt: obvious decisions (one action ~100% and far ahead in EV, e.g. AA or 72o) come rarely,
// close or mixed ones often
// edge(): how far the hand sits from the edge of the range (hands ranked by best non-fold EV; 0 = the last hand in / first out)
const EDGE = new Map();
function edge(sp, h) {
  let m = EDGE.get(sp);
  if (!m) {
    const n = sp.acts.length, live = []; for (let k = 0; k < sp.w.length; k += 2) live.push(sp.w[k]);
    const best = i => { let b = -1e9; for (let k = 1; k < n; k++) b = Math.max(b, sp.e[i * n + k]); return b; };
    live.sort((a, b) => best(b) - best(a)); const cut = live.filter(i => sp.f.charCodeAt(i * n) - 48 < 50).length;
    m = new Map(live.map((i, r) => [i, Math.abs(r - cut)])); EDGE.set(sp, m);
  }
  return m.get(h) ?? 99;
}
function hard(sp, h) {
  const n = sp.acts.length; let fmax = 0; const e = [];
  for (let k = 0; k < n; k++) { fmax = Math.max(fmax, sp.f.charCodeAt(h * n + k) - 48); e.push(sp.e[h * n + k] / 100); }
  e.sort((a, b) => b - a); const gap = e[0] - (e[1] ?? e[0]), d = edge(sp, h);
  const near = d <= 12 ? 2.5 : d <= 25 ? 1.3 : d <= 45 ? 0.6 : 0.3;   // edge-of-range hands come most (user 12-17: fewer AA / 72o)
  // frequency first: a hand the solver plays 100% one way is easy even when the EV gap is small
  if (fmax < 85) return 4 * near;                 // mixed: the spots worth practising
  if (fmax < 95) return 2 * near;
  if (gap < 0.05) return 1 * near;                // pure but a near-tie
  return 0.1 * near;                              // clear-cut: still shows up now and then
}
function deal() {
  const si = pickW(G.spots.map((s, i) => [i, s.bp])), S = G.spots[si], w = S.w, l = [];
  for (let k = 0; k < w.length; k += 2) if (!(S.x && S.x.includes(w[k]))) l.push([w[k], w[k + 1] * hard(S, w[k])]);   // x: unconverged hands, never dealt
  const hi = pickW(l);
  const h = HANDS[hi], SU = ['♠', '♥', '♦', '♣'];
  const a = Math.floor(Math.random() * 4); let b = a;
  if (h.length === 2 || h[2] === 'o') while (b === a) b = Math.floor(Math.random() * 4);
  const sp = G.spots[si], n = sp.acts.length, f = [], e = [];
  for (let k = 0; k < n; k++) { f.push(sp.f.charCodeAt(hi * n + k) - 48); e.push(sp.e[hi * n + k] / 100); }
  return { sp, h, s: [SU[a], SU[b]], f, e };
}
const posOf = g => POS[(POS.indexOf(G.q.sp.hero) + GEO.indexOf(g)) % 6];
const seatOf = pos => (POS.indexOf(pos) - POS.indexOf(G.q.sp.hero) + 6) % 6;

function newHand() {
  G.timers.forEach(clearTimeout); G.timers = [];
  const st = G.st;
  G.q = deal(); st.pick = -1; st.cut = -1; st.step = 0; st.peek = false; st.prem = 0; $('#hand').classList.remove('prem'); st.nosy = 0; st.inv = {}; st.acts = {}; st.deal++;
  const { sp } = G.q;
  $('#result').classList.add('hidden'); $('#range').classList.add('hidden'); $('#runEnd').classList.add('hidden');
  $('#runTxt').textContent = Math.min(st.runN + 1, RUN) + '/' + RUN; paintReview();
  $('#stackTag').innerHTML = `<b>${sp.st}</b>BB` + (G.T.dead ? ' <small>ante</small>' : '');
  { const t = sp.hero + ' · ' + typeName(sp), e = $('#spotTag'); e.textContent = t; e.classList.toggle('long', t.length > 26); }
  // ICM spots list only the seats still in the tournament: the others are empty chairs
  GEO.forEach((g, k) => { g.out = !!sp.stk && !(POS[(POS.indexOf(sp.hero) + k) % 6] in sp.stk); });
  GEO.slice(1).forEach(g => { fire(g.rive, 'reset'); if (g.canvas) g.canvas.style.opacity = g.out ? 0 : 1; });
  cam(null);
  // cards
  const cc = $('#cards'); cc.className = 'shut'; void cc.offsetWidth; cc.classList.add('deal');
  [['#c1', G.q.h[0], G.q.s[0]], ['#c2', G.q.h[1], G.q.s[1]]].forEach(([id, r, s]) => {
    const el = $(id); el.querySelector('b').textContent = r === 'T' ? '10' : r; el.querySelector('i').textContent = s; el.style.color = '♥♦'.includes(s) ? '#D3122F' : '#1B1A17';
  });
  drawActs(); drawTable(); prompt('Dealing…'); sfx(st.runN === 0 ? 'bell' : 'deal');
  // replay the action before the hero, one seat at a time
  let t = 500;
  sp.line.forEach(x => {
    const pos = x.slice(0, x.indexOf(':')), lab = x.slice(x.indexOf(':') + 1), kind = kindOf(lab), fold = kind === 'fold';
    const g = GEO[seatOf(pos)];
    if (g.out) return;
    later(t, () => { if (!fold) { fire(g.rive, 'think'); BC_TALK.watch(g); cam(g); sfx('think'); } prompt(g.hero ? 'Your first move…' : nick(g.name) + ' is thinking…'); st.thinking = pos; drawTable(); });
    t += fold ? 260 : 700;
    later(t, () => {
      st.thinking = null; sfx(fold ? 'fold' : kind === 'call' ? 'call' : kind === 'jam' ? 'allin' : /3-bet|4-bet/.test(lab) ? 'raise3' : 'raise'); if (!fold && g.name === 'Theo') later(200, () => sfx('theo'));
      fire(g.rive, fold ? 'fold' : 'raise');
      if (kind === 'jam') punch(2); else if (/3-bet|4-bet/.test(lab)) punch(1);
      BC_TALK.act(g, kind, lab);
      if (fold) later(450, () => { if (g.canvas) g.canvas.style.opacity = 0.45; });
      const amt = fold ? '' : lab.split(' ').pop();
      if (!fold) st.inv[pos] = +amt;
      st.acts[pos] = { kind, say: kind === 'jam' ? 'ALL IN!' : lab, amt }; st.last = pos; drawTable();
    });
    t += fold ? 160 : kind === 'jam' ? 2100 : 650;   // all-in: close-up from talk.js
  });
  later(t, () => { sfx('turn'); st.step = 1; cam(null); punch(0); drawActs(); drawTable(); prompt('🎩 ' + dealerLine(sp)); BC_TALK.turn(); });
  const rv = rival(), rg = rv && GEO.find(g => g.name === rv && !g.out);
  if (rg && st.runN === 0) later(t + 300, () => { chat(rg, ['You again?', 'Back for more?', 'I remember you.'][Math.floor(Math.random() * 3)] + ' 😤'); voice(rv, 'grunt'); fire(rg.rive, 'sus'); setTimeout(() => fire(rg.rive, 'lean'), 1500); });   // a long squint, then leans in
}
// the dealer reads the situation in one line
function dealerLine(sp) {
  const ag = sp.line.filter(x => !/:Fold$/.test(x)).map(x => { const [p, l] = x.split(':'); return `${p} ${/Call/.test(l) ? 'calls' : /All-in/.test(l) ? 'shoves' : /3-bet/.test(l) ? '3-bets' : /4-bet/.test(l) ? '4-bets' : 'opens ' + l.split(' ').pop()}`; });
  return `${sp.note ? sp.note.split(' · ')[0] + '. ' : ''}${sp.st}bb${G.T.dead ? ' + ante' : ''}. ${ag.length ? ag.join(', ') : 'Folded to you'}. Tap your cards.`;
}
// speech bubble over a seat
function chat(g, txt) {
  if (!txt || !g || g.hero) return; const c = $('#chat'); c.textContent = txt; fire(g.rive, txt.length > 16 ? 'talk2' : 'talk');   // the face chatters with the line
  const top = g.head < 200, ty = g.head - 46 * g.S / 400 - 40, a = G.st.acts[posOf(g)];   // the far seat talks below its chin; the others above their name tag (and above an action bubble)
  const w = c.offsetWidth / 2 + 8, x = Math.max(w, Math.min(390 - w, g.x));
  c.classList.toggle('up', top); c.style.left = x + 'px'; c.style.top = (top ? g.head + 100 : ty - (a && a.kind !== 'fold' && G.st.last === posOf(g) ? 38 : 10)) + 'px';
  c.style.setProperty('--t', Math.max(18 - w, Math.min(w - 18, g.x - x)) + 'px');   // the tail points at the speaker
  c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); clearTimeout(chat.t); chat.t = setTimeout(() => c.classList.remove('show'), 1500 + txt.length * 40);
}
const rival = () => { const r = store.get().rival || {}, top = Object.entries(r).sort((x, y) => y[1] - x[1])[0]; return top && top[1] >= 4 ? top[0] : null; };
// a seated character reacts to the hero's answer; mistakes against an aggressor feed the rivalry
function react(v, loss, f) {
  const st = G.st, seated = GEO.slice(1).filter(g => g.name), ag = st.last && st.last !== G.q.sp.hero ? GEO[seatOf(st.last)] : null;
  if (v === 'bad' && ag && ag.name) { const r = Object.assign({}, store.get().rival || {}); r[ag.name] = (r[ag.name] || 0) + 1; store.set({ rival: r }); }
  const who = ag && ag.name ? ag : seated[Math.floor(Math.random() * seated.length)]; if (!who) return;
  BC_TALK.react(v, f, who);
}
function prompt(t) { const e = $('#prompt'); e.textContent = t; e.classList.toggle('long', t.length > 52); }   // long lines shrink to stay on one line
// excitement: camera punch (0 = soft zoom on your turn, 1 = 3/4-bet, 2 = all-in shake) and premium hands (premium() is in talk.js)
function punch(lv) {
  const s = $('#scene'), c = ['focus', 'punch', 'punch2'];
  s.classList.remove(...c); void s.offsetWidth; s.classList.add(c[lv]);
  if (lv) buzz(lv > 1 ? [60, 40, 110] : 25);
}
const PREM = new Set(['AA', 'KK', 'QQ', 'JJ', 'AKs', 'AKo']);
function cam(g) {
  const c = $('#cam');
  if (!g || g.hero) { c.style.transform = 'none'; return; }
  // the zoom holds the line y=308 still: at 1.1x the far seat's name tag stays below the top bar and yours stays above your cards
  c.style.transformOrigin = g.x + 'px 308px';
  c.style.transform = `translate(${Math.round((195 - g.x) * 0.25)}px,0) scale(1.1)`;
}
$('#cards').onclick = () => {
  const st = G.st; if (!st || st.pick >= 0) return;
  st.peek = !st.peek; sfx('flip'); buzz(8);
  $('#cards').className = st.peek ? 'lift' : 'shut';
  if (st.peek && !st.prem && PREM.has(G.q.h)) { st.prem = 1; premium(); }
  else if (st.peek && !st.nosy) { st.nosy = 1; window.BC_TALK && BC_TALK.nosy && BC_TALK.nosy(); }   // first look at your cards: a neighbour may try to see them too
  if (st.step === 1) prompt(st.peek ? 'Your move, ' + G.q.h + '?' : '🎩 ' + (G.T.flop ? flopLine() + ' Tap your cards.' : dealerLine(G.q.sp)));
};

function chipStack(n, big) {
  const C = ['#FF5A36', '#FFFDF8', '#3D7BFF', '#FFE08A'];
  return Array.from({ length: n }, (_, i) => `<div class="chip" style="left:2px;top:${12 - i * 4}px;background:${C[i % 4]}"></div>`).join('');
}
// Push/fold data (4-8bb): the BB pays its ante out of the stack. GTOpen tourney solves (10bb+):
// the ante is posted on top, so the BB keeps the full stack.
const anteFromStack = sp => !!G.T.dead && /push/.test(sp.type);
// the dealer button: a big puck on the felt right in front of the button seat (user 12-21: make the position clear)
function dbtn(g) {
  const x = g.hero ? 252 : g.bx + (g.x - g.bx) * 0.22 + (g.bx < 195 ? 24 : g.bx > 195 ? -24 : 34), y = g.hero ? 446 : g.by + (g.bx === 195 ? 4 : 22);
  // the pop-in plays once per hand: the bets layer is redrawn after every action, which used to replay it each time (user 12-21)
  const k = (G.st && G.st.deal) + ':' + Math.round(x), still = dbtn.k === k; dbtn.k = k;
  return `<div class="dbtn${still ? ' still' : ''}" style="left:${Math.round(x)}px;top:${Math.round(y)}px"><b>D</b></div>`;
}
const posTag = pos => `<em class="p-${pos}">${pos}</em>`;
function drawTable() {
  const st = G.st, { sp } = G.q;
  const inv = Object.assign({ SB: 0.5, BB: 1 }, st.inv);
  const pot = Object.values(inv).reduce((a, b) => a + b, 0) + (G.T.dead || 0);
  $('#potTxt').textContent = +pot.toFixed(1) + 'bb';
  $('#potChips').innerHTML = `<div style="position:relative;width:22px;margin:0 auto">${chipStack(Math.min(6, 2 + Object.keys(st.inv).length), 1)}</div>`;
  let bets = '', tags = '';
  GEO.forEach((g, k) => {
    const pos = POS[(POS.indexOf(sp.hero) + k) % 6], a = st.acts[pos];
    const amt = a && a.amt ? a.amt : !a && pos === 'SB' ? '0.5' : !a && pos === 'BB' ? '1' : '';
    if (amt) bets += `<div class="bet${a && st.last === pos ? ' in' : ''}" style="left:${g.bx}px;top:${g.by - 14}px"><div class="stk">${chipStack(a && a.kind === 'jam' ? 4 : +amt >= 2 ? 3 : 2)}</div><span class="amt">${amt}</span></div>`;
    if (pos === 'BTN') bets += dbtn(g);
    const stk = sp.stk ? sp.stk[pos] || 0 : sp.st;                      // ICM spots carry every seat's stack (missing seat = 0)
    const left = +(stk - (st.inv[pos] || (pos === 'SB' ? 0.5 : pos === 'BB' ? 1 : 0)) - (anteFromStack(sp) && pos === 'BB' ? 1 : 0)).toFixed(1);
    if (g.hero) {
      tags += `<div class="ntag me" style="left:195px;top:492px">You${posTag(pos)}<b class="stk">${left}bb</b></div>`;
      return;
    }
    if (g.out) { tags += `<div class="chair" style="left:${g.x}px;top:${g.head}px;width:${g.S * 0.42}px"></div>`; return; }
    const ty = g.head - 46 * g.S / 400 - 40;
    tags += `<div class="ntag${a && a.kind === 'fold' ? ' fold' : ''}" style="left:${g.x}px;top:${ty}px">${nick(g.name)}${posTag(pos)}<b class="stk">${left}bb</b></div>`;
    const show = st.thinking === pos || (a && st.last === pos && a.kind !== 'fold');
    if (show) tags += `<div class="bub ${st.thinking === pos ? '' : a.kind}" style="left:${Math.min(350, Math.max(40, g.x))}px;top:${ty - 28}px">${st.thinking === pos ? '…' : a.say}</div>`;
  });
  $('#bets').innerHTML = bets; $('#tagsLayer').innerHTML = tags;
}
function drawActs() {
  const st = G.st, { sp } = G.q;
  const PAL = { fold: '#E6E1D6', call: '#BFD7FF', raise: '#FFC9B8', jam: '#FF9B9B' };
  const box = $('#acts'); const na = sp.acts.length; box.style.gridTemplateColumns = `repeat(${na},minmax(0,1fr))`; box.classList.toggle('four', na > 3);   // one row, so the buttons never cover your cards
  box.innerHTML = '';
  sp.acts.forEach((l, k) => {
    const b = document.createElement('button'); b.className = 'act';
    const w = l.split(' '); let lab = w[0], size = w.length > 1 ? w[w.length - 1] : '';   // 'Call all-in 15' -> Call, 15
    if (lab === 'Call' && size) {
      const add = +(+size - (st.inv[sp.hero] || 0)).toFixed(1);
      const cap = sp.st - (anteFromStack(sp) && sp.hero === 'BB' ? 1 : 0);
      size = +size >= cap - 0.05 ? `${add} · all-in` : `${add}`;
    }
    b.innerHTML = `${lab}${size ? ` <small>${size}</small>` : ''}`; b.style.background = PAL[kindOf(l)];
    b.disabled = st.step !== 1 || st.pick >= 0 || st.cut === k;
    if (st.cut === k) b.style.textDecoration = 'line-through';
    b.onclick = () => choose(k);
    box.appendChild(b);
  });
}

function choose(k) {
  const st = G.st; if (st.step !== 1 || st.pick >= 0 || st.cut === k) return;
  const { sp, f, e, h } = G.q;
  const best = Math.max(...e), loss = best - e[k];
  const v = loss < 0.03 || (f[k] >= 50 && loss < 0.1) ? 'good' : loss < 0.15 ? 'mix' : 'bad';
  sfx(v); buzz(v === 'bad' ? [30, 40, 30] : 15);
  const lab = sp.acts[k], kind = kindOf(lab);
  sfx(kind === 'fold' ? 'fold' : kind === 'call' ? 'call' : kind === 'jam' ? 'allin' : /3-bet|4-bet/.test(lab) ? 'raise3' : 'raise');
  if (BC_TALK.shove && (kind === 'jam' || /3-bet|4-bet/.test(lab) || (kind === 'call' && Math.random() < .4))) BC_TALK.shove(kind !== 'jam');   /* you go all-in, re-raise or (now and then) call: the table notices */
  if (kind !== 'fold') { const amt = /^Check/.test(lab) ? String(st.inv[sp.hero] || 1) : lab.split(' ').pop(); st.inv[sp.hero] = +amt; st.acts[sp.hero] = { kind, amt }; st.last = sp.hero; }
  const id = sp.st + '|' + sp.line.join('/') + '#' + h;
  st.wrong = st.wrong.filter(x => x !== id); if (v === 'bad') st.wrong.push(id);
  if (st.review && !st.wrong.some(x => G.byKey[x.split('#')[0]] !== undefined)) st.review = false;
  later(10, paintReview);
  const sv = store.get();
  st.pick = k; st.runN++; st.runLoss += loss; st.runPts += v === 'good' ? 1 : v === 'mix' ? 0.5 : 0;
  st.streak = v === 'bad' ? 0 : st.streak + 1;
  const S = Object.assign({}, sv.stats || {}); S.hands = (S.hands || 0) + 1; if (v !== 'bad') S.good = (S.good || 0) + 1; S.best = Math.max(S.best || 0, st.streak);
  store.set({ [G.WK]: st.wrong.slice(-400), done: (sv.done || 0) + 1, stats: S });
  react(v, loss, f); if (v !== 'mix') later(300, () => fx(v === 'good'));
  if (v === 'bad') { $('#scene').classList.remove('wob'); void $('#scene').offsetWidth; $('#scene').classList.add('wob'); }
  $('#cards').className = 'lift'; prompt('');
  drawActs(); drawTable();
  // result sheet
  const COL = { fold: '#A8A397', call: '#3D7BFF', raise: '#FF5A36', jam: '#B3123B' };
  $('#verdict').textContent = v === 'good' ? 'Nice!' : v === 'mix' ? 'Close enough' : 'Oops';
  $('#verdict').style.color = v === 'good' ? '#1E8C4E' : v === 'mix' ? '#B57A00' : '#D3122F';
  const lEl = $('#loss'); lEl.textContent = loss < 0.005 ? 'best EV' : '−' + loss.toFixed(2) + ' bb';
  lEl.style.background = loss < 0.005 ? '#C9E8C9' : v === 'bad' ? '#FFC9B8' : '#FFE08A';
  const sg = x => (x >= 0 ? '+' : '−') + Math.abs(x).toFixed(2);
  $('#rows').innerHTML = sp.acts.map((l, j) => `<div class="rrow${j === k ? ' me' : ''}"><span class="lb">${l.split(' ')[0]}</span><span class="bar"><div style="width:${f[j]}%;background:${COL[kindOf(l)]}"></div></span><span class="pc">${f[j]}%</span><span class="ev" style="color:${e[j] === best ? '#1E8C4E' : '#6E695E'};font-weight:${e[j] === best ? 800 : 500}">${sg(e[j])}</span></div>`).join('');
  $('#next').textContent = st.runN >= RUN ? 'See results' : 'Next hand';
  labLink(v === 'bad' && G.T.data === 'cash' && window.BC_LAB ? BC_LAB.forPre(sp, h) : null);
  later(500, () => { $('#result').classList.remove('hidden'); reactRv('heroRv', 'F_Hero', heroMood(v, loss)); });
}

// ---------- flop tables: the same table screen, heads-up on a flop (data + grading in flop.js) ----------
const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
const bcard = c => `<div class="bcard${/[hd]/.test(c[1]) ? ' r' : ''}"><b>${c[0] === 'T' ? '10' : c[0]}</b><i>${SYM[c[1]]}</i></div>`;
const flopKind = l => /^(Check|Call)/.test(l) ? 'call' : /^Fold/.test(l) ? 'fold' : 'raise';
function flopLine() { const { s } = G.q.fl; return `${s.pre} ${s.now}`; }
async function newFlopHand() {
  G.timers.forEach(clearTimeout); G.timers = [];
  const st = G.st, T = G.T, pre = G.nextQ && G.nextQ.T === T ? G.nextQ.p : null; G.nextQ = null;
  if (!T || !T.flop) return;                     // a late timer from a flop table after the player opened a preflop table
  const q = await (pre || BC_FLOP.pickQ(T));   // the next spot was picked (and its file loaded) while the player read the last result
  if (G.T !== T || G.st !== st || current !== 'table') return;   // the player left (or opened another table) while the spot loaded
  const { sp, b, hand, s } = q, vil = s.hero === sp.oop ? sp.ip : sp.oop, hero = s.hero;
  // preflop money: each player in the pot put in x; folded blinds are dead money (srp: open = x; 3bp: open 2.5, 3-bet to x)
  // tourney flops (data/tflop) carry a 1bb BB ante in the pot; their open is 2.3bb at 40bb, 2bb at 25bb, 3bb from the SB (data/tourney.json)
  const ante = (G.T.src || G.T.dir) === 'tflop' ? 1 : 0, open = !ante ? 2.5 : sp.opener === 'SB' ? 3 : +sp.spot.slice(1, 3) >= 40 ? 2.3 : 2, P0 = q.late ? q.flopPot : sp.pot;   // turn/river: the preflop money is the flop pot
  const dead = (hero !== 'SB' && vil !== 'SB' ? 0.5 : 0) + (hero !== 'BB' && vil !== 'BB' ? 1 : 0) + ante, x = +((P0 - dead) / 2).toFixed(1), depth = parseFloat(sp.spot.replace(/^t/, ''));
  G.q = { sp: { hero, st: q.st || depth }, h: q.h, fl: q, vil, depth, ante, base: q.late ? q.flopPot : null, stk: q.late ? q.flopStack : null };
  Object.assign(st, { pick: -1, cut: -1, step: 0, peek: false, prem: 0, nosy: 0, inv: {}, acts: {}, last: null, thinking: null, pre: { SB: 0.5, BB: 1 } }); st.deal++;
  $('#result').classList.add('hidden'); $('#range').classList.add('hidden'); $('#runEnd').classList.add('hidden'); $('#hand').classList.remove('prem');
  $('#runTxt').textContent = Math.min(st.runN + 1, RUN) + '/' + RUN;
  $('#stackTag').innerHTML = `<b>${depth}</b>BB`;
  $('#spotTag').textContent = hero + ' vs ' + vil + ' · ' + (sp.kind === '3bp' ? '3-bet pot' : 'Raised pot') + (q.late ? ' · ' + q.late : '');
  GEO.forEach(g => { g.out = false; if (g.hero) return; fire(g.rive, 'reset'); if (g.canvas) g.canvas.style.opacity = 1; });
  cam(null);
  const cc = $('#cards'); cc.className = 'shut'; void cc.offsetWidth; cc.classList.add('deal');
  [['#c1', hand[0]], ['#c2', hand[1]]].forEach(([id, c]) => {
    const el = $(id); el.querySelector('b').textContent = c[0] === 'T' ? '10' : c[0]; el.querySelector('i').textContent = SYM[c[1]]; el.style.color = /[hd]/.test(c[1]) ? '#D3122F' : '#1B1A17';
  });
  const bd = $('#board'); bd.innerHTML = ''; bd.classList.remove('hidden');
  drawFlopActs(); drawFlopTable(); prompt('Preflop…'); sfx(st.runN === 0 ? 'bell' : 'deal');
  // 1) preflop, seat by seat
  const opener = sp.opener, other = opener === hero ? vil : hero, three = sp.kind === '3bp';
  const steps = POS.map(p => p === opener ? [p, 'Raise ' + (three ? open : x), 'raise', three ? open : x] : p === other ? [p, three ? '3-bet ' + x : 'Call', three ? 'raise' : 'call', x] : [p, 'Fold', 'fold', 0]);
  if (three) steps.push([opener, 'Call', 'call', x]);
  let t = 300;   // timings kept short: the first decision comes ~4s after the deal (was ~6-10s)
  steps.forEach(([pos, say, kind, amt]) => {
    const g = GEO[seatOf(pos)], fold = kind === 'fold', me = pos === hero;
    if (!fold && !me) later(t, () => { fire(g.rive, 'think'); BC_TALK.watch(g); cam(g); sfx('think'); prompt(nick(g.name) + ' is thinking…'); st.thinking = pos; drawFlopTable(); });
    if (!fold && !me) t += 350;
    later(t, () => {
      st.thinking = null; sfx(fold ? 'fold' : kind === 'call' ? 'call' : /3-bet/.test(say) ? 'raise3' : 'raise');
      if (me) prompt('You ' + (kind === 'call' ? 'call ' + amt : say.toLowerCase()) + '.');
      else { fire(g.rive, fold ? 'fold' : 'raise'); BC_TALK.act(g, kind, say); if (fold) later(350, () => { if (g.canvas) g.canvas.style.opacity = 0.45; }); }
      st.acts[pos] = { kind, say: kind === 'call' ? 'Call ' + amt : say }; st.last = pos; if (amt) st.pre[pos] = amt; drawFlopTable();
    });
    t += fold ? 110 : 450;
  });
  // 2) chips into the pot, the flop comes
  later(t, () => { cam(null); st.pre = null; st.last = null; POS.forEach(p => { st.acts[p] = p === hero || p === vil ? null : { kind: 'fold' }; }); drawFlopTable(); prompt('Flop'); sfx('call'); });
  t += 300;
  const fb = q.flop || b;
  later(t, () => { bd.innerHTML = fb.match(/../g).map(bcard).join(''); [...bd.children].forEach((e, i) => { e.style.animationDelay = (i * 0.18) + 's'; }); [0, 0.18, 0.36].forEach(d => later(d * 1000, () => sfx('flip'))); later(650, () => BC_TALK.board(fb)); });
  t += 750;
  // 3) flop action before the hero
  const g = GEO[seatOf(vil)];
  const act = (pos, say, kind, amt) => { st.acts[pos] = { kind, say, amt }; st.last = pos; if (amt) st.inv[pos] = amt; drawFlopTable(); };
  const say1 = (pos, a, amt) => { const k = flopKind(a), gg = GEO[seatOf(pos)];
    if (pos === hero) { sfx(k === 'raise' ? 'raise' : 'call'); prompt('You ' + a.toLowerCase() + (/^Call/.test(a) ? ' ' + amt : '') + '.'); }
    else { st.thinking = null; sfx(k === 'raise' ? 'raise' : 'call'); if (k === 'raise') fire(gg.rive, 'raise'); BC_TALK.act(gg, k, a.split(' ')[0]); }
    act(pos, /^Call/.test(a) ? 'Call ' + amt : a, k, amt); };
  if (q.late) {                                     // turn/river tables: each earlier street plays out, its chips go in, then the next card
    const run = seq => seq.forEach(([pos, a, amt]) => { if (pos !== hero) { later(t, () => { fire(g.rive, 'think'); BC_TALK.watch(g); cam(g); st.thinking = vil; drawFlopTable(); }); t += 300; } later(t, () => say1(pos, a, amt)); t += 420; });
    run(q.s.flopSeq);
    q.s.later.forEach((L, i) => {
      later(t, () => { cam(null); st.inv = {}; st.last = null; G.q.base = L.pot; G.q.stk = L.stack; POS.forEach(p => { if (p === hero || p === vil) st.acts[p] = null; }); drawFlopTable(); prompt(i ? 'River' : 'Turn'); sfx('call'); });
      t += 350; later(t, () => { bd.insertAdjacentHTML('beforeend', bcard(L.card)); sfx('flip'); }); t += 600;
      run(L.seq);
    });
  } else if (q.nk === 'Check') {
    later(t, () => { fire(g.rive, 'think'); BC_TALK.watch(g); cam(g); prompt(nick(g.name) + ' is thinking…'); st.thinking = vil; drawFlopTable(); }); t += 400;
    later(t, () => { st.thinking = null; sfx('call'); act(vil, 'Check', 'call'); BC_TALK.act(g, 'call', 'Check'); }); t += 350;
  } else if (s.bet) {
    later(t, () => { sfx('call'); prompt('You check.'); act(hero, 'Check', 'call'); }); t += 350;
    later(t, () => { fire(g.rive, 'think'); BC_TALK.watch(g); cam(g); prompt(nick(g.name) + ' is thinking…'); st.thinking = vil; drawFlopTable(); }); t += 400;
    later(t, () => { st.thinking = null; sfx('raise'); fire(g.rive, 'raise'); act(vil, 'Bet ' + s.bet, 'raise', s.bet); BC_TALK.act(g, 'raise', 'Bet'); }); t += 500;
  }
  later(t, () => { sfx('turn'); st.step = 1; cam(null); punch(0); drawFlopActs(); drawFlopTable(); prompt('🎩 ' + flopLine() + ' Tap your cards.'); BC_TALK.turn(); });
}
function drawFlopTable() {
  const st = G.st, { fl, vil, depth } = G.q, hero = G.q.sp.hero, sp = fl.sp, pre = st.pre;
  const money = pre || st.inv, pot = (pre ? G.q.ante : G.q.base ?? sp.pot) + Object.values(money).reduce((a, x) => a + x, 0);
  $('#potTxt').textContent = +pot.toFixed(1) + 'bb';
  $('#potChips').innerHTML = pre ? '' : `<div style="position:relative;width:22px;margin:0 auto">${chipStack(sp.kind === '3bp' ? 6 : 4, 1)}</div>`;
  let bets = '', tags = '';
  GEO.forEach((g, k) => {
    const pos = POS[(POS.indexOf(hero) + k) % 6], a = st.acts[pos], folded = a && a.kind === 'fold', live = pre ? !folded : pos === hero || pos === vil;
    if (money[pos]) bets += `<div class="bet${st.last === pos ? ' in' : ''}" style="left:${g.bx}px;top:${g.by - 14}px"><div class="stk">${chipStack(money[pos] >= 10 ? 3 : 2)}</div><span class="amt">${money[pos]}</span></div>`;
    if (pos === 'BTN') bets += dbtn(g);
    const left = +((pre ? depth : G.q.stk ?? sp.stack) - (money[pos] || 0)).toFixed(1);
    if (g.hero) { tags += `<div class="ntag me" style="left:195px;top:492px">You${posTag(pos)}<b class="stk">${left}bb</b></div>`; return; }
    const ty = g.head - 46 * g.S / 400 - 40;
    tags += `<div class="ntag${live ? '' : ' fold'}" style="left:${g.x}px;top:${ty}px">${nick(g.name)}${posTag(pos)}${live ? `<b class="stk">${left}bb</b>` : ''}</div>`;
    if (st.thinking === pos || (a && st.last === pos && !folded)) tags += `<div class="bub ${st.thinking === pos ? '' : a.kind}" style="left:${Math.min(350, Math.max(40, g.x))}px;top:${ty - 28}px">${st.thinking === pos ? '…' : a.say}</div>`;
  });
  $('#bets').innerHTML = bets; $('#tagsLayer').innerHTML = tags;
}
function drawFlopActs() {
  const st = G.st, n = G.q.fl.n, PAL = { fold: '#E6E1D6', call: '#BFD7FF', raise: '#FFC9B8' };
  const box = $('#acts'); box.style.gridTemplateColumns = `repeat(${n.a.length},minmax(0,1fr))`; box.classList.toggle('four', n.a.length > 3); box.innerHTML = '';
  n.a.forEach((l, k) => {
    const b = document.createElement('button'); b.className = 'act';
    const w = l.split(' '), lab = w[0], size = w.length > 1 ? w[w.length - 1] : lab === 'Call' && G.q.fl.s.bet ? String(G.q.fl.s.bet) : '';
    // sizes as a share of the pot (bets) or of the bet faced (raises), then bb (user 12-17: '1.8 / 4.1 — which size?')
    const fb = +(G.q.fl.nk.split('Bet ')[1] || 0), rel = lab === 'Bet' && size ? ' ' + Math.round(+size / G.q.fl.sp.pot * 100) + '%' : lab === 'Raise' && fb ? ' ' + (+size / fb).toFixed(1).replace(/\.0$/, '') + 'x' : '';
    b.innerHTML = `${lab}${rel}${size ? ` <small>${size}bb</small>` : ''}`; b.style.background = PAL[flopKind(l)];   // 'Bet 33%' + 1.8bb: fits one button on a 360px phone
    b.disabled = st.step !== 1 || st.pick >= 0;
    b.onclick = () => chooseFlop(k); box.appendChild(b);
  });
}
function chooseFlop(k) {
  const st = G.st; if (st.step !== 1 || st.pick >= 0) return;
  const { n, fr, h } = G.q.fl, hero = G.q.sp.hero, lab = n.a[k], kind = flopKind(lab);
  // EV grading where the solve has per-action EVs (n.e): within 1% of the pot of the best action = correct; else frequency grading.
  // EVs are per hand class (all suit combos averaged), so an action the solver itself plays often (>=25% and >= half the top) also counts:
  // about 5% of classes mix combos that fold with combos that call, and their averaged EV alone would mark the solver's main play wrong
  const ev = n.e && n.e[h], bestEv = ev ? Math.max(...ev) : 0, often = fr[k] >= Math.max(25, Math.max(...fr) * 0.5);
  const raw = ev ? Math.max(0, bestEv - ev[k]) : 0, evOk = raw <= 0.01 * (G.q.fl.sp.pot + (G.q.fl.s.bet || 0)) + 1e-9, loss = often ? 0 : raw;
  const v = ev ? (evOk || often ? 'good' : 'bad') : BC_FLOP.grade(fr, k);
  st.runLoss += loss;
  sfx(v); buzz(v === 'bad' ? [30, 40, 30] : 15); sfx(kind === 'fold' ? 'fold' : kind === 'call' ? 'call' : 'raise');
  if (kind === 'raise' && BC_TALK.shove && Math.random() < .6) BC_TALK.shove(true, true);   /* you bet or raise the flop: the other one looks up */
  const amt = kind === 'raise' ? +lab.split(' ').pop() : /^Call/.test(lab) ? G.q.fl.s.bet : 0;
  st.acts[hero] = { kind, say: lab }; if (amt) st.inv[hero] = amt; st.last = hero;
  st.pick = k; st.runN++; st.runPts += v === 'good' ? 1 : v === 'mix' ? 0.5 : 0;
  st.streak = v === 'bad' ? 0 : (st.streak || 0) + 1;
  const sv = store.get(), S = Object.assign({}, sv.stats || {}); S.hands = (S.hands || 0) + 1; if (v !== 'bad') S.good = (S.good || 0) + 1; S.best = Math.max(S.best || 0, st.streak);
  store.set({ done: (sv.done || 0) + 1, stats: S });
  react(v, 0, fr); if (v !== 'mix') later(300, () => fx(v === 'good'));
  if (v === 'bad') { $('#scene').classList.remove('wob'); void $('#scene').offsetWidth; $('#scene').classList.add('wob'); }
  $('#cards').className = 'lift'; prompt('');
  drawFlopActs(); drawFlopTable();
  const COL = { fold: '#A8A397', call: '#3D7BFF', raise: '#FF5A36' }, best = Math.max(...fr);
  $('#verdict').textContent = v === 'good' ? 'Nice!' : v === 'mix' ? 'Close enough' : 'Oops';
  $('#verdict').style.color = v === 'good' ? '#1E8C4E' : v === 'mix' ? '#B57A00' : '#D3122F';
  const lEl = $('#loss'); lEl.textContent = ev && evOk ? `${h} · best EV` : ev && !often ? `${h} · −${loss.toFixed(2)} bb` : `${h} · solver ${fr[k]}%`; lEl.style.background = v === 'good' ? '#C9E8C9' : v === 'mix' ? '#FFE08A' : '#FFC9B8';
  $('#rows').innerHTML = n.a.map((l, j) => `<div class="rrow${j === k ? ' me' : ''}"><span class="lb">${l}</span><span class="bar"><div style="width:${fr[j]}%;background:${COL[flopKind(l)]}"></div></span><span class="pc">${fr[j]}%</span>${ev
    ? `<span class="ev" style="color:${ev[j] === bestEv ? '#1E8C4E' : '#6E695E'};font-weight:${ev[j] === bestEv ? 800 : 500}">${ev[j] >= 0 ? '+' : ''}${ev[j].toFixed(2)}</span>`
    : `<span class="ev" style="color:${fr[j] === best ? '#1E8C4E' : '#6E695E'};font-weight:${fr[j] === best ? 800 : 500}">${n.f[j]}%</span>`}</div>`).join('') +
    `<div class="rrow rngH"><span class="lb"></span><span style="flex:1"></span><span class="pc">${h}</span><span class="ev">${ev ? 'EV bb' : 'range'}</span></div>`;
  $('#next').textContent = st.runN >= RUN ? 'See results' : 'Next hand';
  labLink(v === 'bad' && window.BC_LAB && !G.T.dir ? BC_LAB.forFlop(G.q.fl) : null);   // the Lab reads cash flops only
  if (st.runN < RUN) { const p = BC_FLOP.pickQ(G.T); p.catch(() => {}); G.nextQ = { T: G.T, p }; }
  later(500, () => { $('#result').classList.remove('hidden'); reactRv('heroRv', 'F_Hero', heroMood(v, loss)); });
}
$('#next').onclick = () => {
  sfx('tap'); const st = G.st;
  if (st.runN >= RUN) {
    const pct = Math.round(st.runPts / RUN * 100), pass = pct >= PASS, was = bestOf(G.T.id), rec = saveBest(G.T.id, pct);
    sfx(pass ? 'bell' : 'wah'); jingle(pass);
    { const S = Object.assign({}, store.get().stats || {}); S.runs = (S.runs || 0) + 1; S.bestRun = Math.max(S.bestRun || 0, pct); store.set({ stats: S }); }
    $('#score').textContent = pct + '%';
    const nxt = pct >= 100 && was < 100 && !unlocked() ? TABLES.find(t => !t.soon && prevTable(t) === G.T) : null;   // a first perfect run opens the next table
    const e = $('#earned'); e.textContent = nxt ? '🔓 ' + nxt.name + ' open' : rec && was ? 'New best' : pass ? 'Great run' : 'Keep training';
    e.style.background = pass ? '#C9E8C9' : '#FFC9B8'; e.style.color = pass ? '#1E8C4E' : '#D3122F';
    $('#runLoss').textContent = '−' + st.runLoss.toFixed(2) + ' bb'; $('#runLoss').parentNode.classList.toggle('hidden', !!G.T.flop && !st.runLoss); $('#runBest').textContent = Math.max(was, pct) + '%';
    $('#result').classList.add('hidden'); $('#runEnd').classList.remove('hidden'); const top = rec && was, low = pct < 50, two = (id, ab, a, b) => { reactRv(id, ab, a); later(1500, () => REACT[id].then(r => r && !$('#runEnd').classList.contains('hidden') && fire(r, b))); };
    confetti('#runEnd', pass ? (top ? 34 : 18) : 0);   // confetti falls past the sheet: more for a new best
    { const q = $('#runSay'), L = top ? ['A new best! Bravo!', 'The house salutes you.', 'Frame that one.'] : pass ? ['Clean run. Well played.', 'The chips like you.', 'Nicely dealt with.'] : low ? ['Rough shoe. Shuffle up?', 'The cards owe you one.', 'Shake it off.'] : ['So close. One more?', 'Almost there.', 'A whisker short.'];
      q.classList.remove('show'); q.textContent = L[st.runN % 3]; later(700, () => { if ($('#runEnd').classList.contains('hidden')) return; q.classList.add('show'); REACT.dealerRv && REACT.dealerRv.then(r => r && fire(r, 'talk2')); }); }   /* the dealer says a word about the run */
    two('dealerRv', 'F_Dealer', top ? 'cheer' : pass ? 'correct' : low ? 'cry' : 'shake', pass ? 'bow' : 'nod');   // the dealer and your peach on the sheet: two beats each, by grade
    two('runHeroRv', 'F_Hero', top ? 'cheer' : pass ? 'correct' : low ? 'cry' : 'nervous', top ? 'jump' : pass ? 'wink' : low ? 'yawn' : 'tilt');
    GEO.forEach((g, i) => g.rive && !g.hero && setTimeout(() => fire(g.rive, pass ? ['correct', 'wave', 'wow'][i % 3] : ['laugh', 'smug', 'nod'][i % 3]), 200 + i * 120)); return;   // the table cheers a pass, teases a miss
  }
  G.T.flop ? newFlopHand() : newHand();
};
$('#again').onclick = () => { sfx('tap'); spendJuice(() => { Object.assign(G.st, { runN: 0, runPts: 0, runLoss: 0 }); G.T.flop ? newFlopHand() : newHand(); }); };   // a new run = a new entry
$('#toLobby').onclick = () => { leave(); };
$('#leave').onclick = () => leave();
// Rive draws only what is on screen: the seats and the room stop when you leave the table, the faces on a sheet stop when it closes
{
  const sw = (r, on) => { try { r && (on ? r.play() : r.pause()); } catch (e) {} };
  const watch = (sel, list) => { const el = $(sel); new MutationObserver(() => { const on = !el.classList.contains('hidden'); list().forEach(r => r && r.then ? r.then(v => sw(v, on && !el.classList.contains('hidden'))) : sw(r, on)); }).observe(el, { attributes: true, attributeFilter: ['class'] }); };
  watch('#table', () => [roomR, ...Object.values(CHARS).map(c => c.rive)]);
  watch('#result', () => [REACT.heroRv]);
  watch('#runEnd', () => [REACT.dealerRv, REACT.runHeroRv]);
  watch('#proSheet', () => [REACT.proRv]); watch('#settings', () => [REACT.setRv]); watch('#range', () => [REACT.rangeRv]);
}
function leave() { G.timers.forEach(clearTimeout); go('lobby'); }
$('#mute').onclick = () => { const on = !(opt('sfx') || opt('music')); store.set({ sfx: on, music: on }); $('#mute').textContent = on ? '🔊' : '🔇'; bgm(); };
function paintReview() {}
const showRange = (hideMe) => {
  sfx('tap'); const { sp, h } = G.q, n = sp.acts.length, K = sp.acts.map(kindOf);
  const COL = { fold: '#A8A397', call: '#3D7BFF', raise: '#FF5A36', jam: '#B3123B' };
  $('#rangeTitle').textContent = sp.hero + ' · ' + typeName(sp);
  $('#grid').innerHTML = HANDS.map((hh, idx) => {
    const fs = []; for (let k = 0; k < n; k++) fs.push(sp.f.charCodeAt(idx * n + k) - 48);
    const tot = fs.reduce((a, b) => a + b, 0); let x = 0; const stops = [];
    if (tot) for (let k = n - 1; k >= 0; k--) { if (!fs[k] || K[k] === 'fold') continue; const w = fs[k] / tot * 100; stops.push(`${COL[K[k]]} ${x}% ${x + w}%`); x += w; }
    stops.push(`${tot ? '#E6E1D6' : '#F4EFE4'} ${x}% 100%`);
    return `<div class="${hh === h && !hideMe ? 'me' : ''}" style="background:linear-gradient(to right,${stops.join(',')})">${hh}</div>`;
  }).join('');
  $('#legend').innerHTML = sp.acts.map((l, k) => `<span style="--c:${COL[K[k]]}">${l.split(' ')[0]} ${sp.tot[k]}%</span>`).join('');
  $('#range').classList.remove('hidden');
};
// flop: the solver's whole range at this node, every hand class coloured by its mix (bigger bets = darker red)
const showFlopRange = () => {
  sfx('tap'); const { n, h } = G.q.fl, vil = G.q.vil, hero = G.q.sp.hero;
  const reds = ['#FFA98F', '#FF5A36', '#B3123B'], col = []; let r = 0;
  n.a.forEach((l, k) => { col[k] = /^Fold/.test(l) ? '#A8A397' : /^(Check|Call)/.test(l) ? '#3D7BFF' : reds[Math.min(2, r++ + (n.a.filter(x => /^(Bet|Raise)/.test(x)).length === 1 ? 1 : 0))]; });
  $('#rangeTitle').textContent = `${hero} vs ${vil} · ${G.q.fl.b.match(/../g).map(c => (c[0] === 'T' ? '10' : c[0]) + SYM[c[1]]).join(' ')}`;
  $('#grid').innerHTML = HANDS.map(hh => {
    const fs = n.h[hh]; if (!fs) return `<div style="background:#F4EFE4;color:#C9C2B3">${hh}</div>`;
    let x = 0; const stops = [];
    fs.forEach((f, k) => { if (!f) return; stops.push(`${col[k]} ${x}% ${x + f}%`); x += f; });
    if (x < 100) stops.push(`#E6E1D6 ${x}% 100%`);
    return `<div class="${hh === h ? 'me' : ''}" style="background:linear-gradient(to right,${stops.join(',')})">${hh}</div>`;
  }).join('');
  $('#legend').innerHTML = n.a.map((l, k) => `<span style="--c:${col[k]}">${l} ${n.f[k]}%</span>`).join('');
  $('#range').classList.remove('hidden');
};
// a wrong answer on a cash or flop table: '🧪 Lab' opens Range Lab on this exact spot (back returns to the table)
function labLink(p) {
  const b = $('#labBtn'), deal = G.st.deal; b.classList.add('hidden'); b.ctx = null;
  if (p) Promise.resolve(p).then(c => { if (c && G.st.deal === deal) { b.ctx = c; b.classList.remove('hidden'); } }).catch(() => {});
}
$('#labBtn').onclick = () => { sfx('tap'); if ($('#labBtn').ctx) BC_LAB.open('table', $('#labBtn').ctx); };
$('#juice').onclick = () => { sfx('tap'); showPro(); };
$('#proClose').onclick = () => { sfx('tap'); $('#proSheet').classList.add('hidden'); };
$$('#proSheet .proPlans button').forEach(b => b.onclick = () => { sfx('tap'); REACT.proRv && REACT.proRv.then(r => fire(r, b.dataset.p === 'y' ? 'wow' : 'correct')); PAY.buy(b.dataset.p); });   // pay.js: Google Play subscription
$('#proRestore').onclick = () => { sfx('tap'); PAY.restore(); };
$('#proManage').onclick = () => { sfx('tap'); PAY.manage(); };
$('#rangeBtn').onclick = () => { G.T.flop ? showFlopRange() : showRange(false); reactRv('rangeRv', 'F_Dex', 'sig'); REACT.rangeRv.then(r => r && stand(r)); };   // the blueberry checks the chart against its notes
$('#closeRange').onclick = () => { sfx('tap'); $('#range').classList.add('hidden'); };

go('home'); paintJuice();   // launch straight onto the street (story + WALK IN screen removed, user 12-17)
$('#mute').textContent = opt('sfx') || opt('music') ? '🔊' : '🔇';
if ('serviceWorker' in navigator && location.protocol === 'https:' && !window.Capacitor) addEventListener('load', () => setTimeout(() => navigator.serviceWorker.register('sw.js').catch(() => {}), 3000));
if ('serviceWorker' in navigator && navigator.serviceWorker.controller) navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true });   // a new version took over: reload once to show it   // after first paint, so install doesn't compete with it
