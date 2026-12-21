'use strict';
// Fruit Flop: opening story cutscene (procedural canvas, hand-drawn look) + first-time GTO tutorial.
// Uses globals from app.js: $, $$, go, sfx, store, loadData, HANDS, POS, buzz.
(() => {
  const INK = '#1B1A17', PAPER = '#FFFDF8', GOLD = '#FFE08A', RED = '#FF5A36', W = 390, H = 844;

  // ---------- drawing kit ----------
  let ctx, T = 0, seed = 1, ink = INK;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const boil = () => { seed = 1 + Math.floor(T * 8) * 7919; };          // lines "boil" 8x per second
  const j = (a = 1.2) => (rnd() - 0.5) * 2 * a;
  function line(pts, w = 3, col) {
    col = col || ink;
    ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath();
    pts.forEach(([x, y], i) => i ? ctx.lineTo(x + j(), y + j()) : ctx.moveTo(x + j(), y + j())); ctx.stroke();
  }
  function circ(x, y, r, fill, w = 3) {
    ctx.beginPath(); ctx.ellipse(x + j(.8), y + j(.8), r + j(.6), r + j(.6), 0, 0, 7);
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (w) { ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.stroke(); }
  }
  function poly(pts, fill, w = 3) {
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x + j(), y + j()) : ctx.moveTo(x + j(), y + j())); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (w) { ctx.lineWidth = w; ctx.strokeStyle = ink; ctx.lineJoin = 'round'; ctx.stroke(); }
  }
  const lerp = (a, b, t) => a + (b - a) * t;

  // the old master: tall, white beard, robe, round hat, cane
  // the Academy dealer. Hidden in plain sight: a cane leans behind him, and now and then the hat and beard flicker through
  let REVEAL = !!store.get().reveal, figTaps = 0;
  const HINT = ['Hm? Eyes on the cards, kid.', 'Old man with a cane? Never met him.', 'Plenty of hats in this city.', '...You did not see that. Next hand.'];
  function star(x, y, r, fill, w = 2) {
    const p = []; for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r * .45 : r; p.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]); }
    poly(p, fill, w);
  }
  function label(txt, x, y, size = 22, col = PAPER, font = 'Caveat') {
    ctx.fillStyle = col; ctx.font = `700 ${size}px '${font}',cursive`; ctx.textAlign = 'center'; ctx.fillText(txt, x, y);
  }
  function skyline(base = 640, col = '#1E2240') {
    for (let i = 0; i < 6; i++) { const bx = i * 70 - 10, bh = 200 + (i * 83) % 160; ctx.fillStyle = col; ctx.fillRect(bx, base - bh, 62, bh);
      for (let r = 0; r < 6; r++) if ((i + r) % 3) { ctx.fillStyle = (i * r) % 4 ? '#3B3F66' : '#E8C25A'; ctx.fillRect(bx + 12 + (r % 2) * 24, base + 18 - bh + r * 30, 12, 16); } }
  }
  // ---------- tutorial ----------
  // Basics first (seats, blinds, order, moves, hand names), then solver-graded hands (100bb), then the ranges.
  const PF = ['UTG:Fold', 'HJ:Fold', 'CO:Fold'];
  const BASICS = [
    { say: "Kid, first the table. Six seats, and where you sit changes everything.", ring: { dealer: 1, all: 1 } },
    { say: 'The D chip is the dealer Button (BTN). It moves one seat left every hand.', ring: { dealer: 1, hl: ['BTN'] } },
    { say: 'The two seats after it pay blinds before the cards: SB 0.5, BB 1. Every hand.', ring: { dealer: 1, hl: ['SB', 'BB'], blinds: 1 } },
    { say: 'Before the flop, action starts after the BB and goes clockwise. BTN acts 4th, SB and BB last.', ring: { dealer: 1, blinds: 1, order: 1 } },
    { say: 'After the flop, the BTN always acts last. Acting last = seeing what others did. Big edge.', ring: { dealer: 1, hl: ['BTN'], glow: 1 } },
    { q: 'Quick test. Tap the seat that acts FIRST before the flop.', ans: 'UTG', ring: { dealer: 1, blinds: 1, tap: 1 }, why: 'UTG = "under the gun". Five players still act after you, so you need strong hands.' },
    { q: 'Now tap the best seat at the table.', ans: 'BTN', ring: { dealer: 1, blinds: 1, tap: 1 }, why: 'The Button acts last after the flop. That is why it plays the most hands.' },
    { say: 'Early seats (UTG, HJ): play tight. Late seats (CO, BTN): play wide. Blinds: defend smart.', ring: { dealer: 1, zones: 1 } },
    { say: 'Your moves: Fold gives up. Call matches the bet. Raise bets more.', moves: 1 },
    { say: 'Every raise has a name. Sizes are always the TOTAL bet, in big blinds (bb).', ladder: 0 },
    { say: 'Open: the first raise, to 2.5. Nobody raised before you? Open or fold. Just calling 1 (a "limp") is a leak.', ladder: 1 },
    { say: '3-bet: re-raise an open, about 3x. Strong hands, plus a few suited bluffs like A5s.', ladder: 2 },
    { say: '4-bet: re-raise a 3-bet. Now it is mostly big pairs and AK. Then comes All-in.', ladder: 3 },
    { say: 'Facing a raise you have three choices: Fold, Call, or raise again (3-bet).', ladder: 4 },
    { say: 'Hand names: "s" = same suit, "o" = different suits, a pair is just two letters.', names: 1 },
    { hero: 'UTG', line: [], hand: 'AKo', cards: ['A♠', 'K♦'], say: "You're UTG. Five players act behind you. AK offsuit?", why: 'Top hand. Raise from any seat.' },
    { hero: 'UTG', line: [], hand: 'K9o', cards: ['K♣', '9♥'], say: 'Still UTG. Now K9 offsuit.', why: 'Too weak this early. Someone behind often has better.' },
    { hero: 'BTN', line: PF, hand: 'K9o', cards: ['K♣', '9♥'], say: 'Same hand, but you are on the Button. Only the blinds are left.', why: 'Two players left and you act last after the flop. Raise.' },
    { hero: 'BTN', line: PF, hand: '72o', cards: ['7♦', '2♣'], say: 'Button again. 7-2 offsuit, the worst hand in poker.', why: 'Even the best seat cannot save it. Fold.' },
    { hero: 'UTG', line: [], hand: 'T9s', cards: ['T♥', '9♥'], say: 'UTG. Ten-nine suited. Small cards, but same suit and connected.', why: 'Makes straights and flushes. Plays well after the flop. Raise.' },
    { hero: 'BB', line: [...PF, 'BTN:Raise 2.5', 'SB:Fold'], hand: '86s', cards: ['8♥', '6♥'], say: 'Big blind. The Button raises to 2.5. You already paid 1. 8-6 suited?', why: 'Great price: only 1.5 more to see a flop. Suited and connected. Call.' },
    { hero: 'BTN', line: ['UTG:Fold', 'HJ:Fold', 'CO:Raise 2.5'], hand: 'AQs', cards: ['A♠', 'Q♠'], say: 'CO opens to 2.5. You are on the Button with A-Q suited.', why: 'Strong hand, in position. 3-bet for value.' },
    { hero: 'CO', line: ['UTG:Fold', 'HJ:Fold', 'CO:Raise 2.5', 'BTN:3-bet 7.5', 'SB:Fold', 'BB:Fold'], hand: 'KJo', cards: ['K♥', 'J♣'], say: 'You opened CO. The Button 3-bets to 7.5. K-J offsuit?', why: 'Their 3-bet range crushes KJo. Fold and wait.' },
    { hero: 'CO', line: ['UTG:Fold', 'HJ:Fold', 'CO:Raise 2.5', 'BTN:3-bet 7.5', 'SB:Fold', 'BB:Fold'], hand: '99', cards: ['9♦', '9♠'], say: 'Same 3-bet. This time you hold pocket nines.', why: 'A strong pair vs a wide Button 3-bet. 4-bet a bit more often than call. Both are fine.' },
    { hero: 'SB', line: [...PF, 'BTN:Raise 2.5'], hand: 'KTo', cards: ['K♦', 'T♣'], say: 'Small blind. The Button raises. K-T offsuit looks nice...', why: 'Out of position with the BB behind you. From the SB: 3-bet or fold.' },
    { say: 'One more thing: your stack. Chips divided by the big blind = how many bb you have.', depth: 0 },
    { say: 'Deep (40bb+): open, call, 3-bet, all of it. Small suited hands can win a big pot later.', depth: 1 },
    { say: 'Middle (20-25bb): fewer calls. A 3-bet often means all-in.', depth: 2 },
    { say: 'Short (under ~15bb): mostly All-in or Fold. The blinds and ante are a big part of your stack now.', depth: 3 },
    { hero: 'CO', line: ['UTG:Fold', 'HJ:Fold'], hand: '54s', cards: ['5♣', '4♣'], st: 100, say: 'CO with 100bb. 5-4 suited?', why: 'Deep stacks: it can make a straight or flush and win a lot. Raise.' },
    { hero: 'CO', line: ['UTG:Fold', 'HJ:Fold'], hand: '54s', cards: ['5♣', '4♣'], st: 20, say: 'Same hand, same seat. But now you only have 20bb.', why: 'Too short to wait for straights. Fold.' },
    { hero: 'CO', line: ['UTG:Fold', 'HJ:Fold'], hand: 'A5o', cards: ['A♦', '5♠'], st: 40, say: 'CO, 40bb. A-5 offsuit?', why: 'Weak ace, many players left. Fold.' },
    { hero: 'CO', line: ['UTG:Fold', 'HJ:Fold'], hand: 'A5o', cards: ['A♦', '5♠'], st: 10, src: 'tourney', say: 'Tournament, only 10bb (with ante). Same A-5 offsuit.', why: 'Short stack: an ace is strong enough. Shove all-in and steal the pot.' },
    { hero: 'BTN', line: PF, hand: '87s', cards: ['8♥', '7♥'], st: 10, src: 'tourney', say: '10bb on the Button. 8-7 suited.', why: 'Everyone may fold to your shove. That fold equity makes it profitable.' },
    { hero: 'BB', line: [...PF, 'BTN:All-in 10', 'SB:Fold'], hand: '87s', cards: ['8♥', '7♥'], st: 10, src: 'tourney', say: 'Now YOU are in the BB and the Button shoves 10bb. Same 8-7 suited.', why: 'Calling needs a stronger hand than shoving. You cannot make them fold. Fold.' },
    { grid: true, say: 'Red = raise. Early seat: tight. Button: wide. That is the secret. Now go earn it.' }
  ];
  let STEPS = BASICS, TS = 0, spots = null, tspots = null, ispots = null, CH = null, score = [0, 0];
  const FLD = {};                                                       // flop spot files used by the open chapter
  const COLK = { Fold: '#E6E1D6', Call: '#BFD7FF', Limp: '#BFD7FF', Check: '#BFD7FF', 'All-in': '#FF9B9B' };
  const openKey = l => l.map(x => x.replace(/:Raise [\d.]+$/, ':Raise')).join('/');   // tourney opens are 2-2.3bb, cash 2.5bb: lessons name 'Raise 2.5'
  const findSpot = (hero, line, st = 100, src, sc) => { const S = (src === 'tourney' ? tspots : src === 'icm' ? ispots : spots).filter(s => s.st === st && s.hero === hero && (!sc || s.sc === sc)), k = line.join('/');
    return S.find(s => s.line.join('/') === k) || S.find(s => openKey(s.line) === openKey(line)); };
  const freqs = (s, h) => { const n = s.acts.length, i = HANDS.indexOf(h); return s.acts.map((_, k) => s.f.charCodeAt(i * n + k) - 48); };
  const ZONE = { UTG: 'early', HJ: 'early', CO: 'late', BTN: 'late', SB: 'blind', BB: 'blind' };
  // the mini table; orient = seat drawn at the bottom
  function ring(orient, line = [], o = {}) {
    const acted = Object.fromEntries(line.map(x => x.split(':')));
    return `<div class="tRing${o.tap ? ' tap' : ''}">` + POS.map(p => {
      const a = acted[p] || '', ang = (Math.PI / 2) + (POS.indexOf(p) - POS.indexOf(orient)) * Math.PI / 3;
      const x = 50 + Math.cos(ang) * 40, y = 50 + Math.sin(ang) * 36;
      const cls = ['tSeat', p === o.me ? 'me' : '', (o.hl || []).includes(p) ? 'hl' : '', /Fold/.test(a) ? 'out' : '', /Raise|bet|All-in/.test(a) ? 'up' : /Call/.test(a) ? 'cl' : '', o.zones ? 'z-' + ZONE[p] : '', o.glow && p === 'BTN' ? 'glow' : ''].filter(Boolean).join(' ');
      const ord = o.order ? `<u style="animation-delay:${POS.indexOf(p) * .45}s">${POS.indexOf(p) + 1}</u>` : '';
      const bl = o.blinds && (p === 'SB' || p === 'BB') ? `<em class="bl">${p === 'SB' ? '0.5' : '1'}</em>` : '';
      const d = o.dealer && p === 'BTN' ? '<i class="dchip">D</i>' : '';
      return `<span class="${cls}" data-p="${p}" style="left:${x}%;top:${y}%;${o.order ? `animation-delay:${POS.indexOf(p) * .45}s` : ''}">${p}${a && !/Fold/.test(a) ? '<em>' + a.split(' ')[1] + '</em>' : ''}${bl}${d}${ord}</span>`;
    }).join('') + (o.zones ? '<div class="tZones"><b class="z-early">tight</b><b class="z-late">wide</b><b class="z-blind">defend</b></div>' : '') + '</div>';
  }
  function gridHTML(s, label) {
    return `<div class="tGrid"><b>${label}</b><div>${HANDS.map(h => { const ff = freqs(s, h)[0]; return `<i style="background:linear-gradient(90deg,#FF5A36 ${100 - ff}%,#EFE8D6 0)"></i>`; }).join('')}</div></div>`;
  }
  const rgHTML = st => { if (!Array.isArray(st.rg)) return gridHTML(st.rg, st.label); const s = findSpot(...st.rg); return s ? gridHTML(s, `${st.label} ${100 - s.tot[0]}%`) : ''; };
  const card = c => `<div class="tCard${/[♥♦]/.test(c) ? ' red' : ''}"><b>${c.slice(0, -1)}</b><i>${c.slice(-1)}</i></div>`;
  const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' }, cc = c => card(c[0] + SYM[c[1]]);   // 'Ah' -> a card
  const rowsHTML = rows => `<div class="tRows">${rows.map(([l, cs]) => `<div>${l ? `<b>${l}</b>` : ''}<div class="tCards sm">${cs.map(cc).join('')}</div></div>`).join('')}</div>`;
  // flop decision from our postflop solves: st.fl = [spot, board, node]; graded like the Flop tables (often = good, rare = close)
  function paintFlop(st) {
    const [sn, b, nk] = st.fl, sp = FLD[sn], n = sp.boards[b][nk], s = BC_FLOP.story(sp, nk);
    const pot = +(sp.pot + (/Bet/.test(nk) ? +nk.split(' ').pop() : 0)).toFixed(1);
    $('#tutBody').innerHTML = `<div class="tTags"><span class="tStk"><b>${sp.stack}</b>bb left</span><span class="tStk"><b>${pot}</b>pot</span><span class="tStk">${s.hero === sp.oop ? 'Out of position' : 'In position'}</span></div>${rowsHTML([['', b.match(/../g)]])}<div class="tCards">${st.cards.map(cc).join('')}</div><div class="tActs">${n.a.map((a, k) => `<button class="act" data-k="${k}" style="background:${COLK[a.split(' ')[0]] || '#FFC9B8'}">${a}</button>`).join('')}</div><div id="tutRes" class="hidden"></div>`;
    $$('#tutBody .act').forEach(x => x.onclick = () => flopPick(st, n, +x.dataset.k));
  }
  function flopPick(st, n, k) {
    if (!$('#tutRes').classList.contains('hidden')) return;
    const fr = n.h[st.hand], best = Math.max(...fr), bi = fr.indexOf(best), v = fr[k] >= Math.max(25, best * 0.5) ? 1 : fr[k] >= 10 ? 0.5 : 0;
    $$('#tutBody .act').forEach(x => { const i = +x.dataset.k; x.disabled = true; if (i === bi) x.classList.add('ans'); else if (i === k) x.classList.add('miss'); });
    score[1]++; score[0] += v;
    const a = n.a[bi].split(' '), mix = n.a.map((x, i) => fr[i] >= 10 ? `${x} ${fr[i]}%` : '').filter(Boolean).join(', ');
    verdict(v > 0, (v === 0.5 ? 'Close: a small part of the mix. ' : '') + (st.why ? st.why : best >= 75 ? `With ${st.hand} the solver will ${a[0].toLowerCase()}${a[1] ? ' ' + a[1] + 'bb' : ''} ${best}% of the time.` : `${st.hand} is a mix: ${mix}.`),
      `<div class="tBars fl">${n.a.map((x, i) => `<span><em>${x}</em><s style="width:${fr[i]}%"></s>${fr[i]}%<b></b></span>`).join('')}<small>Whole range: ${n.a.map((x, i) => `${x} ${n.f[i]}%`).join(' · ')}</small></div>`);
  }
  function paintTut() {
    const st = STEPS[TS], body = $('#tutBody');
    sayTut(st.say || st.q || st.choice || (st.rg ? `${st.label}. Red squares are the hands played, half-red ones sometimes.` : ''));
    if (TS) tutFire(st.hand ? ['sig', 'lean', 'tilt'][TS % 3] : st.q || st.choice ? (TS % 2 ? 'lean' : 'tilt') : /\?\s*$/.test(st.say || '') ? 'sus' : /!/.test(st.say || '') ? ['wow', 'raise', 'laugh'][TS % 3] : ['nod', 'lookR', 'smug', 'nod', 'lookL', 'wink'][TS % 6], 260);   // the teacher acts each line: leans in for a question, livens up on a '!'
    $('#tutDots').innerHTML = `<i style="width:${Math.round((TS + 1) / STEPS.length * 100)}%"></i>`;
    $('#tutNext').classList.toggle('hidden', !!(st.hand || st.q || st.choice)); $('#tutNext').textContent = 'NEXT';
    if (st.grid) {
      const u = findSpot('UTG', []), b = findSpot('BTN', PF);
      body.innerHTML = `<div class="tGrids">${gridHTML(u, 'UTG opens ' + u.tot[1] + '%')}${gridHTML(b, 'BTN opens ' + b.tot[1] + '%')}</div><div class="tLegend"><span>Pairs: diagonal</span><span>Suited: top-right</span><span>Offsuit: bottom-left</span></div>`; return;
    }
    if (st.moves) {
      body.innerHTML = `<div class="tMoves">${[['Fold', '#E6E1D6', 'Throw the cards away. Lose nothing more.'], ['Call', '#BFD7FF', 'Pay the same as the last bet.'], ['Raise', '#FFC9B8', 'Bet more. Others must pay more to stay.']].map(([n, c, t]) => `<div><span class="act" style="background:${c}">${n}</span><p>${t}</p></div>`).join('')}</div>`; return;
    }
    if (st.fl) return paintFlop(st);
    if (st.pot || st.vs || st.rg || st.choice) {
      const v = st.pot ? potHTML(st.pot[0], st.pot[1], st.show && !st.choice) : st.vs ? eqvHTML(...st.vs) : st.rg ? rgHTML(st) : st.rows ? rowsHTML(st.rows) : '';
      body.innerHTML = v + (st.choice ? `<div class="tActs ch${st.opts.some(o => o.length > 12) ? ' col' : ''}">${st.opts.map((o, k) => `<button class="act" data-k="${k}">${o}</button>`).join('')}</div>` : '') + '<div id="tutRes" class="hidden"></div>';
      if (st.choice) $$('#tutBody .act').forEach(b => b.onclick = () => choose(st, +b.dataset.k));
      return;
    }
    if (st.draw) return paintDraw(st);
    if (st.nr) return paintNR(st);
    if (st.recap) { body.innerHTML = '<div class="tBook">📝</div>'; return; }
    if (!st.ring && !st.hand && !st.grid && !st.moves && !st.names && st.depth === undefined && st.ladder === undefined) { body.innerHTML = '<div class="tBook">📖</div>'; return; }
    if (st.ladder !== undefined) {
      const L = [['Blind', '1', '#E6E1D6'], ['Open', '2.5', '#FFC9B8'], ['3-bet', '7.5', '#FF9F80'], ['4-bet', '22', '#FF7A5C'], ['All-in', '100', '#FF5A36']];
      if (st.ladder === 4) { body.innerHTML = `<div class="tMoves">${[['Fold', '#E6E1D6', 'Give up the hand.'], ['Call 2.5', '#BFD7FF', 'Match the open and see a flop.'], ['3-bet 7.5', '#FFC9B8', 'Re-raise. Take control.']].map(([n, c, x]) => `<div><span class="act" style="background:${c}">${n}</span><p>${x}</p></div>`).join('')}</div>`; return; }
      body.innerHTML = `<div class="tLadder">${L.map(([n, v, c], i) => `<div class="${i <= st.ladder ? 'on' : ''}${i === st.ladder ? ' cur' : ''}" style="--c:${c};--h:${18 + i * 22}px;animation-delay:${i * .12}s"><s></s><b>${v}</b><em>${n}</em></div>`).join('')}</div>`; return;
    }
    if (st.depth !== undefined) {
      const B = [['100', 'Deep', '#CFE6CF', 'Open · Call · 3-bet'], ['40', 'Deep', '#CFE6CF', 'Open · Call · 3-bet'], ['20', 'Middle', '#FFE08A', 'Fewer calls · 3-bet = all-in'], ['10', 'Short', '#FF9B9B', 'All-in or Fold']];
      body.innerHTML = `<div class="tDepth">${B.map(([v, n, c, x], i) => `<div class="${st.depth === 0 || (st.depth === 1 && i < 2) || (st.depth === 2 && i === 2) || (st.depth === 3 && i === 3) ? 'on' : ''}" style="--c:${c}"><span class="tStk"><b>${v}</b>BB</span><em>${n}</em><p>${x}</p></div>`).join('')}</div>`; return;
    }
    if (st.names) {
      body.innerHTML = `<div class="tNames">${[['AKs', ['A♥', 'K♥']], ['AKo', ['A♠', 'K♦']], ['88', ['8♣', '8♦']]].map(([n, cs]) => `<div><div class="tCards sm">${cs.map(card).join('')}</div><b>${n}</b></div>`).join('')}</div>`; return;
    }
    if (st.ring && !st.hand) {
      body.innerHTML = ring('BTN', [], st.ring) + '<div id="tutRes" class="hidden"></div>';
      if (st.q) $$('#tutBody .tSeat').forEach(s => s.onclick = () => askPick(st, s));
      return;
    }
    const sp = st.sp || findSpot(st.hero, st.line, st.st, st.src);
    body.innerHTML = `${st.st ? `<div class="tStk${st.st <= 15 ? ' short' : ''}"><b>${st.st}</b>BB${st.src ? ' · ' + (st.src === 'icm' ? 'ICM' : 'tourney') : ''}</div>` : ''}${ring(st.hero, sp.stk ? st.line.concat(POS.filter(p => !(p in sp.stk)).map(p => p + ':Fold')) : st.line, { me: st.hero, dealer: 1 })}<div class="tCards">${st.cards.map(card).join('')}</div><div class="tActs">${sp.acts.map((a, k) => `<button class="act" data-k="${k}" style="background:${COLK[a.split(' ')[0]] || '#FFC9B8'}">${a.split(' ')[0]}</button>`).join('')}</div><div id="tutRes" class="hidden"></div>`;
    $$('#tutBody .act').forEach(b => b.onclick = () => pick(sp, st, +b.dataset.k));
  }
  function verdict(ok, why, extra = '') {
    sfx(ok ? 'good' : 'bad'); buzz(ok ? 15 : 60); tutFire(ok ? ['correct', 'nod', 'wink'][score[1] % 3] : ['shake', 'wrong', 'sus'][score[1] % 3], 150);
    $('#tutRes').innerHTML = `<div class="tVerdict ${ok ? 'g' : 'b'}">${ok ? 'Correct!' : 'Not quite.'}</div>${extra}`;
    if (why) { sayTut(why); $('#tutSay').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }   // the dealer explains, in his bubble
    $('#tutRes').classList.remove('hidden'); $('#tutNext').classList.remove('hidden'); $('#tutNext').textContent = 'NEXT';
  }
  function choose(st, k) {
    if (!$('#tutRes').classList.contains('hidden')) return;
    $$('#tutBody .act').forEach(b => { const i = +b.dataset.k; b.disabled = true; if (i === st.ans) b.classList.add('ans'); else if (i === k) b.classList.add('miss'); });
    if (st.pot) $('#tutBody .tPot').outerHTML = potHTML(st.pot[0], st.pot[1], 1);
    score[1]++; if (k === st.ans) score[0]++;
    verdict(k === st.ans, st.why);
  }
  function askPick(st, el) {
    if (!$('#tutRes').classList.contains('hidden')) return;
    $$('#tutBody .tSeat').forEach(s => { if (s.dataset.p === st.ans) s.classList.add('ans'); else if (s === el) s.classList.add('miss'); });
    $('#tutBody .tRing').classList.remove('tap');
    score[1]++; if (el.dataset.p === st.ans) score[0]++;
    verdict(el.dataset.p === st.ans, st.why);
  }
  function pick(sp, st, k) {
    if (!$('#tutRes').classList.contains('hidden')) return;
    const f = freqs(sp, st.hand), best = f.indexOf(Math.max(...f)), ok = k >= 0 && f[k] >= 50 || k === best || (f[k] >= 30 && Math.max(...f) < 75);
    $$('#tutBody .act').forEach(b => { const i = +b.dataset.k; b.disabled = true; if (i === best) b.classList.add('ans'); else if (i === k) b.classList.add('miss'); });
    score[1]++; if (ok) score[0]++;
    let od = ''; if (st.odds) { const r = villainRange(sp, st.src); if (r) od = oddsHTML(potOdds(sp, st.src), st.hand, eqVs(st.hand, r)); }
    verdict(ok, (k < 0 ? 'Too slow! ' : '') + (st.why || autoWhy(sp, st, f)), od + `<div class="tBars">${sp.acts.map((a, i) => { const v = sp.e[HANDS.indexOf(st.hand) * sp.acts.length + i] / 100; return `<span><em>${a.split(' ')[0]}</em><s style="width:${f[i]}%"></s>${f[i]}%<b>${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(v).toFixed(2)}</b></span>`; }).join('')}<small>EV vs fold/check, bb</small></div>`);
  }
  function endTut() { const first = !store.get().tut; store.set({ tut: 1 }); go(first ? 'lobby' : 'home'); }
  // the teacher's portrait on the lesson screen: the watermelon dealer (Rive). The secret stays: now and then a hat and a white beard
  // flicker over him, and after the eighth lesson he wears them for good. Without Rive the old drawn dealer shows instead.
  let tutR = null;
  const tutFire = (t, ms) => tutR && setTimeout(() => current === 'tut' && fire(tutR, t), ms || 0);
  function disguise() {   // hat, beard and cane, drawn over the watermelon (92 x 110 box)
    line([[86, 40], [90, 108]], 3); line([[86, 40], [80, 38]], 3);
    poly([[24, 20], [66, 20], [59, 14], [31, 14]], '#2E2A40', 2.5); poly([[34, 14], [56, 14], [53, 1], [37, 1]], '#2E2A40', 2.5);
    poly([[33, 77], [57, 77], [54, 95], [45, 103], [36, 95]], PAPER, 2.5);
  }
  function portrait() {
    const cv = $('#tutFig'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = 92 * dpr; cv.height = 110 * dpr;
    let was = false;
    const c = cv.getContext('2d'); const loop = now => {
      const on = current === 'tut';
      if (on && !was && !tutR && window.makeRive) makeRive($('#tutRv'), 'F_Dealer', 'State Machine 1', true).then(r => { tutR = r; if (r && current !== 'tut') r.pause(); });
      if (on !== was && tutR) { if (on) { tutR.play(); fire(tutR, 'reset'); tutFire('wave', 300); } else tutR.pause(); }
      was = on;
      if (on) { ctx = c; T = now / 1000; boil(); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, 92, 110); const bob = 6 + Math.sin(T * 2) * 1.5, f = T % 11 < .14;
        if (tutR && (REVEAL || f)) disguise(); }
      requestAnimationFrame(loop);
    }; requestAnimationFrame(loop);
  }
  portrait();
  $('#tutFig').onclick = () => { if (REVEAL) return tutFire('wink'); sayTut(HINT[figTaps++ % HINT.length]); sfx('tap'); tutFire(['sus', 'lookL', 'shrug', 'shake', 'nervous', 'lean'][(figTaps - 1) % 6]); };   // poke the dealer
  function sayTut(t) { const b = $('#tutSay'); b.innerHTML = t; if (t) { tutFire('talk2', 150); if (b.textContent.length > 60) tutFire('talk2', 1500); } b.classList.toggle('long', b.textContent.length > 70); b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; }



  // ---------- Academy: chapters = teaching cards + curated hands + solver-picked hands + recap ----------
  const B = BASICS, SU = ['♠', '♥', '♦', '♣'];
  // ---------- pot odds & equity (exact all-in equity table, data/eq.json) ----------
  let EQ = null;
  const eqAB = (a, b) => (EQ.q.charCodeAt(a * 169 + b) - 48) / 200, nAB = (a, b) => EQ.n.charCodeAt(a * 169 + b) - 48;
  const combos = h => h.length === 2 ? 6 : h[2] === 's' ? 4 : 12, pc = x => Math.round(x * 100) + '%';
  // the range of the single raiser in sp.line, from their own spot: reach x frequency of the action they took
  // (one opponent left in the hand; their last raise counts)
  function villainRange(sp, src) {
    const wh = x => x.split(':')[0], opp = new Set(sp.line.filter(x => !/:Fold$/.test(x) && wh(x) !== sp.hero).map(wh)); if (opp.size !== 1) return null;
    const ag = sp.line.filter(x => wh(x) !== sp.hero && !/:(Fold|Call|Check|Limp [\d.]+)$/.test(x)).pop(); if (!ag) return null;
    const k = sp.line.lastIndexOf(ag), [v, act] = ag.split(':'), vs = findSpot(v, sp.line.slice(0, k), sp.st, src);
    const a = vs ? vs.acts.indexOf(act) : -1; if (a < 0) return null;
    const r = new Array(169).fill(0), n = vs.acts.length;
    for (let j = 0; j < vs.w.length; j += 2) { const i = vs.w[j]; r[i] = vs.w[j + 1] / (combos(HANDS[i]) * 100) * (vs.f.charCodeAt(i * n + a) - 48) / 100; }
    return r;
  }
  function eqVs(h, r) { const a = HANDS.indexOf(h); let s = 0, d = 0; r.forEach((w, b) => { if (w) { const x = nAB(a, b) * w; s += eqAB(a, b) * x; d += x; } }); return d ? s / d : 0; }
  // price of a BB call: tourney shove (BB posted blind 1 + ante 1 from its stack) or a cash open
  function potOdds(sp, src) {
    const ag = sp.line.find(x => !/:Fold$/.test(x)), v = ag.split(':')[0];
    const add = src === 'tourney' ? sp.st - 2 : +ag.split(' ').pop() - 1;
    const pot = src === 'tourney' ? 2 * (sp.st - 1) + 1 + (v === 'SB' ? 0 : 0.5) : sp.pot + add;
    return { add, pot, need: add / pot };
  }
  const oddsHTML = (o, h, q) => `<div class="tOdds"><span>Need<b>${pc(o.need)}</b></span><span class="${q >= o.need ? 'up' : 'dn'}">${h}<b>${pc(q)}</b></span></div>`;
  const potHTML = (pot, add, show) => `<div class="tPot"><div><s style="flex:${pot}"><b>${pot}</b>pot</s><s class="c" style="flex:${add}"><b>${add}</b>you</s></div>${show ? `<p>${add} ÷ (${pot} + ${add}) = <b>${pc(add / (pot + add))}</b></p>` : ''}</div>`;
  const eqvHTML = (a, b, ca, cb) => { const q = eqAB(HANDS.indexOf(a), HANDS.indexOf(b)); return `<div class="tEqv"><div class="tCards sm">${ca.map(card).join('')}</div><i>vs</i><div class="tCards sm">${cb.map(card).join('')}</div></div><div class="tEqBar"><s style="width:${q * 100}%">${pc(q)}</s><span>${100 - Math.round(q * 100)}%</span></div>`; };
  function oddsSteps() {
    const qq = eqAB(HANDS.indexOf('AKo'), HANDS.indexOf('QQ')), sh = findSpot('UTG', [], 10, 'tourney'), r = villainRange({ line: ['UTG:All-in 10'], st: 10 }, 'tourney');
    const L = ['UTG:Fold', 'HJ:Fold', 'CO:Fold', 'BTN:Raise 2.5', 'SB:Fold'], bb = findSpot('BB', L), br = villainRange(bb), o = potOdds(bb);
    let best = null; HANDS.forEach((h, i) => { const f = freqs(bb, h), q = eqVs(h, br), call = bb.e[i * bb.acts.length + 1] / 100; if (f[0] >= 95 && call <= -0.3 && q > o.need + 0.03 && (!best || q > best[1])) best = [h, q, call]; });
    const out = [
      { say: 'Pot odds: what you pay versus what you can win.', pot: [7.5, 2.5] },
      { choice: 'The pot is 7.5. You must call 2.5. How often do you need to win?', opts: ['20%', '25%', '33%', '50%'], ans: 1, pot: [7.5, 2.5],
        why: '2.5 ÷ (7.5 + 2.5) = 25%. Win more often than that and the call makes money.', show: 1 },
      { say: 'Equity: how often your hand wins if all five cards are dealt.', vs: ['AKo', '22', ['A♠', 'K♦'], ['2♣', '2♦']] },
      { choice: 'A♠K♦ against Q♣Q♦. Who is ahead?', opts: ['A-K', 'Q-Q', 'Dead even'], ans: 1, vs: ['AKo', 'QQ', ['A♠', 'K♦'], ['Q♣', 'Q♦']],
        why: `Q-Q wins ${100 - Math.round(qq * 100)}%. A pair is ahead of two high cards before the flop.` },
      { say: `Nobody shows their cards. You play against a range: every hand they would do this with. A-K wins ${pc(eqVs('AKo', r))} against this one.`, rg: sh, label: 'UTG shoves 10bb: ' + sh.tot[1] + '%' },
      { say: 'All-in means no more betting. Equity above the price: call. Below: fold. That simple.' },
      { say: 'Not all-in? Then equity is not enough. Out of position you win less than your equity, and the rake takes a cut.' }
    ];
    if (best) out.push({ hero: 'BB', line: L, hand: best[0], cards: cardsFor(best[0]), st: 100, odds: 1, say: 'Cash, 100bb. BTN opens 2.5.',
      why: `${best[0]} has ${pc(best[1])} against the BTN range and only needs ${pc(o.need)}. Still a fold: calling loses ${(-best[2]).toFixed(2)}bb. Out of position it never wins its full share.` });
    out.push({ say: 'Your turn. Tournament, you are the BB, someone shoves. Check the price, then the equity.' });
    return out;
  }
  // ---------- drill: paint a range on a blank grid (non-fold hands) ----------
  // a step is { draw: hero, line?, st?, src?, say }; no line = folded to hero
  const FT = p => POS.slice(0, POS.indexOf(p)).map(x => x + ':Fold');        // folded to p
  const OP = (o, h, x = []) => [...FT(o), o + ':Raise 2.5', ...POS.slice(POS.indexOf(o) + 1, POS.indexOf(h)).map(p => p + ':Fold'), ...x];
  const drawSteps = (intro, list) => [{ say: intro + ' Paint the glowing cells, then CHECK.' }, ...list];
  // ---------- range narrowing: { nr: [line, upto, seats], st?, src?, say } ----------
  // each seat's range = product of its own action frequencies along the line (exact solver data, nothing estimated);
  // hands its latest action dropped are crossed out
  function seatRange(line, seat, st, src) {
    let w = HANDS.map(() => 1), prev = null;
    line.forEach((x, i) => {
      const [p, a] = x.split(':'); if (p !== seat) return;
      const sp = findSpot(p, line.slice(0, i), st, src), k = sp ? sp.acts.indexOf(a) : -1; if (k < 0) return;
      prev = w; w = w.map((v, h) => v * freqs(sp, HANDS[h])[k] / 100);
    });
    return [w, prev];
  }
  function paintNR(st) {
    const [line, upto, seats] = st.nr, L = line.slice(0, upto), cb = w => w.reduce((a, v, i) => a + v * combos(HANDS[i]), 0) / 13.26;
    $('#tutBody').innerHTML = `${ring(seats[seats.length - 1], L, { dealer: 1 })}<div class="tGrids">${seats.map(p => {
      const [w, prev] = seatRange(L, p, st.st || 100, st.src), was = prev && prev.some(v => v < 1) ? prev : null;
      return `<div class="tGrid nr"><b>${p} ${was ? Math.round(cb(was) * 10) / 10 + '% → ' : ''}${Math.round(cb(w) * 10) / 10}%</b><div>${w.map((v, i) => `<i class="${was && was[i] > 0.05 && v < was[i] * 0.5 ? 'cut' : ''}" style="background:linear-gradient(90deg,#FF5A36 ${Math.round(v * 100)}%,#EFE8D6 0)"></i>`).join('')}</div></div>`; }).join('')}</div>`;
  }
  function paintDraw(st) {
    const sp = findSpot(st.draw, st.line || FT(st.draw), st.st || 100, st.src), on = new Set();
    const pl = HANDS.map(h => freqs(sp, h)[0] < 50), nb = i => [i - 13, i + 13, i % 13 ? i - 1 : -1, i % 13 < 12 ? i + 1 : -1].filter(j => j >= 0 && j < 169);
    // only borderline hands are yours to paint: mixed ones plus the edge of the range (max 18, closest to 50/50 first); the rest is pre-filled and locked
    const ask = new Set(HANDS.map((h, i) => [i, Math.abs(freqs(sp, h)[0] - 50)]).filter(([i, d]) => d < 40 || nb(i).some(j => pl[j] !== pl[i])).sort((x, y) => x[1] - y[1] || Math.random() - .5).slice(0, 18).map(x => x[0]));
    $('#tutBody').innerHTML = `<div class="tDraw">${HANDS.map((h, i) => `<i data-i="${i}" class="${ask.has(i) ? 'ask' : pl[i] ? 'on lk' : 'lk'}">${h}</i>`).join('')}</div><div id="tutRes" class="hidden"></div>`;
    const g = $('#tutBody .tDraw'); let mode = null;
    const hit = e => {
      const el = document.elementFromPoint(e.clientX, e.clientY); if (!el || !g.contains(el) || el.dataset.i === undefined || g.classList.contains('done')) return;
      const i = +el.dataset.i; if (!ask.has(i)) return; if (mode === null) mode = !on.has(i); mode ? on.add(i) : on.delete(i); el.classList.toggle('on', mode);
    };
    g.onpointerdown = e => { mode = null; hit(e); }; g.onpointermove = e => { if (e.buttons) hit(e); }; g.onpointerup = () => { mode = null; };
    $('#tutNext').classList.remove('hidden'); $('#tutNext').textContent = 'CHECK';
    $('#tutNext').onclick = () => {
      $('#tutNext').onclick = nextStep; g.classList.add('done');
      let ok = 0, miss = 0, extra = 0;                                   // graded on the borderline cells only
      ask.forEach(i => { const c = g.children[i]; c.classList.remove('ask'); c.classList.toggle('on', pl[i]); if (pl[i] === on.has(i)) { ok++; c.classList.add('ok'); } else { pl[i] ? miss++ : extra++; c.classList.add(pl[i] ? 'miss' : 'xtra'); } });   // reveal the answer on every asked cell
      const acc = ask.size ? ok / ask.size : 1; score[0] += acc; score[1]++;
      verdict(acc >= 0.8, `${ok}/${ask.size} right. Red = play, empty = fold. Dashed = you missed it, crossed = you added it. Solver plays ${100 - sp.tot[0]}%.`);
    };
  }
  // ---------- chapters ----------
  // pick: { src, st (num|array; cash default 100), type, hero, f(spot), h (hand regex), n, mixed, odds, min (clear-answer %) }
  // R(): a range card from the data, label gets the live play %
  const R = (hero, line, st = 100, src, label) => ({ rg: [hero, line, st, src], label });
  const ag = s => s.line.filter(x => !/:(Fold|Call|Check)/.test(x)), who = x => (x || '').split(':')[0];
  const opener = s => who(s.line.find(x => /:Raise/.test(x))), last = s => who(ag(s).pop());
  const shoved = s => s.line.some(x => /All-in/.test(x)), limped = s => s.line.some(x => /Limp/.test(x));
  const BL = ['SB', 'BB'], ALL_ST = [20, 40, 60, 100];
  const BTN_BOARDS = ['JdJc3h', 'TdTc3h', 'KdKc6c', 'KcQc8c', 'Qc5c2c', 'Kc6c4c', 'Ac3d2h', 'Ac7d4h', 'AcQc3d', 'Kc6d2h', 'Qc6d3h', 'Kc7d4h', '9c8d7d', 'Tc8d7h', 'JcTc9d', '4d4c2h', '6c4c2d', 'Tc4d3h'];
  const BOARD_Q = BTN_BOARDS.map(b => ['100bb_BTN_BB_srp', b, 'Check']);
  const CHAPTERS = [
    // Basics: cash 100bb
    { id: 'table', name: 'Table & seats', sub: 'Positions, blinds, moves', steps: () => [...B.slice(0, 19), B[35]] },
    { id: 'open', name: 'Opening by seat', sub: 'The later the seat, the wider the range', pick: { type: 'RFI', n: 7, why: ['seat', 'suit'] },
      steps: () => [B[10], { say: 'Same hand, different seat, different answer. The later you sit, the more hands you open.', ring: { dealer: 1, zones: 1 } }, B[19],
        { say: 'UTG has five players behind who can wake up with a big hand. The Button has only the two blinds, and acts last after the flop.' },
        R('UTG', FT('UTG'), 100, 0, 'UTG opens'), R('BTN', FT('BTN'), 100, 0, 'BTN opens'),
        { say: 'Small blind: only the BB is left, but you play every street out of position. Raise or fold.' }] },
    { id: 'vsopen', name: 'Facing an open', sub: 'Call, 3-bet or fold behind a raise', pick: { type: 'vs_open', f: s => s.hero !== 'BB', n: 7, why: ['price', 'fe', 'block', 'suit'] },
      steps: () => [B[13], { say: 'In the BB you already paid 1, so you defend a lot. In the SB you play out of position: 3-bet or fold.', ring: { dealer: 1, hl: ['SB', 'BB'], blinds: 1 } }, B[20], B[21], B[24],
        { say: 'In position (HJ, CO, BTN) a call invites a squeeze from the blinds. Mostly 3-bet or fold.' }, { say: 'Bluff with hands just below your calls, like A5s. Not AJo: it hates a 4-bet.' }, R('BTN', OP('CO', 'BTN'), 100, 0, 'BTN vs CO plays')] },
    { id: 'bbdef', name: 'BB defense', sub: 'You already paid 1: the price is good', pick: { hero: 'BB', type: 'vs_open', st: ALL_ST, f: s => !shoved(s), n: 7, why: ['price', 'suit'] },
      steps: () => [{ say: 'In the BB you already paid 1 and nobody acts after you. That makes the price to call small.' },
        { say: 'Against a wide Button or SB, defend a lot. Against UTG the range is strong: junk folds, even at a good price.' },
        R('BB', OP('BTN', 'BB'), 100, 0, 'BB vs BTN plays'), R('BB', OP('UTG', 'BB'), 100, 0, 'BB vs UTG plays'),
        { say: 'Shorter stacks (20-40bb): the BB calls less, and its 3-bets turn into shoves.' }] },
    { id: 'sb_def', name: 'SB: 3-bet or fold', sub: 'No calling from the small blind', pick: { type: 'vs_open', hero: 'SB', n: 7, why: ['fe', 'block', 'suit'] },
      steps: () => [{ say: 'Small blind facing a raise: 3-bet or fold.' }, { say: 'Why no call? The BB is still behind and can squeeze, and you play every street out of position.' }, R('SB', OP('BTN', 'SB'), 100, 0, 'SB vs BTN 3-bets')] },
    { id: 'vs3', name: 'Facing a 3-bet', sub: 'Fold, call or 4-bet', pick: { type: 'vs_3bet', n: 7, why: ['price', 'block', 'fe', 'suit'] },
      steps: () => [B[11], B[12], { say: 'They re-raised you. Hands that were fine to open are often a fold now. Keep the best, call some suited hands in position.' }, B[22], B[23],
        { say: 'When a blind 3-bets your open, you have position: you can call more, mostly pairs and suited broadways.' }] },
    { id: 'suited', name: "Suited isn't free", sub: 'Same cards, with and without the suit', pick: { type: ['RFI', 'vs_open'], h: /^[2-9TJQKA]{2}[so]$/, n: 7, why: ['suit'] },
      steps: () => [{ say: 'Same suit adds only about 3% equity. K3s from UTG is still a fold.' }, { say: 'But the suit makes flushes and flush draws, so the hand can keep going after the flop. Each question compares a hand with its twin.' }] },
    { id: 'stack', name: 'Stack depth', sub: 'Why the same hand changes at 10bb', steps: () => B.slice(25, 35) },
    { id: 'odds', name: 'Pot odds & equity', sub: 'Is the price right?', pick: { src: 'tourney', type: 'call_push', hero: 'BB', odds: 1, n: 8 }, steps: oddsSteps },
    // Advanced: cash, all stacks
    { id: 'one', tab: 1, name: 'Change one thing', sub: 'Same hand, one difference, a different answer', pick: { pairs: ['seat', 'stack', 'board', 'seat', 'stack', 'board'], fl: [['100bb_BTN_BB_srp']] },
      steps: () => [{ say: 'Tables give you a new spot every hand. Here you get the same hand twice, with ONE thing changed.' }, { say: 'The seat, the stack or the board. Watch how the answer moves, and why.' }] },
    { id: 'boards', tab: 4, name: 'Board types', sub: 'Which flops the raiser bets, and how big', pick: { fl: BOARD_Q, n: 7 }, steps: boardSteps },
    { id: 'narrow', tab: 1, name: 'Watch ranges shrink', sub: 'Every action removes hands', steps: () => { const l = ['UTG:Fold', 'HJ:Fold', 'CO:Raise 2.5', 'BTN:3-bet 7.5', 'SB:Fold', 'BB:Fold', 'CO:Call 7.5']; return [
      { say: 'Every action tells you something. Watch two ranges shrink, hand by hand.' },
      { nr: [l, 3, ['CO']], say: 'CO opens to 2.5. Red: every hand CO opens.' },
      { nr: [l, 4, ['CO', 'BTN']], say: 'You 3-bet from the Button. Your range is small and strong.' },
      { nr: [l, 7, ['CO', 'BTN']], say: 'CO calls. Crossed out: hands CO folds or 4-bets. The best hands 4-bet, so what calls is narrow and has no AA or KK.' }]; } },
    { id: 'squeeze', tab: 1, name: 'Squeeze', sub: 'An open and a caller in front', pick: { type: 'vs_open_callers', calls: 1, st: ALL_ST, hero: BL, ans: a => /^(3-bet|All-in)/.test(a), n: 7, why: ['fe', 'block', 'suit'] },
      steps: () => [{ say: 'Someone opens, someone just calls. The caller is capped: with a monster they would have 3-bet.' }, { say: 'Squeeze: 3-bet big. Two players have to fold, but the dead money is bigger too.' }] },
    { id: 'cold4', tab: 1, name: 'Cold 4-bet', sub: 'Open plus 3-bet before you', pick: { type: 'cold_4bet', n: 7, why: ['block', 'fe', 'suit'] },
      steps: () => [{ say: 'An open and a 3-bet before you act. Two strong ranges. Most hands are a fold, even pretty ones.' }, { say: 'Keep the very best. 4-bet them, or call a few in position.' }] },
    { id: 'jam', tab: 1, name: 'Facing a 4-bet', sub: 'Fold, call or shove, and why blockers matter', pick: { type: ['vs_4bet', 'vs_jam'], st: ALL_ST, n: 7, why: ['block', 'price', 'fe'] },
      steps: () => [{ say: 'You 3-bet. They came back with a 4-bet. Now the pot is big and stacks are getting short.', ladder: 3 },
        { say: 'Holding an ace means they hold fewer aces: fewer AA and AK. That is a blocker.' },
        { say: 'Aces and kings go all-in. A few small aces shove too: the ace blocks their best hands. AQo and KQo look strong but are crushed by a 4-bet range.' }] },
    { id: 'short', tab: 1, name: 'Short stacks: 3-bet = shove', sub: '20-40bb cash: shove, call a shove, or fold', pick: { st: [20, 40], f: s => s.acts.some(a => /^All-in/.test(a)), ans: (a, s) => /^All-in/.test(a) || /^Call/.test(a) && shoved(s), n: 7, why: ['price', 'fe', 'block'] },
      steps: () => [{ say: '40bb: a 4-bet is basically all-in. 20bb: a 3-bet would be most of your stack, so the 3-bet is all-in.', depth: 2 },
        { say: 'High cards and fold equity gain value. A5s and 76s lose it: there is no stack left to win later.' },
        { say: 'Facing a shove there is no more betting: just your equity against their range versus the price. Calling needs a better hand than shoving.' }, R('SB', FT('SB'), 20, 0, 'SB first in, 20bb')] },
    // Tourney: 4-40bb, BB ante
    { id: 't_ante', tab: 2, name: 'The ante: a cheaper price', sub: 'More dead money, wider opens and defense', pick: { src: 'tourney', st: [20, 25, 40], f: s => s.type === 'RFI' && s.hero !== 'BB' && s.hero !== 'SB' || s.type === 'vs_open' && s.hero === 'BB' && !shoved(s) && !limped(s), n: 7, why: ['price', 'seat', 'suit'] },
      steps: () => [{ say: 'Tournament: the BB posts 1 blind plus 1 ante. The pot starts at 2.5, not 1.5.' }, { say: 'More to win before the flop: open wider. The BB gets a huge price against a small open: defend much wider than in cash.' }, R('BTN', FT('BTN'), 25, 'tourney', 'BTN opens, 25bb'), R('BB', OP('BTN', 'BB'), 25, 'tourney', 'BB vs BTN, 25bb')] },
    { id: 't_push', tab: 2, name: 'Push or fold', sub: '4 to 10bb: shove or fold', pick: { src: 'tourney', st: [4, 5, 6, 7, 8, 10], f: s => (s.type === 'push' || s.type === 'RFI') && s.hero !== 'BB' && !s.line.some(x => !/:Fold$/.test(x)), ans: a => /^All-in/.test(a), n: 7, why: ['fe', 'seat', 'block'] },
      steps: () => [{ say: 'Under about 12bb: shove or fold. A small raise gives them a cheap re-shove.', depth: 3 }, { say: 'The later your seat, the fewer players can wake up with a hand. Shove wider.' }, R('BTN', FT('BTN'), 8, 'tourney', 'BTN shoves 8bb'), R('CO', FT('CO'), 10, 'tourney', 'CO plays 10bb')] },
    { id: 't_call', tab: 2, name: 'Calling a shove', sub: 'Tighter than shoving', pick: { src: 'tourney', type: 'call_push', n: 7, why: ['price', 'block'] },
      steps: () => [{ say: 'Calling needs a better hand than shoving. A shove can win when they fold. A call never can.' }, R('BB', [...FT('BTN'), 'BTN:All-in 8', 'SB:Fold'], 8, 'tourney', 'BB calls BTN 8bb')] },
    { id: 't_limp', tab: 2, name: 'The SB limp game', sub: 'SB completes, BB checks or raises', pick: { src: 'tourney', f: s => s.type === 'RFI' && (s.hero === 'SB' || s.hero === 'BB' && limped(s)), n: 7, why: ['limp', 'fe', 'suit'] },
      steps: () => [{ say: 'Folded to the SB with an ante. Completing costs 0.5 into a 2.5 pot. Cheap.' }, { say: 'So the solver limps a lot here. Strong hands limp too, so the limp is not weak.' }, R('SB', FT('SB'), 25, 'tourney', 'SB plays 25bb'),
        { say: 'In the BB against a limp you can check for free. Raise strong hands and some weak ones. Shorter stacks: the raise becomes a shove.' }] },
    { id: 't_shove', tab: 2, name: 'Shove at 15-25bb', sub: 'Open-shove, or re-shove over an open', pick: { src: 'tourney', st: [15, 20, 25], f: s => s.hero !== 'BB' && !limped(s) && (s.type === 'RFI' || s.type === 'vs_open' && !shoved(s)), ans: a => /^All-in/.test(a), n: 7, why: ['fe', 'block', 'seat'] },
      steps: () => [{ say: 'From about 25bb down, late seats start to shove instead of raise.' }, { say: 'Someone opens? A re-shove wins their open plus the blinds and ante, no flop needed. Too good to fold, too weak to call: shove.' }, R('BTN', FT('BTN'), 15, 'tourney', 'BTN plays 15bb')] },
    // Drills
    { id: 'book', tab: 3, name: 'Range book', sub: 'Every seat\'s opening range', open: () => openPlace('book', 'academy') },
    { id: 'draw', tab: 3, name: 'Draw the range', sub: 'Paint each seat\'s opens', steps: () => drawSteps('Paint every hand you would open.', ['UTG', 'HJ', 'CO', 'BTN', 'SB'].map(p => ({ draw: p, say: `${p}. Folded to you.` }))) },
    { id: 'draw_bb', tab: 3, name: 'Draw BB defense', sub: 'Paint what the BB plays', steps: () => drawSteps('Paint every hand the BB plays (call or 3-bet).', ['BTN', 'CO', 'UTG', 'SB'].map(o => ({ draw: 'BB', line: OP(o, 'BB'), say: `${o} opens. You are BB.` }))) },
    { id: 'draw_20', tab: 3, name: 'Draw 20bb opens', sub: 'Cash, short stack', steps: () => drawSteps('20bb cash. Paint every hand you play (raise or shove).', ['UTG', 'CO', 'BTN', 'SB'].map(p => ({ draw: p, st: 20, say: `${p}, 20bb. Folded to you.` }))) },
    { id: 'draw_push', tab: 3, name: 'Draw push ranges', sub: '8bb tournament shoves', steps: () => drawSteps('Paint every hand you shove.', ['UTG', 'CO', 'BTN', 'SB'].map(p => ({ draw: p, st: 8, src: 'tourney', say: `${p}, 8bb. Shove or fold.` }))) },
  ];
  const prog = () => store.get().acad || {};
  // one-line story of the action so far, from hero's point of view
  const VB = { Raise: ['open', 'opens'], Limp: ['limp', 'limps'], Call: ['call', 'calls'], Check: ['check', 'checks'], '3-bet': ['3-bet to', '3-bets to'], '4-bet': ['4-bet to', '4-bets to'], 'All-in': ['shove', 'shoves'], Fold: ['fold', 'folds'] };
  function tell(s) {
    const inn = new Set(), out = [];
    s.line.forEach(x => {
      const [p, a] = x.split(':'), [v, amt] = a.split(' '), me = p === s.hero;
      if (v === 'Fold' && !inn.has(p)) return;
      const vb = v === 'Raise' && out.length ? ['raise to', 'raises to'] : VB[v];
      out.push(`${me ? (out.length ? 'you' : 'You') : p} ${vb[me ? 0 : 1]}${/to$/.test(vb[0]) ? ' ' + amt : ''}`); inn.add(p);
    });
    return (out.length ? out.join(', ') + '.' : 'Folded to you.') + ` You're ${s.hero}.`;
  }
  function cardsFor(h, rnd = Math.random) {
    const s1 = SU[Math.floor(rnd() * 4)];
    let s2 = h.length === 2 || h[2] === 'o' ? SU[(SU.indexOf(s1) + 1 + Math.floor(rnd() * 3)) % 4] : s1;
    return [h[0] + s1, h[1] + s2];
  }
  // pick decisions with a clear answer (>= 90%, best by >= 0.1bb) and a reason the data backs up
  function pickHands(c) {
    const P = c.pick, src = P.src === 'tourney' ? tspots : P.src === 'icm' ? ispots : spots, has = (v, x) => v === undefined || [].concat(v).includes(x), min = P.min || 90;
    const pool = src.filter(s => has(P.st === undefined && !P.src ? 100 : P.st, s.st) && has(P.type, s.type) && has(P.hero, s.hero) && has(P.op, opener(s)) && has(P.la, last(s)) && has(P.sc, s.sc) && (!P.f || P.f(s)) && (P.calls || !s.line.some(x => /:Call/.test(x))));
    const out = [], used = new Set(), seat = {}, rnd = seeded(c.id), N = Math.min(P.n, 7);   // same questions every time; 4 taught + 3 recap
    for (let tries = 0; pool.length && out.length < N && tries < 3000; tries++) {
      const s = pool[Math.floor(rnd() * pool.length)], n = s.acts.length;
      let live = s.w.filter((v, i) => i % 2 === 0 && !(s.x && s.x.includes(v))); if (P.h) live = live.filter(i => P.h.test(HANDS[i]));
      if (!live.length) continue;
      const hi = live[Math.floor(rnd() * live.length)];
      const h = HANDS[hi], f = s.acts.map((_, k) => s.f.charCodeAt(hi * n + k) - 48), top = Math.max(...f);
      const fold = f[0] === top, want = out.length % 2 === 0;               // alternate fold / play answers (not with a hand filter)
      // edge-of-range hands first (the last ~20 hands in or the first ~20 out), with a clear answer (>= 70%). AA and 72o rarely (user 12-17)
      if (top < 90 || (!P.h && tries < 1500 && fold === want)) continue;
      const key = s.st + s.hero + s.line.join() + h; if (used.has(key) || (tries < 2000 && (seat[s.hero] || 0) >= 2)) continue;   // spread the seats
      let why = P.odds ? undefined : preWhy(c, s, h, P.src); if (!P.odds && !why) continue;   // only hands the data can explain
      if (P.odds) {                                                        // only hands where price vs equity gives the solver's answer
        const r = villainRange(s, P.src); if (!r) continue;
        const o = potOdds(s, P.src), q = eqVs(h, r); if (Math.abs(q - o.need) < 0.04 || (q > o.need) === fold) continue;
        why = `${fold ? 'Fold' : 'Call'}. You pay ${o.add} into a final pot of ${o.pot}: you need ${pc(o.need)}. ${h} has ${pc(q)} against their shoving range.`;
      }
      used.add(key); seat[s.hero] = (seat[s.hero] || 0) + 1;
      out.push({ hero: s.hero, line: s.line, hand: h, cards: cardsFor(h, rnd), st: s.st, src: P.src, sp: s, say: `${P.src === 'tourney' ? 'Tourney' : 'Cash'} ${s.st}bb. ` + (s.note ? s.note.replace(' · ', '. ') + '. ' : '') + tell(s), auto: 1, odds: P.odds, why });
    }
    return out;
  }
  // flop chapters: P.fl = [[spot, board, node, 'hand classes'?], ...]; clear hands first, and the right action varies
  function pickFlop(c) {
    const P = c.pick, out = [], used = new Set(), per = {}, rnd = seeded(c.id), N = Math.min(P.n, 7); let prev = -1;
    for (let t = 0; out.length < N && t < 3000; t++) {
      const [sn, b, nk, hs] = P.fl[Math.floor(rnd() * P.fl.length)], sp = FLD[sn], n = sp && sp.boards[b] && sp.boards[b][nk]; if (!n) continue;
      const hl = hs ? hs.split(' ') : Object.keys(n.h), h = hl[Math.floor(rnd() * hl.length)], fr = n.h[h]; if (!fr) continue;
      const top = Math.max(...fr), bi = fr.indexOf(top), key = sn + b + nk + h;
      if (used.has(key) || (t < 1500 && bi === prev) || (t < 2000 && (per[b] || 0) >= 2)) continue;
      const cards = BC_FLOP.deal(h, b), s = BC_FLOP.story(sp, nk); if (!cards || !s) continue;
      const why = flopWhy(sp, b, nk, n, h); if (!why) continue;   // only hands the data can explain
      used.add(key); prev = bi; per[b] = (per[b] || 0) + 1;
      out.push({ fl: [sn, b, nk], hand: h, cards, why, say: `${stTag(sn)} ${s.pre} ${s.now} You're ${s.hero}.` });
    }
    return out;
  }
  function autoWhy(sp, st, f) {
    const n = sp.acts.length, i = HANDS.indexOf(st.hand), e = sp.acts.map((_, k) => sp.e[i * n + k] / 100);
    const best = f.indexOf(Math.max(...f)), nm = a => a.split(' ')[0];
    const ev = e[best] - e[0];
    if (Math.max(...f) < 75) return `${st.hand} is a mix here. The solver splits ${sp.acts.map((a, k) => f[k] >= 10 ? nm(a) + ' ' + f[k] + '%' : '').filter(Boolean).join(', ')}.`;
    return best === 0 ? `${st.hand}: Fold. Playing it loses about ${Math.abs(Math.max(...e.slice(1))).toFixed(2)}bb.` : `${st.hand}: ${nm(sp.acts[best])}. Worth +${ev.toFixed(2)}bb more than folding.`;
  }
  // ---------- picked questions with reasons (user 12-21: Academy must explain, not repeat the tables) ----------
  // Each chapter deals the same questions every time (seeded by its id), and only hands whose answer the data can explain:
  // the hand sits on the edge of the range (a neighbour plays differently), plus a chapter reason when the numbers agree.
  const seeded = id => { let s = 7; for (const ch of id) s = (s * 31 + ch.charCodeAt(0)) % 2147483647; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
  const RANKS = '23456789TJQKA', VERB = a => ({ Fold: 'folds', Call: 'calls', Check: 'checks', Limp: 'limps', Raise: 'raises', '3-bet': '3-bets', '4-bet': '4-bets', '5-bet': '5-bets', 'All-in': 'shoves' })[a.split(' ')[0]] || a.split(' ')[0].toLowerCase();
  const topOf = (s, h) => { const f = freqs(s, h), m = Math.max(...f); return { k: f.indexOf(m), m }; };
  const AGG = a => /^(Raise|3-bet|4-bet|5-bet|All-in)/.test(a), NOUN = a => ({ Raise: 'raise', '3-bet': '3-bet', '4-bet': '4-bet', '5-bet': '5-bet', 'All-in': 'shove' })[a.split(' ')[0]];
  // reasons (review 12-21): seat, price, blockers, playability (the suit), fold equity. Each comes from the data and must point the same way as the answer.
  function seatWhy(s, h, src, best) {   // the same hand from every first-in seat
    if (s.type !== 'RFI' && s.type !== 'push') return null;
    const seats = ['UTG', 'HJ', 'CO', 'BTN', 'SB'].map(p => { const sp = findSpot(p, POS.slice(0, POS.indexOf(p)).map(x => x + ':Fold'), s.st, src); return sp ? [p, topOf(sp, h).k > 0] : null; }).filter(Boolean);
    const on = seats.filter(x => x[1]).map(x => x[0]), off = seats.filter(x => !x[1]).map(x => x[0]);
    if (!on.length || !off.length || on.includes(s.hero) !== best > 0) return null;
    return `${h} first in plays from ${on.join(', ')} and folds from ${off.join(', ')}: the fewer players behind you, the fewer can wake up with a better hand.`;
  }
  function priceWhy(s, h, src, best) {   // a call (or a fold) against one raiser: price vs equity
    if (!/^(Call|Fold)/.test(s.acts[best]) || !s.acts.some(a => /^Call/.test(a))) return null;
    const r = villainRange(s, src); if (!r || !EQ) return null;
    const ag = s.line.filter(x => who(x) !== s.hero && !/:(Fold|Call|Check)$/.test(x)).pop(), [v, act] = ag.split(':'), to = +act.split(' ').pop();
    let mine = s.hero === 'BB' ? 1 : s.hero === 'SB' ? 0.5 : 0; s.line.forEach(x => { if (who(x) === s.hero) { const a = +x.split(' ').pop(); if (!isNaN(a)) mine = a; } });
    const add = +(to - mine).toFixed(2), pot = +(s.pot + add).toFixed(2), need = add / pot, q = eqVs(h, r), call = /^Call/.test(s.acts[best]);
    if (!(add > 0) || call !== q > need || Math.abs(q - need) < 0.03) return null;
    return `You pay ${add} into a final pot of ${pot}: you need ${pc(need)}. ${h} has ${pc(q)} against the ${v} ${NOUN(act) || act.split(' ')[0].toLowerCase()} range.`;
  }
  function blockWhy(s, h, best) {   // what your cards remove from AA, KK and AK
    if (!AGG(s.acts[best])) return null;
    const nA = [...h.slice(0, 2)].filter(x => x === 'A').length, nK = [...h.slice(0, 2)].filter(x => x === 'K').length, C2 = n => n * (n - 1) / 2;
    const out = [['AA', 6, C2(4 - nA)], ['KK', 6, C2(4 - nK)], ['AK', 16, (4 - nA) * (4 - nK)]].filter(x => x[2] < x[1]).map(([x, all, n]) => `${x} ${all} → ${n}`);
    return out.length ? `Your cards cut their best hands: ${out.join(', ')} combos.` : null;
  }
  function suitWhy(s, h, best) {   // the same two ranks with and without the suit
    if (h.length === 2) return null;
    const sib = h.slice(0, 2) + (h[2] === 's' ? 'o' : 's'), t = topOf(s, sib); if (t.m < 75 || (t.k > 0) === (best > 0)) return null;
    if (h[2] === 's' && best > 0) return `${h} plays, but ${sib} folds: the suit adds flushes and flush draws, so the hand can keep going after the flop.`;
    if (h[2] === 'o' && !best) return `${h} folds, but ${sib} plays: without the suit it makes far fewer flushes and strong draws.`;
    return null;
  }
  // how often everyone left folds to an aggressive action (chained through the solver's own spots; null when a spot is missing)
  function foldEq(s, act, src) {
    const S = src === 'tourney' ? tspots : spots, out = new Set(s.line.filter(x => /:Fold$/.test(x)).map(who)).add(s.hero), left = POS.filter(p => !out.has(p)).length;
    let p = 1, line = s.line.concat(s.hero + ':' + act);
    for (let n = 0; n < left; n++) {
      const k = line.join('/'), sp = S.find(x => x.st === s.st && x.line.join('/') === k), fi = sp ? sp.acts.indexOf('Fold') : -1; if (fi < 0) return null;
      p *= sp.tot[fi] / 100; line = line.concat(sp.hero + ':Fold');   // tot = the whole range's action split (w is a sampling weight, not the range)
    }
    return left ? p : null;
  }
  function feWhy(s, h, src, best) {
    const n = s.acts.length, i = HANDS.indexOf(h), aggs = s.acts.map((a, k) => k).filter(k => AGG(s.acts[k])); if (!aggs.length) return null;
    const ak = AGG(s.acts[best]) ? best : aggs.sort((x, y) => s.e[i * n + y] - s.e[i * n + x])[0], p = foldEq(s, s.acts[ak], src); if (p == null) return null;
    if (ak === best) return p >= 0.3 ? `When you ${NOUN(s.acts[ak])}, everyone folds ${pc(p)} of the time and the ${s.pot}bb in the middle is yours.` : null;
    return p < 0.45 ? `A ${NOUN(s.acts[ak])} would take the pot right away only ${pc(p)} of the time.` : null;
  }
  function limpWhy(s, h, best) {   // completing from the SB
    if (!/^Limp/.test(s.acts[best]) || !EQ) return null;
    const q = eqVs(h, new Array(169).fill(1)); if (q < 0.3) return null;
    return `Completing costs only 0.5bb to play a ${s.pot + 0.5}bb pot, and ${h} has ${pc(q)} against a random hand.`;
  }
  function preWhy(c, s, h, src) {
    const P = c.pick, f = freqs(s, h), best = f.indexOf(Math.max(...f)); if (f[best] < 90) return null;
    const n = s.acts.length, i = HANDS.indexOf(h), ev = s.acts.map((_, k) => s.e[i * n + k] / 100), order = ev.map((_, k) => k).sort((x, y) => ev[y] - ev[x]);
    if (order[0] !== best || ev[best] - ev[order[1]] < 0.1) return null;          // the answer must clearly beat the next play (>= 0.1bb)
    if (best > 0 && P.ans && !P.ans(s.acts[best], s)) return null;
    const R = { seat: () => seatWhy(s, h, src, best), price: () => priceWhy(s, h, src, best), fe: () => feWhy(s, h, src, best), suit: () => suitWhy(s, h, best), limp: () => limpWhy(s, h, best),
      block: () => { const b = blockWhy(s, h, best), e = b && feWhy(s, h, src, best); return b && (e ? b + ' ' + e : b); } };
    let why = null; for (const k of P.why || []) if ((why = R[k]())) break;
    if (!why) return null;
    const nm = k => s.acts[k].split(' ')[0];
    return `${nm(best)}. ${why} ${nm(best)} beats ${nm(order[1]).toLowerCase()} by ${(ev[best] - ev[order[1]]).toFixed(2)}bb.`;
  }
  // flop: what a hand class makes on this board, the same for every suit combo of the class (else null: the data averages the combos)
  const RK = '23456789TJQKA';
  function cardDesc(cards, bd) {
    const all = cards.concat(bd), mine = new Set(cards), suit = x => all.filter(c => c[1] === x), ranks = cs => new Set(cs.map(c => c[0] === 'A' ? [12, -1] : [RK.indexOf(c[0])]).flat());
    const runs = set => { const out = []; for (let lo = -1; lo <= 8; lo++) { const need = [0, 1, 2, 3, 4].map(d => lo + d); out.push(need.filter(r => !set.has(r))); } return out; };
    const hr = ranks(cards), uses = (lo) => [0, 1, 2, 3, 4].some(d => hr.has(lo + d));
    const flS = 'shdc'.split('').find(x => suit(x).length >= 5 && suit(x).some(c => mine.has(c)));
    const st = runs(ranks(all)).some((m, j) => !m.length && uses(j - 1));
    let made = flS ? 'a flush' : st ? 'a straight' : null;
    if (!made) {
      const k = BC_LAB.kind(cards, bd), top = Math.max(...bd.map(c => RK.indexOf(c[0]))), pp = cards[0][0] === cards[1][0] && RK.indexOf(cards[0][0]) > top;
      const cnt = r => bd.filter(c => c[0] === r).length, [r1, r2] = [cards[0][0], cards[1][0]];
      const big = r1 === r2 ? (cnt(r1) ? 'a set' : null) : cnt(r1) && cnt(r2) ? 'two pair' : cnt(r1) === 2 || cnt(r2) === 2 ? 'trips' : null;
      made = [big || 'two pair or better', pp ? 'an overpair' : 'top pair', 'a weaker pair', null, null][k];
    }
    let draw = null;
    if (!flS && !st) {
      const fd = 'shdc'.split('').find(x => suit(x).length === 4 && suit(x).some(c => mine.has(c)));
      const outs = new Set(); runs(ranks(all)).forEach((m, j) => { if (m.length === 1 && uses(j - 1)) outs.add(m[0]); });
      const sd = outs.size >= 2 ? 'an open-ender' : outs.size ? 'a gutshot' : null;
      const f = fd ? (cards.some(c => c === 'A' + fd) ? 'the nut flush draw' : 'a flush draw') : null;
      draw = f && sd ? f + ' and ' + sd : f || sd;
    }
    return made ? made + (draw ? ' and ' + draw : '') : draw ? draw + ' and no pair' : 'no pair and no draw';
  }
  const CD = {};   // memo: hand class + board -> description
  function classDesc(h, bd) {
    const key = h + bd.join(''); if (key in CD) return CD[key];
    return (CD[key] = classDesc0(h, bd));
  }
  function classDesc0(h, bd) {
    const used = new Set(bd), seen = new Set();
    for (const x of 'shdc') for (const y of 'shdc') {
      if (h.length === 2 ? x >= y : h[2] === 's' ? x !== y : x === y) continue;
      const a = h[0] + x, b = h[1] + y; if (used.has(a) || used.has(b)) continue;
      seen.add(cardDesc([a, b], bd)); if (seen.size > 1) return null;
    }
    return seen.size ? [...seen][0] : null;
  }
  function flopWhy(sp, b, nk, n, h) {
    const fr = n.h[h], m = Math.max(...fr), bi = fr.indexOf(m); if (m < 85 || (n.x || []).includes(h) || !window.BC_LAB) return null;
    const bd = b.match(/../g), mine = classDesc(h, bd); if (!mine) return null;
    const e = n.e && n.e[h], gap = e ? e[bi] - Math.max(...e.filter((_, k) => k !== bi)) : null; if (e && gap < 0.1) return null;
    const same = Object.entries(n.h).filter(([x]) => x !== h && classDesc(x, bd) === mine).map(([, xf]) => xf); if (same.length < 2) return null;
    const share = same.reduce((a, xf) => a + xf[bi], 0) / same.length; if (share < 75) return null;
    const act = n.a[bi].split(' ')[0], evl = e ? ` ${act} keeps ${gap.toFixed(2)}bb more than ${n.a.length > 2 ? 'the next best play' : n.a[1 - bi].split(' ')[0].toLowerCase()}.` : '';
    return `On ${pretty(bd)} your ${h} has ${mine}. Other hands with ${mine} ${VERB(n.a[bi]).replace(/s$/, '')} ${Math.round(share)}% of the time here.${evl}`;
  }
  const pretty = bd => bd.map(c => (c[0] === 'T' ? '10' : c[0]) + SYM[c[1]]).join(' ');
  const stTag = sn => { const m = sn.match(/^(t?)(\d+)bb/); return m ? `${m[1] ? 'Tourney' : 'Cash'} ${m[2]}bb.` : ''; };
  // ---------- "Change one thing": the same hand twice, one difference (seat, stack or board), both answers clear ----------
  const BEHIND = { UTG: 5, HJ: 4, CO: 3, BTN: 2, SB: 1 };
  function clear(s, h) {   // the solver's answer when it is clear: >= 90% and >= 0.1bb better than the next play
    if (!s || !h) return null; const f = freqs(s, h), k = f.indexOf(Math.max(...f)); if (f[k] < 90 || (s.x && s.x.includes(HANDS.indexOf(h)))) return null;
    const n = s.acts.length, i = HANDS.indexOf(h), ev = s.acts.map((_, j) => s.e[i * n + j] / 100), o = ev.map((_, j) => j).sort((x, y) => ev[y] - ev[x]);
    return o[0] === k && ev[k] - ev[o[1]] >= 0.1 ? { k, a: s.acts[k].split(' ')[0], gap: ev[k] - ev[o[1]], next: s.acts[o[1]].split(' ')[0].toLowerCase() } : null;
  }
  const evl = c => `${c.a} beats ${c.next} by ${c.gap.toFixed(2)}bb.`;
  const qStep = (s, h, src, rnd, say, why) => ({ hero: s.hero, line: s.line, hand: h, cards: cardsFor(h, rnd), st: s.st, src, sp: s, say, auto: 1, why });
  const firstIn = (p, st) => findSpot(p, POS.slice(0, POS.indexOf(p)).map(x => x + ':Fold'), st);
  const deep = h => h.length === 2 ? RANKS.indexOf(h[0]) <= 7 : h[2] === 's' && RANKS.indexOf(h[1]) <= 8 && RANKS.indexOf(h[0]) - RANKS.indexOf(h[1]) <= 3;   // small pairs, suited connectors and gappers
  const high = h => h.length === 3 && h[2] === 'o' && RANKS.indexOf(h[1]) >= 7;   // offsuit high cards (9+ kicker)
  // opening folds cost only ~0.01-0.05bb, so the pairs use the BB's defense, where both answers are clear (>= 0.1bb)
  const bbVs = (op, st) => findSpot('BB', OP(op, 'BB'), st);
  function pairSeat(rnd, used) {
    for (let t = 0; t < 600; t++) {
      const h = HANDS[Math.floor(rnd() * 169)]; if (used.has(h)) continue;
      const [o1, o2] = [['UTG', 'BTN'], ['HJ', 'BTN'], ['UTG', 'CO'], ['HJ', 'SB'], ['UTG', 'SB']][Math.floor(rnd() * 5)];
      const A = bbVs(o1, 100), Bs = bbVs(o2, 100), a = clear(A, h), b = clear(Bs, h), r1 = firstIn(o1, 100), r2 = firstIn(o2, 100);
      if (!a || !b || a.k !== 0 || b.k === 0 || !r1 || !r2) continue; used.add(h);
      return [qStep(A, h, undefined, rnd, `Cash 100bb. ${o1} opens. You're BB.`, `${a.a}. ${o1} opens only ${r1.tot[1]}% of hands, and ${h} does badly against that strong range. ${evl(a)}`),
        qStep(Bs, h, undefined, rnd, `One change: same ${h} in the BB, but ${o2} opens instead of ${o1}. Cash 100bb.`, `${b.a}. ${o2} opens ${r2.tot[1]}% of hands, a much weaker range, so ${h} is now worth playing. ${evl(b)}`)];
    }
    return [];
  }
  // cash stacks barely move the fold/call line by >= 0.1bb, so the stack pair is a tournament open: raise at 40bb, shove at 15 or 10bb
  const tIn = (p, st) => findSpot(p, POS.slice(0, POS.indexOf(p)).map(x => x + ':Fold'), st, 'tourney');
  function pairStack(rnd, used) {
    for (let t = 0; t < 800; t++) {
      const h = HANDS[Math.floor(rnd() * 169)], p = ['CO', 'BTN'][Math.floor(rnd() * 2)], lo = [15, 10][Math.floor(rnd() * 2)]; if (used.has(h)) continue;
      const A = tIn(p, 40), Bs = tIn(p, lo), a = clear(A, h), b = clear(Bs, h); if (!a || !b || a.a !== 'Raise' || b.a !== 'All-in') continue;
      const fe = foldEq(Bs, Bs.acts[b.k], 'tourney'); if (fe == null || fe < 0.3) continue; used.add(h);
      return [qStep(A, h, 'tourney', rnd, `Tourney 40bb. Folded to you. You're ${p}.`, `${a.a}. With 40bb a small raise keeps the pot small and leaves room to play after the flop. ${evl(a)}`),
        qStep(Bs, h, 'tourney', rnd, `One change: same ${h} from ${p}, but only ${lo}bb deep. Tourney, folded to you.`, `All-in. A raise to 2 would be a big part of ${lo}bb and invites a re-shove. Shoving wins the ${Bs.pot}bb in the middle when everyone folds, ${pc(fe)} of the time here. ${evl(b)}`)];
    }
    return [];
  }
  function pairBoard(rnd, used) {
    const sn = '100bb_BTN_BB_srp', sp = FLD[sn]; if (!sp) return [];
    const bs = Object.keys(sp.boards), story = BC_FLOP.story(sp, 'Check');
    for (let t = 0; t < 4000; t++) {
      const b1 = bs[Math.floor(rnd() * bs.length)], b2 = bs[Math.floor(rnd() * bs.length)], n1 = sp.boards[b1].Check, n2 = sp.boards[b2].Check; if (b1 === b2 || !n1 || !n2) continue;
      const hs = Object.keys(n1.h).filter(h => n2.h[h] && !used.has(h)), h = hs[Math.floor(rnd() * hs.length)]; if (!h) continue;
      const w1 = flopWhy(sp, b1, 'Check', n1, h), w2 = flopWhy(sp, b2, 'Check', n2, h); if (!w1 || !w2 || classDesc(h, b1.match(/../g)) === classDesc(h, b2.match(/../g))) continue;
      const k1 = n1.h[h].indexOf(Math.max(...n1.h[h])), k2 = n2.h[h].indexOf(Math.max(...n2.h[h])); if (n1.a[k1].split(' ')[0] === n2.a[k2].split(' ')[0]) continue;
      const c1 = BC_FLOP.deal(h, b1), c2 = BC_FLOP.deal(h, b2); if (!c1 || !c2) continue; used.add(h);
      const say = `Cash 100bb. ${story.pre} ${story.now} You're ${story.hero}.`;
      return [{ fl: [sn, b1, 'Check'], hand: h, cards: c1, why: w1, say }, { fl: [sn, b2, 'Check'], hand: h, cards: c2, why: w2, say: `One change: same ${h}, same spot, a different flop. ${story.now}` }];
    }
    return [];
  }
  function pickPairs(c) {
    const rnd = seeded(c.id), used = new Set(), F = { seat: pairSeat, stack: pairStack, board: pairBoard };
    return c.pick.pairs.flatMap(k => F[k](rnd, used));
  }
  // ---------- board types: the BTN's flop bets after a BB check (100bb BTN vs BB), grouped by texture ----------
  const TEX = [['paired', 'Paired boards'], ['mono', 'One-suit boards'], ['ahigh', 'Ace-high boards'], ['dry', 'Dry K, Q or J-high boards'], ['wet', 'Connected boards'], ['low', 'Low boards']];
  function texOf(b) {
    const cs = b.match(/../g), r = cs.map(x => RANKS.indexOf(x[0])).sort((x, y) => y - x), su = new Set(cs.map(x => x[1]));
    if (new Set(r).size < 3) return 'paired'; if (su.size === 1) return 'mono'; if (r[0] === 12) return 'ahigh';
    if (r[0] - r[2] <= 4) return 'wet'; return r[0] >= 9 ? 'dry' : 'low';
  }
  function boardSteps() {
    const sp = FLD['100bb_BTN_BB_srp']; if (!sp) return [{ say: 'Board data is still loading. Try again in a moment.' }];
    const g = {}; Object.entries(sp.boards).forEach(([b, v]) => { const n = v.Check; if (!n) return; const t = texOf(b), x = g[t] || (g[t] = { n: 0, bet: 0, big: 0, ex: b }); x.n++; x.bet += 100 - n.f[0]; x.big += n.f[n.f.length - 1]; });
    const lines = TEX.filter(([k]) => g[k] && g[k].n >= 3).map(([k, name]) => { const x = g[k], bet = Math.round(x.bet / x.n), big = Math.round(x.big / x.n);
      return { say: `${name} (like ${pretty(x.ex.match(/../g))}): the Button bets ${bet}% of its hands, ${big > bet / 2 ? 'mostly the big size (75% pot)' : 'mostly the small size (33% pot)'}.`, bet }; });
    const top = lines.slice().sort((a, b) => b.bet - a.bet);
    return [{ say: 'Cash 100bb. The Button opens, the BB calls, the BB checks the flop. How often should the Button bet?' }, { say: `It depends on the board. Here is what the solver does over ${Object.keys(sp.boards).length} flops.` },
      ...lines.map(({ say }) => ({ say })), { say: `Most bets: ${top[0].say.split(' (')[0].toLowerCase()}. Fewest: ${top[top.length - 1].say.split(' (')[0].toLowerCase()}. Now some hands on these boards.` }];
  }
  function chapterSteps(c) {
    const base = c.steps();
    if (!c.pick) return base;
    if (c.pick.pairs) return [...base, ...pickPairs(c), { done: 1, say: '' }];   // side-by-side pairs: no recap, the pair is the lesson
    const hands = c.pick.fl ? pickFlop(c) : pickHands(c), recap = hands.splice(Math.max(0, hands.length - 3));
    return [...base, ...hands, { say: 'Recap time. Three more, no hints.', recap: 1 }, ...recap.map(x => Object.assign(x, { say: 'Recap: ' + x.say })), { done: 1, say: '' }];
  }
  // stepping stones (user 12-17): each tab is one path; the next unfinished chapter is the stone in focus (1 Juice to start),
  // finished ones replay free, the rest wait. Developer mode / Pro: every stone open.
  function drawAcademy() {
    const p = prog(), all = unlocked(), tab = drawAcademy.tab || 0; let num = 0, cur = -1;
    $('#acTabs').innerHTML = TABS.map(([k, t]) => `<button class="${k === tab ? 'on' : ''}" data-t="${k}">${t}</button>`).join('');
    $$('#acTabs button').forEach(b => b.onclick = () => { sfx('tap'); drawAcademy.tab = +b.dataset.t; drawAcademy(); hostFire('academy', ['lean', 'lookL', 'nod'][b.dataset.t % 3]); });
    const X = [0, 62, 0, -62];
    $('#acList').innerHTML = `<div class="acPath">${CHAPTERS.map((c, i) => {
      if ((c.tab || 0) !== tab) return '';
      const r = p[c.id], done = r != null, st = c.soon ? 'lock' : c.open || done ? 'done' : cur < 0 ? (cur = i, 'cur') : all ? 'open' : 'lock';
      const x = X[num % 4]; num++;
      return `<div class="acStep s-${st}" style="--x:${x}px"><button class="acCh${st === 'lock' ? ' lock' : ''}${done ? ' done' : ''}" data-i="${i}" data-s="${st}"><b>${c.open ? '📖' : num}</b><em>${c.name}</em></button>
        ${st === 'cur' ? `<div class="acCur"><small>${c.sub}</small><button class="pill hot" data-go="${i}">Start${isPro() ? '' : ' · 🧃 1'}</button></div>` : `<div class="acLab">${done && !c.open ? '★ ' + r + '%' : ''}</div>`}</div>`;
    }).join('')}</div>`;
    const run = (i, st) => {
      const c = CHAPTERS[i];
      if (st === 'lock') { sfx('nope'); buzz([20, 30, 20]); hostFire('academy', 'shake'); const b = $(`#acList .acCh[data-i="${i}"]`); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      if (c.open) { sfx('tap'); return c.open(); }
      if (st === 'cur') return spendJuice(() => startChapter(i));
      startChapter(i);
    };
    $$('#acList .acCh').forEach(b => b.onclick = () => run(+b.dataset.i, b.dataset.s));
    $$('#acList .acCur button').forEach(b => b.onclick = () => run(+b.dataset.go, 'cur'));
    const f = $('#acList .s-cur') || $$('#acList .acStep').pop();
    if (f) setTimeout(() => f.scrollIntoView({ block: 'center', behavior: drawAcademy.seen ? 'smooth' : 'auto' }), 30);
    drawAcademy.seen = 1;
  }
  // hosts of the list screens: the watermelon teacher on the Academy map, the pineapple in the Casino lobby.
  // Each waves when you come in and is paused while you are elsewhere; HOST[screen].r is the Rive instance once loaded
  const HOST = { academy: { cv: 'acRv', ab: 'F_Dealer' }, lobby: { cv: 'lbRv', ab: 'F_Theo' } };
  const hostFire = (k, t) => { const h = HOST[k]; if (h.r && h.r.play) fire(h.r, t); };
  setInterval(() => { for (const k in HOST) { const h = HOST[k], on = current === k; if (on === !!h.on) continue; h.on = on;
    const hi = r => setTimeout(() => current === k && fire(r, 'wave'), 300);
    if (on && !h.r && window.makeRive) { h.r = 1; makeRive($('#' + h.cv), h.ab, 'State Machine 1', true).then(r => { h.r = r; if (r) { stand(r); current === k ? hi(r) : r.pause(); } }); }
    else if (h.r && h.r.play) { if (on) { h.r.play(); fire(h.r, 'reset'); hi(h.r); } else h.r.pause(); } } }, 300);
  window.BC_HOST = (k, t) => hostFire(k, t);
  $('#gymTabs').addEventListener('click', () => hostFire('lobby', ['nod', 'sig', 'wink'][Date.now() % 3]));
  function openAcademy() { $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'academy')); current = 'academy'; loadData('academy').then(a => { addGen(a); drawAcademy(); setTimeout(loadAll, 800); }); }   // the list needs only academy.json; solver data follows in the background
  const TABS = [[0, 'Basics'], [7, 'Rules'], [6, 'Math'], [1, 'Advanced'], [2, 'Tourney'], [5, 'ICM'], [4, 'Postflop'], [3, 'Drills']];
  // generated chapters (tools/app/build_academy.py -> data/academy.json): steps are plain data, picks are declarative
  const addGen = list => { if (CHAPTERS.gen) return; CHAPTERS.gen = 1; list.forEach(c => { const st = c.steps; c.steps = () => st.map(x => Object.assign({}, x)); if (c.pick && c.pick.h) c.pick.h = new RegExp(c.pick.h); CHAPTERS.push(c); }); };
  const loadAll = () => Promise.all([loadData('cash'), loadData('tourney'), loadData('eq'), loadData('icm'), loadData('academy')]).then(([d, e, q, i, a]) => { spots = d; tspots = e; EQ = q; ispots = i; addGen(a); });
  const loadFlop = c => Promise.all([...new Set(((c.pick || {}).fl || []).map(x => x[0]))].map(k => loadData('flop/' + k).then(d => { FLD[k] = d; })));
  function startChapter(i) {
    sfx('tap'); CH = CHAPTERS[i]; score = [0, 0]; hostFire('academy', 'bow');
    loadAll().then(() => loadFlop(CH)).then(() => { STEPS = chapterSteps(CH); TS = 0; $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'tut')); current = 'tut'; paintTut(); });
  }
  function finishChapter() {
    const pct = score[1] ? Math.round(score[0] / score[1] * 100) : 100, p = prog(), firstTime = !p[CH.id];
    p[CH.id] = Math.max(p[CH.id] || 0, pct); store.set({ acad: p, tut: 1 });
    tutFire(pct >= 80 ? 'cheer' : pct >= 60 ? 'nod' : 'shrug', 200); confetti('#tut', pct >= 80 ? 22 : 0);
    sayTut(pct >= 80 ? `${pct}%. You are learning fast, kid.` : pct >= 60 ? `${pct}%. Not bad. Come back and beat it.` : `${pct}%. Read the cards again and retry.`);
    if (!REVEAL && Object.keys(p).length >= 8) {                       // the twist: the dealer was the old master all along
      REVEAL = true; store.set({ reveal: 1 });
      tutFire('wink', 1700);
      setTimeout(() => { sfx('good'); sayTut('Eight lessons. Time you knew. That chart I slid you, the first night? I wrote it, forty years ago.'); }, 1600);
    }
    $('#tutBody').innerHTML = `<div class="acDone"><b>${pct}%</b><span>${Math.round(score[0] * 10) / 10} / ${score[1]} correct</span></div>`;
    $('#tutNext').classList.remove('hidden'); $('#tutNext').textContent = CH.id === 'table' && firstTime ? "LET'S PLAY" : 'ACADEMY';
    $('#tutNext').onclick = () => { sfx('tap'); $('#tutNext').onclick = nextStep; CH.id === 'table' && firstTime ? go('lobby') : openAcademy(); };
    sfx(pct >= 60 ? 'good' : 'bad');
  }
  function nextStep() { sfx('tap'); if (TS + 1 < STEPS.length && !STEPS[TS + 1].done) { TS++; paintTut(); } else finishChapter(); }
  $('#tutNext').onclick = nextStep;
  $('#tutSkip').onclick = () => { CH && CH.id !== 'table' ? openAcademy() : endTut(); };
  $('#acBack').onclick = () => go('home');
  $('#acad').onclick = () => { sfx('tap'); openAcademy(); };
  // ---------- hooks ----------
  // Lessons button removed from Settings (Academy is on the street)

  // ---------- street places: The Bar, Range book ----------
  const KIND = { hand: 'Famous hand', tip: 'Pro tip', spot: 'Key spot' };
  // ---------- The Bar: every story is staged (replayed hands and dialogue) ----------
  // stage = canvas 390x560 over the Rive room N_Bar (wall, shelves, neon, bartender, counter, felt table); fallback draws the room itself.
  // old 390x380: back wall, shelves, neon, bartender, a small felt table in front; regulars sit on DOM Rive canvases at the counter
  const BS = { cv: null, mode: 'idle', ps: [], board: [], pot: 0, bub: [], tl: [], tlN: 0, say: null, glow: 0, dim: 0, timers: [] };
  const bsLater = (ms, fn) => BS.timers.push(setTimeout(fn, ms));
  const bsClear = () => { BS.timers.forEach(clearTimeout); BS.timers = []; };
  const fmtC = n => { if (n == null) return 'deep'; if (BS.unit === 'bb') return (Math.round(n * 10) / 10) + 'bb'; const v = n >= 1e6 ? (n / 1e6).toFixed(n % 1e6 ? 2 : 0).replace(/\.?0+$/, '') + 'M' : n >= 1e3 ? (n / 1e3).toFixed(n % 1e3 ? 1 : 0).replace(/\.0$/, '') + 'k' : '' + (Math.round(n * 100) / 100); return (BS.unit === '$' ? '$' : '') + v; };
  const SUITS = { s: '♠', h: '♥', d: '♦', c: '♣' };
  function pcard(x, y, c, up, s = 1) {                                  // a playing card on the stage
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
    poly([[-13, -18], [13, -18], [13, 18], [-13, 18]], up ? PAPER : '#C8322A', 2);
    if (up && c) { const red = /[hd]/.test(c[1]); label((c[0] === 'T' ? '10' : c[0]), 0, -1, 17, red ? '#D3122F' : INK, 'Space Grotesk'); label(SUITS[c[1]] || '', 0, 14, 14, red ? '#D3122F' : INK, 'Space Grotesk'); }
    else line([[-8, -12], [8, 12]], 1.5, '#FFB3A6');
    ctx.restore();
  }
  function bubble(x, y, txt, o = {}) {                                   // speech bubble pointing down at (x, y)
    ctx.font = `700 ${o.size || 14}px 'Space Grotesk',sans-serif`;
    const words = txt.split(' '), lines = [], maxW = o.w || 200; let cur = '';
    words.forEach(w => { if (ctx.measureText(cur + ' ' + w).width > maxW && cur) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; });
    lines.push(cur);
    let left = o.t0 != null ? Math.floor((T - o.t0) * 38) : 1e9;                  // typewriter: ~38 chars/s, layout fixed by the full text
    const shown = lines.map(l => { const v = l.slice(0, Math.max(0, left)); left -= l.length + 1; return v; });
    const lh = (o.size || 14) + 4, bw = Math.min(maxW, Math.max(...lines.map(l => ctx.measureText(l).width))) + 20, bh = lines.length * lh + 12;
    const bx = Math.max(6, Math.min(W - bw - 6, x - bw / 2)), by = o.up ? y + 10 : y - bh - 10;
    if (o.up) poly([[bx, by], [Math.max(bx + 10, x - 6), by], [x, y], [Math.min(bx + bw - 10, x + 8), by], [bx + bw, by], [bx + bw, by + bh], [bx, by + bh]], o.fill || PAPER, 2.5);   // box below, tail up
    else poly([[bx, by], [bx + bw, by], [bx + bw, by + bh], [Math.min(bx + bw - 10, x + 8), by + bh], [x, y], [Math.max(bx + 10, x - 6), by + bh], [bx, by + bh]], o.fill || PAPER, 2.5);
    ctx.fillStyle = o.col || INK; ctx.textAlign = 'left'; shown.forEach((l, i) => ctx.fillText(l, bx + 10, by + 6 + lh * (i + 1) - 5));
  }
  // fruit pictures for the players in a Bar story: each fruit is drawn once by Rive on a hidden canvas, kept as a still image, then the Rive copy is freed
  const SPR = {};
  function sprite(n) {
    if (n in SPR) return SPR[n]; SPR[n] = null;
    const c = document.createElement('canvas'); c.style.cssText = 'position:fixed;left:0;top:0;width:160px;height:160px;opacity:0;pointer-events:none;z-index:-1'; document.body.appendChild(c);
    makeRive(c, n, 'State Machine 1', true).then(r => { if (!r) return c.remove(); stand(r);
      setTimeout(() => { const o = document.createElement('canvas'); o.width = c.width; o.height = c.height; o.getContext('2d').drawImage(c, 0, 0); SPR[n] = o; r.cleanup(); c.remove(); }, 500); });
    return null;
  }
  function seatFruit(x, y, s, nm, o = {}) {                                   // a player in a story: a fruit, with the name tag below
    const im = o.fruit && sprite(o.fruit), d = s * 1.5; if (im) ctx.drawImage(im, x - d / 2, y + s * .55 - d + 4, d, d);
    if (nm) { const L = [].concat(nm), ty = y + s * .55; ctx.font = "800 14px 'Space Grotesk',sans-serif"; const w = Math.min(o.tw || 104, Math.max(...L.map(t => ctx.measureText(t).width)) + 12), h = 4 + L.length * 16;
      poly([[x - w / 2, ty], [x + w / 2, ty], [x + w / 2, ty + h], [x - w / 2, ty + h]], GOLD, 2); ctx.fillStyle = INK; ctx.textAlign = 'center';
      const fs = o.tw && o.tw < 104 ? 12 : 14; L.forEach((t, i) => { ctx.font = i ? `700 ${fs - 1}px 'Space Grotesk',sans-serif` : `800 ${fs}px 'Space Grotesk',sans-serif`; let u = t; while (ctx.measureText(u).width > w - 8 && u.length > 3) u = u.slice(0, -2) + '…'; ctx.fillText(u, x, ty + 15 + i * 16); }); }
  }
  function drawBar() {
    if (BS.rv) ctx.clearRect(0, 0, W, 560); else {
    ctx.fillStyle = '#3B2418'; ctx.fillRect(0, 0, W, 560);
    for (let i = 0; i < 7; i++) line([[0, 30 + i * 36], [W, 30 + i * 36]], 1.5, '#2C1A10');
    for (let r = 0; r < 1; r++) { line([[18, 62 + r * 56], [372, 62 + r * 56]], 4, '#7A4A2A');
      for (let i = 0; i < 11; i++) { const bx = 28 + i * 32, col = ['#4E8F5A', '#B9533A', '#E8C25A', '#7CB9D6', '#8A5A9C'][(i + r * 2) % 5]; poly([[bx, 60 + r * 56], [bx + 14, 60 + r * 56], [bx + 14, 38 + r * 56], [bx + 10, 30 + r * 56], [bx + 4, 30 + r * 56], [bx, 38 + r * 56]], col, 1.5); } }
    ctx.save(); ctx.shadowColor = '#7CF0FF'; ctx.shadowBlur = 12 + Math.sin(T * 4) * 4; label('THE BAR', 195, 102, 30, '#BFF6FF', 'Space Grotesk'); ctx.restore();
    poly([[0, 200], [W, 200], [W, 222], [0, 222]], '#7A4A2A', 3);                 // counter top
    ctx.fillStyle = '#5E3820'; ctx.fillRect(0, 222, W, 338);
    ctx.beginPath(); ctx.ellipse(195, 442, 180, 92, 0, 0, 7); ctx.fillStyle = '#2E7D4F'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke(); }
    line([[355, 120], [355, 127]], 2.5, '#7A4A2A'); poly([[341, 136], [369, 136], [364, 132], [346, 132]], '#2E2A40', 2); poly([[348, 132], [362, 132], [359, 124], [351, 124]], '#2E2A40', 2);   // an old hat on a hook
    // the story table
    const dim = BS.dim; if (dim) { ctx.fillStyle = `rgba(0,0,0,${dim * .45})`; ctx.fillRect(0, 0, W, 560); }
    if (BS.mode === 'table') {
      BS.board.forEach((c, i) => pcard(123 + i * 36, 492, c, true, 0.95));
      if (BS.pot) { label('Pot ' + fmtC(BS.pot), 195, 534, 18, GOLD, 'Space Grotesk'); }
      BS.ps.forEach(p => {
        if (p.out) ctx.globalAlpha = 0.45;
        seatFruit(p.x, p.y, 60, [[p.seat, p.name].filter(Boolean).join(' '), fmtC(p.stack)], { fruit: p.fruit, tw: BS.ps.length > 3 ? 88 : 104 });   // 4 seats are 94px apart: tags stay apart
        (p.cards || [null, null]).forEach((c, i) => pcard(p.x - 14 + i * 28, p.y + 86, c, p.show && c, 0.8));
        if (p.bet) { const bx = p.x + (p.x < 195 ? 6 : -6), by = p.y + 108; circ(bx, by, 7, RED, 2); poly([[bx - 24, by + 9], [bx + 24, by + 9], [bx + 24, by + 25], [bx - 24, by + 25]], INK, 0); label(fmtC(p.bet), bx, by + 22, 15, GOLD, 'Space Grotesk'); }
        ctx.globalAlpha = 1;
      });
      if (BS.note) label(BS.note, 195, 552, 14, '#BFE3C9', 'Space Grotesk');
    }
    BS.bub.forEach(b => bubble(b.x, b.y, b.txt, b));
    if (BS.say) bubble(BS.say.x, BS.say.y, BS.say.txt, BS.say.sm ? { w: 340, size: 18, up: 1, t0: BS.say.t0 } : { w: 230, size: 14, t0: BS.say.t0 });
  }
  function startStage() {
    const cv = $('#barCv'); if (!cv) return; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = 560 * dpr;
    const c = cv.getContext('2d'); BS.cv = cv;
    const loop = now => { if (current !== 'place' || !document.body.contains(cv)) { if (BS.cv === cv) bsClear(); return; } ctx = c; T = now / 1000; boil(); c.setTransform(dpr, 0, 0, dpr, 0, 0); drawBar(); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }
  // ---- a replayed hand. replay = {stakes, players:[{name,seat,stack,cards}], streets:[{street,board,actions:[{p,a,amt,pot?}]}], ask, result}
  // the whole hand is simulated first into frames, so it can be rewatched and stepped back and forth
  function replayFrames(R) {                                                // v3 scene data: posts + actions carry to/add/stack/pot
    BS.unit = R.unit || '';
    const acts = [].concat(...(R.streets || []).map(st => st.actions || []));
    const busy = R.players.filter(p => p.pos !== '—' && p.name !== 'Dead money').filter(p => p.cards || (R.posts || []).some(q => q.p === p.name && q.kind !== 'ante') || acts.some(a => a.p === p.name && a.a !== 'fold' && a.a !== 'uncalled_returned') || (R.ask && R.ask.p === p.name));
    const P = (busy.length ? busy : R.players).slice(0, 4), n = P.length;
    const pos = n === 1 ? [[195, 336]] : n === 2 ? [[92, 346], [298, 346]] : n === 3 ? [[70, 352], [195, 334], [320, 352]] : [[52, 356], [148, 336], [242, 336], [338, 356]];
    const FR = ['Theo', 'Mika', 'Dex', 'Rosa', 'Jun']; let fk = 0;   // each player is a fruit; the one you play (the question's player) is the peach
    const ps = P.map((p, i) => ({ name: p.name === p.pos ? '' : p.name.split(' ').slice(-1)[0], full: p.name, seat: p.pos || '', stack: p.stack, cards: p.cards, x: pos[i][0], y: pos[i][1], bet: 0, lean: 0, out: false, fruit: R.ask && R.ask.p === p.name ? 'F_Hero' : FR[fk++ % 5] }));
    const byName = nm => ps.find(p => p.full === nm) || null;
    const asker = R.ask && byName(R.ask.p);
    const bl = R.blinds || [], fmt = fmtC;
    let board = [], pot = 0;
    const frames = [], snap = o => frames.push(Object.assign({ ps: ps.map(p => Object.assign({}, p)), board: board.slice(), pot, bub: [] }, o));
    const head = (bl.length ? 'Blinds ' + bl.map(fmt).join('/') : '') + (R.ante ? ' · ante ' + fmt(R.ante) : '') + ((R.straddles || []).length ? ' · straddle' : '');
    snap({ note: head });
    (R.posts || []).forEach(q => { const p = byName(q.p); if (p) { p.stack = q.stack; if (q.kind !== 'ante') p.bet = (p.bet || 0) + q.amt; } pot = q.pot; });
    if ((R.posts || []).length) snap({ note: 'Blinds in · ' + head, sfx: 'call' });
    (R.streets || []).forEach(st => {
      if (st.street !== 'preflop') ps.forEach(p => { p.bet = 0; });
      if (st.board && st.board.length) { board = board.concat(st.board); snap({ note: st.street[0].toUpperCase() + st.street.slice(1) + ' · ' + head, sfx: 'deal' }); }
      (st.actions || []).forEach((a, i) => {
        if (R.ask && st.street === R.ask.street && i === R.ask.before_action_index) snap({ ask: 1, note: 'Pot ' + fmt(R.ask.pot) + ' · to call ' + fmt(R.ask.to_call) + ' · stack ' + fmt(R.ask.stack) });
        const p = byName(a.p);
        if (p) {
          if (a.stack != null) p.stack = a.stack;
          if (a.a === 'uncalled_returned') p.bet = Math.max(0, (p.bet || 0) + a.add); else if (a.to != null) p.bet = a.to;
          p.lean = a.a === 'fold' ? -6 : a.a === 'allin' ? 6 : 0; if (a.a === 'fold') p.out = true;
        }
        pot = a.pot;
        const word = { raise: 'Raise to ', bet: 'Bet ', call: 'Call ', check: 'Check', allin: 'All-in ', fold: 'Fold', uncalled_returned: 'Back ' }[a.a] || a.a + ' ';
        const amt = a.a === 'raise' || a.a === 'bet' ? a.to : a.a === 'call' || a.a === 'allin' ? a.add : a.a === 'uncalled_returned' ? -a.add : null;
        const txt = (p ? '' : a.pos + ' ') + word + (amt ? fmt(amt) : '');
        snap({ note: head, bub: [{ x: p ? p.x : 195, y: p ? p.y - 22 : 262,   // players not on stage talk from the back of the room, clear of the name tags
           txt: txt.trim(), size: 15, w: 160, fill: a.a === 'allin' ? '#FF9B9B' : a.a === 'fold' ? '#E6E1D6' : PAPER }],
          sfx: a.a === 'fold' ? 'fold' : a.a === 'allin' ? 'allin' : a.a === 'call' ? 'call' : a.a === 'check' ? 'check' : a.a === 'uncalled_returned' ? 'call' : 'raise' });
      });
      if (R.ask && st.street === R.ask.street && R.ask.before_action_index >= (st.actions || []).length) snap({ ask: 1, note: 'Pot ' + fmt(R.ask.pot) + ' · to call ' + fmt(R.ask.to_call) + ' · stack ' + fmt(R.ask.stack) });
    });
    snap({ reveal: 1, say: R.result || '', note: head });
    return { frames, asker };
  }
  function playReplay(c, panel, done) {
    const R = c.replay, { frames, asker } = replayFrames(R), sents = sentences(c.text);
    let k = 0, playing = true, quizzed = false, timer = 0, bar = null;   // bar = this story's control bar: timers of an older story stop once it is gone
    BS.mode = 'table';
    const show = i => {                                                     // draw frame i
      if (bar && !bar.isConnected) return stop();
      const f = frames[i], end = i === frames.length - 1;
      BS.ps = f.ps.map(p => Object.assign(p, { show: !!p.cards && (end || p.full === (asker && asker.full) || !asker) }));
      BS.board = f.board; BS.pot = f.pot; BS.bub = f.bub || []; BS.say = null;
      BS.note = f.note || ''; BS.dim = f.ask && !quizzed ? 0.4 : 0;
      $$('#rpBar .dot').forEach((d, j) => d.classList.toggle('on', j <= i));
      const cap = $('#rpCap'); if (cap && !(f.ask && !quizzed)) { cap.className = 'bAsk sm'; cap.textContent = end && R.result ? R.result : sents[Math.min(sents.length - 1, Math.floor(i * sents.length / frames.length))]; }   // one line at a time (user 12-21: too much text)
    };
    const ctrl = () => `<div id="rpBar"><button id="rpBack" aria-label="Back">◀</button><button id="rpPlay">${playing ? '❚❚' : '▶'}</button><button id="rpFwd" aria-label="Next">▶</button><button id="rpAgain">↺</button><span>${frames.map(() => '<i class="dot"></i>').join('')}</span></div>`;
    const bindCtrl = () => {
      $('#rpBack').onclick = () => { sfx('tap'); stop(); k = Math.max(0, k - 1); show(k); };
      $('#rpFwd').onclick = () => {                                       // tap = next frame; auto-play keeps going; a question frame always shows its question
        sfx('tap'); clearTimeout(timer); if (frames[k].ask && !quizzed) return ask();
        k = Math.min(frames.length - 1, k + 1); show(k); if (frames[k].sfx) sfx(frames[k].sfx);
        if (k === frames.length - 1) { stop(); return finish(); }
        if (frames[k].ask && !quizzed) return ask();
        playing = true; $('#rpPlay').textContent = '❚❚'; timer = setTimeout(tick, 1700);
      };
      $('#rpPlay').onclick = () => { sfx('tap'); if (playing) stop(); else { playing = true; $('#rpPlay').textContent = '❚❚'; tick(); } };
      $('#rpAgain').onclick = () => { sfx('tap'); stop(); k = 0; finished = false; show(0); playing = true; $('#rpPlay').textContent = '❚❚'; timer = setTimeout(tick, 900); };
    };
    const stop = () => { playing = false; clearTimeout(timer); const b = bar && bar.isConnected && $('#rpPlay'); if (b) b.textContent = '▶'; };
    const tick = () => {
      if (!playing || !bar || !bar.isConnected) return;
      const f = frames[k];
      if (f.ask && !quizzed) return ask();
      if (k >= frames.length - 1) { stop(); return finish(); }
      k++; show(k); if (frames[k].sfx) sfx(frames[k].sfx);
      timer = setTimeout(tick, frames[k].ask ? 300 : 1700);
    };
    const ask = () => {
      sfx('turn'); stop();                                                  // the question takes the caption's place and its buttons take the ◀ ▶ row: nothing grows below
      const box = $('#barCard'), cap = $('#rpCap'); box.classList.add('asking'); cap.className = 'bAsk'; cap.textContent = R.ask.q;
      $('#rpQ').innerHTML = `<div class="tActs ch">${R.ask.opts.map((o, i) => `<button class="act" data-k="${i}">${o}</button>`).join('')}</div>`;
      $$('#rpQ .act').forEach(b => b.onclick = () => {
        const i = +b.dataset.k, ok = i === R.ask.ans; quizzed = true; BS.dim = 0;
        $$('#rpQ .act').forEach(x => { x.disabled = true; if (+x.dataset.k === R.ask.ans) x.classList.add('ans'); else if (x === b) x.classList.add('miss'); });
        sfx(ok ? 'good' : 'bad'); cap.className = 'bAsk verdict ' + (ok ? 'ok' : 'no'); cap.textContent = (ok ? '✓ Right: ' : '✗ They played: ') + R.ask.opts[R.ask.ans];
        setTimeout(() => { if (!bar.isConnected) return; box.classList.remove('asking'); $('#rpQ').innerHTML = ''; playing = true; $('#rpPlay').textContent = '❚❚'; tick(); }, 1300);
      });
    };
    let finished = false;
    const finish = () => { if (finished) return; finished = true; sfx('flip'); done(); };
    panel(`<div class="bAsk sm" id="rpCap"></div><div id="rpQ"></div>${ctrl()}`, bindCtrl);
    bar = $('#rpBar'); show(0); timer = setTimeout(tick, 1500);
    BS.timers.push(timer);
  }
  const sentences = t => t.split(/(?<=[.!?]['"”’)]?)\s+(?=[A-Z0-9"“‘'(])/).map(x => x.trim()).filter(Boolean);   // "56.6%" or "No. 1" stay in one sentence
  const beat = txt => 1400 + txt.length * 55;                                    // reading time: typing (~26ms/char) + ~44ms/char to read
  const talkBar = n => `<div id="rpBar"><button id="rpBack" aria-label="Back">◀</button><button id="rpPlay">❚❚</button><button id="rpFwd" aria-label="Next">▶</button><button id="rpAgain">↺</button><span>${'<i class="dot"></i>'.repeat(n)}</span></div>`;
  function talk(n, show, dur, done) {                                            // step through n beats: auto-advance, ◀ ▶▶ ↺, pause
    let k = 0, playing = true, timer = 0, ended = false;
    const bar = $('#rpBar');                                                     // timers of an older story stop once its bar is gone
    const paint = () => { if (!bar.isConnected) return stop(); show(k); $$('#rpBar .dot').forEach((d, j) => d.classList.toggle('on', j <= k)); };
    const end = () => { if (!ended) { ended = true; done(); } };
    const stop = () => { playing = false; clearTimeout(timer); const b = bar && bar.isConnected && $('#rpPlay'); if (b) b.textContent = '▶'; };
    const tick = () => { if (!playing || !bar.isConnected) return; if (k >= n - 1) { stop(); return end(); } k++; paint(); timer = setTimeout(tick, dur(k)); BS.timers.push(timer); };
    const go2 = i => { stop(); k = Math.max(0, Math.min(n - 1, i)); paint(); if (k === n - 1) end(); };
    $('#rpBack').onclick = () => { sfx('tap'); go2(k - 1); };
    $('#rpFwd').onclick = () => { sfx('tap'); const was = playing; go2(k + 1); if (was && k < n - 1) { playing = true; $('#rpPlay').textContent = '❚❚'; timer = setTimeout(tick, dur(k)); BS.timers.push(timer); } };   // skipping ahead keeps auto-play going
    $('#rpAgain').onclick = () => { sfx('tap'); ended = false; go2(0); playing = true; $('#rpPlay').textContent = '❚❚'; timer = setTimeout(tick, dur(0)); };
    $('#rpPlay').onclick = () => { sfx('tap'); if (playing) stop(); else { playing = true; $('#rpPlay').textContent = '❚❚'; tick(); } };
    paint(); timer = setTimeout(tick, dur(0)); BS.timers.push(timer);
  }
  // one story per Juice, unseen first
  const BAR_KF = { review: x => !!x.replay, hand: x => x.kind === 'hand' && !x.replay, spot: x => x.kind === 'spot' && !x.replay, tip: x => x.kind === 'tip' };
  function nextBarCard(B, names) {
    bsClear(); BS.mode = 'idle'; BS.bub = []; BS.say = null; BS.dim = 0; BS.note = ''; BS.unit = '';
    const sv = store.get(), box = $('#barCard'); if (!box) return;
    // no kind menu (user 12-16): one shelf after another, hand replays first, then famous hands, spots, tips
    const seen = sv.barSeen || [], tiers = Object.values(BAR_KF).map(f => B.cards.filter(f)), HR = tiers.find(t => t.some(c => !seen.includes(c.id))) || tiers[0];
    const pool = HR.filter(c => !seen.includes(c.id)), all = pool.length ? pool : HR;
    let c;
    { const w = all.map(() => 1), tot = w.reduce((p, q) => p + q, 0); let r = Math.random() * tot, i = 0; while ((r -= w[i]) > 0) i++; c = all[Math.min(i, all.length - 1)]; }
    const who = names[Math.floor(Math.random() * names.length)], seat = $(`.plBar div[data-n="${who}"]`);
    const nod = n => { const d = $(`.plBar div[data-n="${n}"]`); if (d && d.rv) { fire(d.rv, 'raise'); setTimeout(() => fire(d.rv, 'reset'), 1200); } };
    const head = `<div class="bHead k-${c.kind}"><small>${KIND[c.kind] || c.kind}</small><b>${c.title}${c.year ? ` <em>${c.year}</em>` : ''}</b></div>`;
    const panel = (html, bind) => { box.innerHTML = head + html; bind && bind(box); };
    const close = () => {
      store.set({ barSeen: seen.includes(c.id) ? seen : seen.concat(c.id) });
      // end: the take under the last line, and the ◀ ▶ row turns into ↺ + Another story (no full text dump, nothing new below)
      if (c.take) $('#rpCap').insertAdjacentHTML('afterend', `<p class="take">${c.take}</p>`);
      box.classList.add('done');
      box.insertAdjacentHTML('beforeend', `<div id="rpEnd"><button class="pill ghost" id="barAgain" aria-label="Watch again">↺</button><button class="pill" id="barNext">Another story${isPro() ? '' : ' · 🧃 1'}</button></div>`);
      $('#barNext').onclick = () => spendJuice(() => nextBarCard(B, names));   // each story costs 1 Juice (user 12-17)
      $('#barAgain').onclick = () => { sfx('tap'); box.classList.remove('done'); $$('#barCard .take,#rpEnd').forEach(x => x.remove()); $('#rpAgain').click(); };
    };
    const bx = seat ? (seat.offsetLeft + seat.offsetWidth / 2) * W / $('#barStage').clientWidth : 195;
    const hy = 262;                                                        // counter edge under the regulars: bubbles hang below it, tail up
    if (c.replay && c.replay.players && c.replay.streets) {
      voice(who, 'hmm'); nod(who); BS.say = { x: bx, y: hy, txt: `${nick(who)}: "Let me show you one."`, sm: 1 }; bsLater(1600, () => (BS.say = null));
      playReplay(c, panel, close);
    } else {                                                                     // tips and hands without replay data: a regular tells it, line by line
      const lines = c.dialog && c.dialog.length ? c.dialog : sentences(c.text);
      const txtOf = L => nick(typeof L === 'string' ? L : L.line || L.text);
      panel(`<div class="bAsk sm" id="rpCap"></div>${talkBar(lines.length)}`);   // the lines are spoken on the stage; the slot only holds the take at the end
      talk(lines.length, i => {
        const L = lines[i], mine = typeof L === 'object' && /hero|you/i.test(L.who || '');
        BS.say = { x: mine ? 300 : bx, y: hy, txt: txtOf(L), sm: 1, t0: T };
        if (!mine) { voice(who, 'hmm'); nod(who); }
      }, i => beat(txtOf(lines[i])), close);
    }
  }
  function clearPlace() { (openPlace.rv || []).forEach(r => { try { r && r.cleanup(); } catch (e) {} }); openPlace.rv = []; $$('#place > .bgCv').forEach(c => c.remove()); }   // Rive rooms of the last place
  // the Rive rooms and characters of a place stop drawing while the place screen is hidden (they used to run on after you left)
  new MutationObserver(() => { const on = !$('#place').classList.contains('hidden'); (openPlace.rv || []).forEach(r => { try { r && (on ? r.play() : r.pause()); } catch (e) {} }); }).observe($('#place'), { attributes: true, attributeFilter: ['class'] });
  // a Rive room behind the place screen (cleared with the place)
  function placeBg(ab, layout, cls = '') {
    const cv = document.createElement('canvas'); cv.className = 'bgCv ' + cls; $('#place').prepend(cv);
    riveReady.then(() => { if (!window.rive || !document.body.contains(cv)) return; makeBg(cv, ab, layout || new rive.Layout({ fit: rive.Fit.Cover, alignment: rive.Alignment.TopCenter })).then(r => { if (!r) return; if (!document.body.contains(cv)) return r.cleanup(); openPlace.rv.push(r); }); });
    return cv;
  }
  function openPlace(kind, from = 'home') {
    $('#place .topbar .icon').dataset.go = from;   // ‹ goes back where you came from (Range book -> Academy)
    $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'place')); current = 'place';
    clearPlace();
    const body = $('#plBody'), title = $('#plTitle');
    if (kind === 'book') {
      title.textContent = 'Range book';
      loadAll().then(() => body.innerHTML = `<div class="tGrids wrap">${['UTG', 'HJ', 'CO', 'BTN', 'SB'].map(p => { const sp = findSpot(p, POS.slice(0, POS.indexOf(p)).map(x => x + ':Fold')); return sp ? gridHTML(sp, `${p} opens ${sp.tot[1]}%`) : ''; }).join('')}</div>`);
    } else if (kind === 'museum') {
      title.textContent = 'The Gallery';
      const mb = document.createElement('canvas'); mb.className = 'bgCv mBg'; $('#place').prepend(mb);   // dark gallery wall (Rive N_MuseumWall), spotlight + sign
      riveReady.then(() => { if (!window.rive || !document.body.contains(mb)) return; makeBg(mb, 'N_MuseumWall', new rive.Layout({ fit: rive.Fit.FitWidth, alignment: rive.Alignment.TopCenter })).then(r => { if (!r) return; if (!document.body.contains(mb)) return r.cleanup(); openPlace.rv.push(r); }); });
      // the curator: the strawberry stands by the sign, greets you and reacts to each piece you open
      const cu = document.createElement('canvas'); cu.className = 'bgCv plHost'; $('#place').prepend(cu); let cuR = null; body.onscroll = () => { if (document.body.contains(cu)) cu.style.transform = `translateY(${-body.scrollTop}px)`; };   // she scrolls away with the sign
      makeRive(cu, 'F_Rosa', 'State Machine 1', true).then(r => { if (!r) return; if (!document.body.contains(cu)) return r.cleanup(); cuR = r; stand(r); openPlace.rv.push(r); setTimeout(() => fire(r, 'wave'), 400); });
      const mc = c => c ? `<i class="mc${/[hd]/.test(c[1]) ? ' r' : ''}">${c[0].replace('T', '10')}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}</i>` : '';
      const hand = f => `<div class="mHand">${f.a.map(mc).join('')}${f.b.length ? '<em>vs</em>' + f.b.map(mc).join('') : ''}${f.board.length ? '<em>on</em>' + f.board.map(mc).join('') : ''}</div>`;
      loadData('museum').then(M => {
        let tab = 'All';
        const wall = () => {
          $('#mTabs').innerHTML = ['All', ...M.tabs].map(t => `<button class="${t === tab ? 'on' : ''}">${t}</button>`).join('');
          $$('#mTabs button').forEach((b, k) => b.onclick = () => { sfx('tap'); tab = b.textContent; wall(); fire(cuR, ['lean', 'lookL', 'tilt', 'nod'][k % 4]); });
          const fs = M.frames.filter(f => tab === 'All' || f.tab === tab);
          $('#mWall').innerHTML = fs.map((f, i) => `<div class="mFr" data-i="${M.frames.indexOf(f)}"><div class="mL"><b>${f.q}</b><div class="mHand">${f.a.map(mc).join('')}${f.b.length ? '<em>vs</em>' + f.b.map(mc).join('') : ''}</div>${f.board.length ? `<div class="mHand mBoard">${f.board.map(mc).join('')}</div>` : ''}</div><strong class="mQ">?</strong></div>`).join('');
          $$('#mWall .mFr').forEach(d => d.onclick = () => zoom(M.frames[+d.dataset.i]));
        };
        const zoom = f => {
          sfx('pop'); fire(cuR, f.big >= 70 ? 'wow' : f.big <= 35 ? 'nervous' : ['nod', 'smug', 'lookL'][f.q.length % 3]);
          $('#mZoom').innerHTML = `<div class="mStage"><canvas></canvas><div class="mBig"><b>${f.q}</b>${hand(f)}<strong>${f.big}%</strong>${f.rows.map(r => `<div class="mRow"><span>${r[0]}</span><i><u style="width:${Math.min(100, r[1])}%"></u></i><b>${r[1]}%</b></div>`).join('')}<p>${f.tip}</p></div></div>`;
          $('#mZoom').classList.remove('hidden');                       // gold frame (Rive N_Frame_L) drops in, swings and settles; the piece fades in on its mat
          let fr = null; makeRive($('#mZoom canvas'), 'N_Frame_L', 'State Machine 1', true).then(r => { if (r && $('#mZoom canvas')) { fr = r; $('#mZoom .mStage').classList.add('rv'); } else if (r) r.cleanup(); });
          $('#mZoom').onclick = () => { sfx('back'); fire(cuR, 'bow'); if (fr) fr.cleanup(); $('#mZoom').innerHTML = ''; $('#mZoom').classList.add('hidden'); };
        };
        body.innerHTML = '<div id="mTabs"></div><div id="mWall"></div><div id="mZoom" class="hidden"></div>';
        wall();
      });
    } else if (kind === 'bar') {
      title.textContent = 'The Bar';
      const names = Object.keys(LINES).sort(() => Math.random() - 0.5).slice(0, 2 + Math.floor(Math.random() * 2));   // who's in tonight
      title.textContent = '';
      body.innerHTML = `<div id="barStage"><canvas id="barRv"></canvas><canvas id="barCv"></canvas><div class="plBar">${names.map(n => `<div data-n="${n}"><canvas width="200" height="200"></canvas><b>${nick(n)}</b></div>`).join('')}</div></div><div id="barCard"></div>`;
      $$('#barStage .plBar div').forEach((d, i) => { d.style.left = [-2, 76, 17][i] + '%'; });
      BS.rv = null; startStage();
      makeRive($('#barRv'), 'N_Bar', 'State Machine 1', true).then(r => { if (r && document.body.contains($('#barRv'))) { BS.rv = r; openPlace.rv.push(r); } });
      const BT = ['An old man with a cane? Lots of those around here.', 'The Academy dealer? Quiet guy. Tips well.', 'Funny. The dealer and that old man... never in the same room.'];
      const HAT = 'That hat? A regular left it years ago. Says he will be back for it.';
      $('#barStage').onclick = e => {                                      // tap = next line; the bartender and the old hat answer back
        const r = e.currentTarget.getBoundingClientRect(), x = (e.clientX - r.left) * W / r.width, y = (e.clientY - r.top) * W / r.width;
        const t = x > 330 && y > 110 && y < 150 ? HAT : x > 160 && x < 232 && y > 120 && y < 235 ? (REVEAL ? 'So you know. Do not tell the regulars.' : BT[(BS.bt = ((BS.bt || 0) + 1) % BT.length)]) : null;
        if (!t) { const b = $('#rpFwd'); if (b) b.click(); return; }
        const prev = BS.say, mine = { x: 195, y: 262, txt: t, sm: 1, t0: T }; BS.say = mine; sfx('tap'); bsLater(3200, () => { if (BS.say === mine) BS.say = prev; });
      };
      $$('.plBar div').forEach(d => makeRive(d.querySelector('canvas'), d.dataset.n).then(r => { d.rv = r; openPlace.rv.push(r); }));
      loadData('bar').then(B => nextBarCard(B, names));
    }
  }

  // ---------- home: Fruit Flop street (portrait), swipe between the places ----------
  const SKY = { dawn: ['#F6B38E', '#FBE3C0'], day: ['#8CC8F0', '#DDF0FA'], dusk: ['#5B4A8B', '#F49C7A'], night: ['#141B33', '#2C2A4A'] };
  function mood() {                                                     // local time of day + a rainy day now and then (same all day)
    const d = new Date(), h = d.getHours(), t = h >= 5 && h < 8 ? 'dawn' : h >= 8 && h < 17 ? 'day' : h >= 17 && h < 20 ? 'dusk' : 'night';
    const k = d.getFullYear() * 400 + d.getMonth() * 31 + d.getDate();
    const rain = (k * 2654435761 % 1000) / 1000 < 0.25, m = d.getMonth();
    return { t, rain, snow: rain && (m === 11 || m < 2) };   // winter: it snows instead
  }
  const SV = { cam: W, vel: 0, drag: null, idx: 1, walk: null, M: mood() };
  // the night sky canvas: made the first time a clear night is drawn, removed when the mood or the setting changes
  function skyOn() {
    const want = SV.M.t === 'night' && !SV.M.rain && opt('bg2') && window.makeBg;
    if (!want) { if (SV.sky) { const k = SV.sky; SV.sky = null; if (k.r) k.r.cleanup(); k.cv.remove(); } return false; }
    if (!SV.sky) {
      const cv = document.createElement('canvas'); cv.id = 'streetSky'; $('#home').insertBefore(cv, $('#street')); SV.sky = { cv, r: null }; const k = SV.sky;
      riveReady.then(() => window.rive && makeBg(cv, 'SkyBG', new rive.Layout({ fit: rive.Fit.Cover, alignment: rive.Alignment.TopCenter }))).then(r => { if (!r) return; if (SV.sky !== k) return r.cleanup(); k.r = r; if (current !== 'home') r.pause(); });
    }
    return true;
  }
  function drawStreet() {
    const M = SV.M, dark = M.t === 'night' || M.t === 'dusk', [top, bot] = M.rain ? (dark ? ['#20263A', '#3A4258'] : M.snow ? ['#A9B6C4', '#E6EBF0'] : ['#7E8A96', '#B9C2CA']) : SKY[M.t];
    const sky = skyOn();   // clear night: the v2 Rive sky (V2_SkyBG, own canvas under this one) replaces the drawn sky, moon, clouds and skyline
    if (sky) ctx.clearRect(0, 0, W, H); else { const g = ctx.createLinearGradient(0, 0, 0, 640); g.addColorStop(0, top); g.addColorStop(1, bot); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    if (!sky) {
    if (M.t === 'night' && !M.rain) for (let i = 0; i < 40; i++) { ctx.fillStyle = `rgba(255,253,248,${0.4 + 0.4 * Math.sin(T * 2 + i)})`; ctx.fillRect((i * 97 - SV.cam * 0.05) % W + (i * 97 - SV.cam * 0.05 < 0 ? W : 0), (i * 53) % 260, 2, 2); }
    if (!M.rain) { const sx = M.t === 'day' ? 320 : M.t === 'dawn' ? 60 : 300; circ(sx, M.t === 'day' ? 90 : 160, 26, M.t === 'night' ? '#F2EBD3' : M.t === 'dusk' ? '#FF9B6B' : '#FFE08A', 0); }
    // clouds drift slowly behind the skyline (plain shapes, no ink line: background stays clean)
    ctx.fillStyle = M.rain ? (dark ? '#3D4560' : '#DCE2E7') : dark ? (M.t === 'dusk' ? '#FFC9A8' : '#3A4266') : '#FFFDF8'; ctx.globalAlpha = M.t === 'night' && !M.rain ? .5 : .85;
    for (let i = 0; i < (M.rain ? 5 : 3); i++) { const s = 1 + (i % 3) * .28, span = W + 220, x = (((i * 173 + T * (5 + i * 2.2) - SV.cam * 0.12) % span) + span) % span - 110, y = 168 + (i * 61) % 150;
      ctx.beginPath(); [[0, 0, 22], [24, -11, 27], [52, -2, 23], [26, 8, 25]].forEach(([dx, dy, r]) => { ctx.moveTo(x + dx * s + r * s, y + dy * s); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 7); }); ctx.fill(); }
    ctx.globalAlpha = 1;
    if (!M.rain && (M.t === 'day' || M.t === 'dawn')) { const p = (T % 26) / 9; if (p < 1) { ctx.strokeStyle = 'rgba(27,26,23,.55)'; ctx.lineWidth = 1.6; ctx.lineCap = 'round'; ctx.beginPath();   // three birds cross now and then
      for (let i = 0; i < 3; i++) { const x = -30 + p * (W + 80) - i * 17, y = 210 - p * 46 + (i % 2) * 11 + Math.sin(T * 2 + i) * 3, f = Math.sin(T * 9 + i * 1.7) * 3.2; ctx.moveTo(x - 6, y - f); ctx.quadraticCurveTo(x - 2, y - 2, x, y + 1); ctx.quadraticCurveTo(x + 2, y - 2, x + 6, y - f); } ctx.stroke(); } }
    if (!M.rain && M.t === 'night') { const p = (T % 19) / .9; if (p < 1) { const x = 300 - p * 190 + ((T / 19 | 0) % 3) * 30, y = 50 + p * 95; const g2 = ctx.createLinearGradient(x, y, x + 44, y - 22); g2.addColorStop(0, `rgba(255,253,248,${.9 * (1 - p)})`); g2.addColorStop(1, 'rgba(255,253,248,0)');   // a shooting star
      ctx.strokeStyle = g2; ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 44, y - 22); ctx.stroke(); } }
    ctx.save(); ctx.translate(-SV.cam * 0.3 % 420, 0); ctx.globalAlpha = .55; for (let r = 0; r < 2; r++) { ctx.translate(r * 420, 0); skyline(600, dark ? '#1E2240' : '#8FA3B8'); } ctx.restore();
    }
    ctx.fillStyle = '#C9C2B4'; ctx.fillRect(0, 640, W, 60); line([[0, 640], [W, 640]], 3); if (M.snow) { ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 642, W, 5); ctx.fillRect(0, 694, W, 6); } /* snow settles along the pavement */ ctx.fillStyle = dark ? '#2A2A33' : '#55565E'; ctx.fillRect(0, 700, W, H - 700);
    for (let i = -1; i < 9; i++) { const x = i * 80 - SV.cam % 80; ctx.fillStyle = '#E6E1D6'; ctx.fillRect(x, 770, 44, 6); }
    const vil = SV.fg && window.BC_VILLAGE;                              // fruit village (village.js): buildings are DOM, text and rain go on the layer above
    if (vil) { vil.tick(SV.cam, dark); ctx = SV.fg; ctx.setTransform(SV.dpr, 0, 0, SV.dpr, 0, 0); ctx.clearRect(0, 0, W, H); }
    label('Fruit Flop', 195, 120, 40, dark ? '#FFE08A' : INK);
    // hero: stands mid-sidewalk, walks while the street scrolls or toward a door
    const moving = Math.abs(SV.vel) > 0.5 || SV.drag, w = SV.walk;
    // the fruit hero (Rive F_Hero) is its own canvas under the text layer
    const fruit = (t, walk, w) => { walk = !!walk; if (walk !== SV.heroWalk && SV.heroR) { SV.heroWalk = walk; fire(SV.heroR, walk ? 'walk' : 'reset'); }   // the step cycle is in the Rive file (Walk)
      if (w && w.dx) { const a = Math.min(1, t / .62), e = a * a * (3 - 2 * a), b = Math.max(0, (t - .62) / .38);   // to a casino door: across the carpet to it, then in through it (smaller, fading into the light)
        SV.hero.style.transform = `translate(${(w.dx * e).toFixed(1)}px,${(-22 * e - 8 * b).toFixed(1)}px) scale(${(lerp(1, .74, e) * lerp(1, .8, b)).toFixed(3)})`; SV.hero.style.opacity = 1 - Math.max(0, (b - .35) / .5); return; }
      SV.hero.style.transform = `translateY(${lerp(560, 520, t) - 560}px) scale(${lerp(1, 78 / 110, t)})`;
      SV.hero.style.opacity = vil ? 1 : 1 - t; };
    if (w) { const t = Math.min(1, (T - w.t0) / (w.dur || 0.7)); if (w.dx && SV.hero) { fruit(t, 1, w); if (t > .82) { ctx.fillStyle = `rgba(0,0,0,${((t - .82) / .18 * .85).toFixed(2)})`; ctx.fillRect(0, 0, W, H); } if (t >= 1 && !w.done) { w.done = 1; w.cb(); } } else { if (SV.hero) fruit(t, 1); ctx.fillStyle = `rgba(0,0,0,${t * 0.8})`; if (t > .6) ctx.fillRect(0, 0, W, H); if (t >= 1 && !w.done) { w.done = 1; w.cb(); } } }
    else if (SV.hero) fruit(0, moving);
    if (M.snow) { ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath();   // flakes drift down
      for (let i = 0; i < 64; i++) { const r = 1.4 + (i % 4) * .55, y = (i * 137 + T * (34 + (i % 5) * 9)) % H, x = (((i * 71 + Math.sin(T * .9 + i) * 14 - SV.cam * .2) % W) + W) % W; ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.fill(); }
    else if (M.rain) { ctx.strokeStyle = 'rgba(200,220,255,.55)'; ctx.lineWidth = 1.5; ctx.beginPath(); for (let i = 0; i < 70; i++) { const x = (i * 71 + T * 60) % W, y = (i * 137 + T * 700) % H; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 14); } ctx.stroke(); }
  }
  const PLACES = [
    { name: 'Academy', ri: 'academy', ic: '🎓', go: () => $('#acad').click() },
    { name: 'Casino', ri: 'casino', ic: '🎰', go: () => { window.LOBBY = store.get().gym || 'cash'; $('#play').click(); } },   // Cash + Tournament tables inside (user 12-17)
    { name: 'The Bar', ri: 'bar', ic: '🍺', go: () => spendJuice(() => openPlace('bar')) },
    { name: 'Gallery', ri: 'museum', ic: '🖼', go: () => openPlace('museum') },
    { name: 'Range Lab', short: 'Lab', ic: '🧪', go: () => window.BC_LAB && BC_LAB.open() }
  ];
  function enterPlace(i, door) {
    if (SV.walk) return; sfx('tap'); buzz(10);
    if (PLACES[i].ri === 'casino') { door = door || store.get().gym || 'cash'; store.set({ gym: door }); }   // the casino has two doors (Cash, Tourney): the peach walks to the one you tapped (or used last) and goes in
    SV.walk = { t0: T, dx: door && window.BC_VILLAGE && SV.hero ? (door === 'tourney' ? 90 : -90) : 0, dur: door ? 1.25 : 0, cb: () => { SV.walk = null; PLACES[i].go(); } };
    if (SV.walk.dx) { setTimeout(() => { BC_VILLAGE.gate(door); sfx('flip'); }, 380); }
    if (SV.heroR && !SV.hero) window.fire && fire(SV.heroR, 'correct');
  }
  function paintDots() { $$('#streetNav button').forEach((b, k) => { b.classList.toggle('on', k === SV.idx); if (b.sel) b.sel.value = k === SV.idx; }); }
  (function initStreet() {
    const cv = $('#street'), dpr = Math.min(2, devicePixelRatio || 1); cv.width = W * dpr; cv.height = H * dpr;
    const c = cv.getContext('2d'); let last = 0;
    const fc = $('#streetFg');                                        // text, the hero and rain go on this layer above the village
    if (fc && window.BC_VILLAGE) { fc.width = W * dpr; fc.height = H * dpr; SV.dpr = dpr; SV.fg = fc.getContext('2d'); fc.style.visibility = 'visible'; }
    const hc = $('#streetHero');
    if (hc && window.makeRive) makeRive(hc, 'F_Hero', 'State Machine 1', true).then(r => { if (!r) return; SV.hero = hc; SV.heroR = r; hc.style.visibility = 'visible'; 
      setInterval(() => { if (!SV.heroOff && !SV.walk && !SV.heroWalk && !document.hidden) fire(r, (SV.M.snow ? ['wow', 'lookL', 'cheer', 'lookR', 'tilt'] : SV.M.rain ? ['lookL', 'nervous', 'lookR', 'shrug', 'sus'] : SV.M.t === 'night' ? ['yawn', 'lookL', 'yawn', 'lookR', 'yawn'] : ['lookL', 'lookR', 'tap', 'sig', 'yawn'])[Math.random() * 5 | 0]); }, 5600); });   // standing in the street, the peach looks around
    $('#streetNav').innerHTML = PLACES.map((p, k) => `<button data-k="${k}" title="${p.name}" class="${p.ri ? '' : 'emo'}"><canvas></canvas>${p.ri ? '' : `<i>${p.ic}</i>`}<span>${p.short || p.name.replace(/^The /, '').split(' ')[0]}</span></button>`).join('');
    if (window.makeRive) $$('#streetNav button').forEach((b, k) => PLACES[k].ri && makeRive(b.querySelector('canvas'), 'N_Icon_' + PLACES[k].ri, 'State Machine 1', true).then(r => {
      const sel = r && r.viewModelInstance && r.viewModelInstance.boolean('selected'); if (sel) { b.sel = sel; b.classList.add('rv'); r.resizeDrawingSurfaceToCanvas(); sel.value = k === SV.idx; } }));
    $$('#streetNav button').forEach(b => b.onclick = () => { const k = +b.dataset.k; if (k === SV.idx) enterPlace(k); else { SV.idx = k; sfx('tap'); paintDots(); } });
    const sx = e => e.clientX * W / cv.getBoundingClientRect().width;
    cv.onpointerdown = e => { SV.drag = { x: sx(e), cam: SV.cam, moved: 0, t: performance.now() }; cv.setPointerCapture(e.pointerId); };
    cv.onpointermove = e => { const d = SV.drag; if (!d) return; const dx = sx(e) - d.x; d.moved = Math.max(d.moved, Math.abs(dx)); SV.cam = Math.max(-40, Math.min((PLACES.length - 1) * W + 40, d.cam - dx)); };
    cv.onpointerup = e => {
      const d = SV.drag; SV.drag = null; if (!d) return;
      const dx = sx(e) - d.x, y = e.clientY * H / cv.getBoundingClientRect().height;
      if (d.moved < 8) { if (y > 190 && y < 700) { const x = sx(e); enterPlace(SV.idx, PLACES[SV.idx].ri === 'casino' && y > 480 && (x < 165 || x > 225) ? (x < 165 ? 'cash' : 'tourney') : undefined); }   /* the casino has two doors: each opens its own list */ return; }
      const from = SV.idx; SV.idx = Math.max(0, Math.min(PLACES.length - 1, Math.abs(dx) > 40 ? from + (dx < 0 ? 1 : -1) : Math.round(SV.cam / W)));
      if (SV.idx !== from) sfx('flip'); paintDots();
    };
    paintDots();
    // a passer-by: one fruit at a time walks along the pavement behind the peach, stops to greet, walks on (each fruit's canvas is made once and kept paused)
    const PS = { next: 7, pool: {}, p: null, n: 0 }, HI = { Theo: ['sig', 'wave'], Jun: ['nod', 'wave'], Mika: ['bow', 'tilt'], Dex: ['jump', 'wave'], Rosa: ['sig', 'laugh'], Dealer: ['bow', 'bow'] },
      HEY = { Theo: ['Kid! Tables are hot!', 'Bring chips tonight!', 'Ha! There you are!'], Jun: ['Sup, dude.', 'Nice day to fold.', 'Going my way, man?'], Mika: ['Hm. You again.', 'Do not be late.', 'Good evening.'],
        Dex: ['Studied today?', 'Position matters!', 'I made a new chart.'], Rosa: ['Hello, dear!', 'Eat something, honey.', 'Look at you!'], Dealer: ['A seat is waiting.', 'Good luck tonight.', 'Cards at eight.'] },
      hey = (p, txt) => { let q = $('#passSay'); if (!q) { q = $('#streetPass').appendChild(document.createElement('div')); q.id = 'passSay'; } if (txt) { q.textContent = txt; q.style.left = (p.x + 52).toFixed(0) + 'px'; } q.classList.toggle('show', !!txt); };   // the passer-by says hello in a bubble
    const passTick = (dt, dCam) => {
      const box = $('#streetPass'); if (!box || !window.makeRive) return;
      let p = PS.p;
      if (!p) { if ((PS.next -= dt) > 0 || SV.walk) return;
        const who = Object.keys(HI)[(PS.n * 5 + (Math.random() * 2 | 0)) % 6], dir = PS.n++ % 2 ? -1 : 1, e = PS.pool[who] || (PS.pool[who] = { cv: box.appendChild(document.createElement('canvas')) });
        p = PS.p = { who, e, dir, x: dir > 0 ? -110 : W + 6, st: 0, t: 0, met: SV.M.rain && !SV.M.snow };   // in the rain nobody stops
        if (!e.q) e.q = makeRive(e.cv, who === 'Dealer' ? 'F_Dealer' : who, 'State Machine 1', true).then(r => { e.r = r; if (r) stand(r); return r; });
        e.q.then(r => { if (!r || PS.p !== p) return; r.play(); fire(r, 'reset'); setTimeout(() => PS.p === p && fire(r, 'walk'), 60); p.st = 1; e.cv.style.visibility = 'visible'; });
        return; }
      const r = p.e.r; if (!p.st) return;
      p.x -= dCam;
      if (p.st === 1) { p.x += p.dir * (SV.M.rain && !SV.M.snow ? 74 : 46) * dt;
        if (!p.met && Math.abs(p.x + 52 - (195 - p.dir * 92)) < 5 && !SV.walk && !SV.heroWalk && Math.abs(SV.vel) < .5) { p.met = 1; p.st = 2; p.t = 0; fire(r, 'reset'); const h = SV.M.t === 'night' ? ['yawn', 'yawn'] : HI[p.who];
          setTimeout(() => { if (PS.p !== p) return; fire(r, h[0]); hey(p, SV.M.t === 'night' ? 'So sleepy…' : HEY[p.who][PS.n % 3]); fire(r, 'talk'); }, 140); setTimeout(() => PS.p === p && SV.heroR && !SV.walk && !SV.heroWalk && fire(SV.heroR, h[1]), 620); }
        if (p.x < -130 || p.x > W + 30) { p.e.cv.style.visibility = 'hidden'; fire(r, 'reset'); r.pause(); PS.p = null; PS.next = 20 + Math.random() * 18; return; } }
      else if ((p.t += dt) > 2.1) { p.st = 1; hey(p); fire(r, 'reset'); setTimeout(() => PS.p === p && fire(r, 'walk'), 60); }
      p.e.cv.style.transform = `translateX(${p.x.toFixed(1)}px)`; if (p.st === 2 && dCam) { const q = $('#passSay'); if (q) q.style.left = (p.x + 52).toFixed(0) + 'px'; }
    };
    let camWas = SV.cam;
    const loop = now => {
      if (current === 'home' && !(window.BC_TITLE && BC_TITLE.on)) {   // nothing to draw under the title screen
        const dt = Math.min(0.05, (now - last) / 1000); last = now; T = now / 1000; ctx = c; boil();
        if (!SV.drag) { const tgt = SV.idx * W, v = (tgt - SV.cam) * Math.min(1, dt * 9); SV.vel = v; SV.cam += v; }
        if (now % 60000 < 20) SV.M = mood();
        c.setTransform(dpr, 0, 0, dpr, 0, 0); drawStreet(); passTick(dt, SV.cam - camWas); camWas = SV.cam;
        if (SV.sky && SV.sky.r && SV.sky.off) { SV.sky.off = 0; SV.sky.r.play(); }
        if (SV.heroR && SV.heroOff) { SV.heroOff = 0; SV.heroR.play(); if (PS.p && PS.p.e.r && PS.p.st) PS.p.e.r.play(); }
      } else { last = now; window.BC_VILLAGE && BC_VILLAGE.pause(); if (SV.sky && SV.sky.r && !SV.sky.off) { SV.sky.off = 1; SV.sky.r.pause(); } if (SV.heroR && !SV.heroOff) { SV.heroOff = 1; SV.heroR.pause(); if (PS.p && PS.p.e.r) PS.p.e.r.pause(); } }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  })();
  // review helper: the picked questions of every chapter that has them (tools/test/academy_picks.js prints them)
  const picks = async () => { await loadAll(); const out = []; for (const c of CHAPTERS.filter(x => x.pick)) { await loadFlop(c); out.push({ id: c.id, tab: c.tab || 0, name: c.name, qs: chapterSteps(c).filter(x => x.hand).map(x => ({ say: x.say, hand: x.hand, why: x.why, fl: x.fl })) }); } return out; };
  window.BC_STORY = { openPlace, clearPlace, placeBg, setMood: m => { SV.M = m; }, picks };
  const play = $('#play'), old = play.onclick;
  play.onclick = () => store.get().tut ? old() : startChapter(0);
})();
