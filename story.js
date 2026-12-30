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
    { say: 'One more thing: your stack. Chips divided by the big blind = how many bb you have.', depth: 0 },
    { say: 'Deep (40bb+): open, call, 3-bet, all of it. Small suited hands can win a big pot later.', depth: 1 },
    { say: 'Middle (20-25bb): fewer calls. A 3-bet often means all-in.', depth: 2 },
    { say: 'Short (under ~15bb): mostly All-in or Fold. The blinds and ante are a big part of your stack now.', depth: 3 },
    { grid: true, say: 'Red = raise. Early seat: tight. Button: wide. That is the secret. Now go earn it.' }
  ];
  let STEPS = BASICS, TS = 0, spots = null, tspots = null, ispots = null, CH = null, score = [0, 0];
  const FLD = {};                                                       // flop spot files used by the open chapter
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
  function paintTut() {
    const st = STEPS[TS], body = $('#tutBody');
    sayTut(st.say || st.q || st.choice || (st.rg ? `${st.label}. Red squares are the hands played, half-red ones sometimes.` : ''));
    if (TS) tutFire(st.q || st.choice ? (TS % 2 ? 'lean' : 'tilt') : /\?\s*$/.test(st.say || '') ? 'sus' : /!/.test(st.say || '') ? ['wow', 'raise', 'laugh'][TS % 3] : ['nod', 'lookR', 'smug', 'nod', 'lookL', 'wink'][TS % 6], 260);   // the teacher acts each line: leans in for a question, livens up on a '!'
    $('#tutDots').innerHTML = `<i style="width:${Math.round((TS + 1) / STEPS.length * 100)}%"></i>`;
    $('#tutNext').classList.toggle('hidden', !!(st.q || st.choice || st.kuhn)); $('#tutNext').textContent = 'NEXT';
    if (st.grid) {
      const u = findSpot('UTG', []), b = findSpot('BTN', PF);
      body.innerHTML = `<div class="tGrids">${gridHTML(u, 'UTG opens ' + u.tot[1] + '%')}${gridHTML(b, 'BTN opens ' + b.tot[1] + '%')}</div><div class="tLegend"><span>Pairs: diagonal</span><span>Suited: top-right</span><span>Offsuit: bottom-left</span></div>`; return;
    }
    if (st.moves) {
      body.innerHTML = `<div class="tMoves">${[['Fold', '#E6E1D6', 'Throw the cards away. Lose nothing more.'], ['Call', '#BFD7FF', 'Pay the same as the last bet.'], ['Raise', '#FFC9B8', 'Bet more. Others must pay more to stay.']].map(([n, c, t]) => `<div><span class="act" style="background:${c}">${n}</span><p>${t}</p></div>`).join('')}</div>`; return;
    }
    if (st.pot || st.vs || st.rg || st.choice || st.gfx || st.rows) {   // rows alone: a say step that shows cards (Academy x_n_ chapters)
      const v = st.gfx ? GFX[st.gfx]() : st.pot ? potHTML(st.pot[0], st.pot[1], st.show && !st.choice) : st.vs ? eqvHTML(...st.vs) : st.rg ? rgHTML(st) : st.rows ? rowsHTML(st.rows) : '';
      body.innerHTML = v + (st.choice ? `<div class="tActs ch${st.opts.some(o => o.length > 12) ? ' col' : ''}">${st.opts.map((o, k) => `<button class="act" data-k="${k}">${o}</button>`).join('')}</div>` : '') + '<div id="tutRes" class="hidden"></div>';
      if (st.choice) $$('#tutBody .act').forEach(b => b.onclick = () => choose(st, +b.dataset.k));
      return;
    }
    if (st.kuhn) return paintKuhn(st);
    if (st.draw) return paintDraw(st);
    if (st.nr) return paintNR(st);
    if (!st.ring && !st.grid && !st.moves && !st.names && st.depth === undefined && st.ladder === undefined) { body.innerHTML = '<div class="tBook">📖</div>'; return; }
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
    if (st.ring) {
      body.innerHTML = ring('BTN', [], st.ring) + '<div id="tutRes" class="hidden"></div>';
      if (st.q) $$('#tutBody .tSeat').forEach(s => s.onclick = () => askPick(st, s));
      return;
    }
  }
  // ---------- Kuhn poker (J, Q, K): you act second, the teacher plays the first player's solution (bets J 1/6, K 1/2; calls with Q 1/2) ----------
  // Game Theory pictures (user 12-23): payoff tables, a number line, goal sides, a coin split, the J-Q-K strategy. Pure HTML/CSS.
  // A payoff cell is [you, them]; for years in prison lower is better (yr), otherwise higher is better.
  const payoff = (rows, cols, cells, opt = {}) => `<div class="gtM${opt.yr ? ' yr' : ''}"><i></i>${cols.map(c => `<b class="cH">Them: ${c}</b>`).join('')}${rows.map((r, i) =>
    `<b class="rH">You: ${r}</b>${cols.map((c, j) => { const [a, b] = cells[i][j], k = i * 2 + j; return `<div class="${(opt.hi || []).includes(k) ? 'hi' : ''}${(opt.good || []).includes(k) ? ' good' : ''}"><span>${a}</span><em>${b}</em></div>`; }).join('')}`).join('')}</div>
    <div class="gtKey"><span><u class="me"></u>you</span><span><u></u>them</span>${opt.yr ? '<span>years in prison: fewer is better</span>' : ''}</div>`;
  const GFX = {
    pd: () => payoff(['Silent', 'Betray'], ['Silent', 'Betray'], [[[1, 1], [10, 0]], [[0, 10], [5, 5]]], { yr: 1 }),
    pdNash: () => payoff(['Silent', 'Betray'], ['Silent', 'Betray'], [[[1, 1], [10, 0]], [[0, 10], [5, 5]]], { yr: 1, hi: [3], good: [0] }) + '<div class="gtNote"><b class="hi">Equilibrium</b> both betray · <b class="good">Best together</b> both silent</div>',
    tft: () => `<div class="gtTft">${[['C', 'C'], ['C', 'D'], ['D', 'C'], ['C', 'C']].map(([a, b], i) => `<div><small>${i + 1}</small><b class="${a}">${a === 'C' ? '🤝' : '⚔️'}</b><b class="${b}">${b === 'C' ? '🤝' : '⚔️'}</b></div>`).join('')}</div><div class="gtNote">Top: Tit for Tat · Bottom: the other player. It copies their last move.</div>`,
    g23: (marks = [[50, 'random'], [33, 'step 1'], [22, 'step 2'], [15, 'step 3'], [0, 'the end']]) => `<div class="gtSteps">${marks.map(([v, t], i) => `${i ? '<em>→</em>' : ''}<div class="${v === 0 ? 'eq' : ''}" style="--d:${i * .25}s"><b>${v}</b><small>${t}</small></div>`).join('')}</div>`,
    g23real: () => GFX.g23([[36, 'Nagel 1995 average'], [33, 'Danish 2005 average'], [22, 'the winner'], [0, 'theory']]),
    pk: () => `<div class="gtGoal"><div class="net"><div class="side"><b>Natural side</b><strong>82.7%</strong><i style="height:82.7%"></i></div><div class="side"><b>Other side</b><strong>81%</strong><i style="height:81%"></i></div></div><div class="gtNote">Scored, about 1,400 pro penalties: the same on both sides</div></div>`,
    chicken: () => payoff(['Swerve', 'Drive on'], ['Swerve', 'Drive on'], [[[0, 0], [-1, '+1']], [['+1', -1], ['💥', '💥']]], { hi: [1, 2] }) + '<div class="gtNote"><b class="hi">Two equilibria</b>: one swerves, the other wins</div>',
    ult: () => `<div class="gtSplit">${[[50, 'Common offer', 'accepted'], [40, 'Common offer', 'accepted'], [20, 'Low offer', 'often refused'], [1, 'Theory', 'accept? yes']].map(([o, t, r]) => `<div><small>${t}</small><div class="bar"><i style="width:${100 - o}%">${100 - o}</i><u style="width:${o}%">${o}</u></div><em class="${/refused/.test(r) ? 'no' : ''}">${r}</em></div>`).join('')}</div><div class="gtKey"><span><u class="me"></u>you keep</span><span><u></u>you offer</span></div>`,
    kuhnRules: () => `<div class="tCards gtKQ">${['J', 'Q', 'K'].map(c => `<div class="tCard"><b>${c}</b><i>${{ J: '♣', Q: '♥', K: '♠' }[c]}</i></div>`).join('')}</div><div class="gtNote">One card each · 1 chip ante · bet or check 1 chip · high card wins</div>`,
    kuhn: () => `<div class="gtKuhn">${[['J', '♣', 'Checked to: bet 1 in 3', 'Facing a bet: fold'], ['Q', '♥', 'Checked to: check', 'Facing a bet: call 1 in 3'], ['K', '♠', 'Checked to: always bet', 'Facing a bet: always call']].map(([c, su, a, b]) => `<div><div class="tCard${su === '♥' ? ' red' : ''}"><b>${c}</b><i>${su}</i></div><p>${a}</p><p>${b}</p></div>`).join('')}</div><div class="gtNote">The second player's solution</div>`,
  };
  function paintKuhn(st) {
    const k = st.k || (st.k = { n: 0, chips: 0, jb: [0, 0], qc: [0, 0] }), body = $('#tutBody');
    const kc = (c, up = 1) => up ? card(c + { J: '♠', Q: '♥', K: '♦' }[c]) : '<div class="tCard back"><b>?</b><i></i></div>';
    if (k.n >= st.kuhn) {   // the summary: your mix next to the solution's
      const of = ([a, n]) => n ? `${a} of ${n}` : 'never came up';
      sayTut(`Done: ${k.chips >= 0 ? '+' : ''}${k.chips} chips. J after my check, you bet ${of(k.jb)} (solution: 1 in 3). Q facing my bet, you called ${of(k.qc)} (solution: 1 in 3).`);
      body.innerHTML = '<div class="tBook">♟</div>'; $('#tutNext').classList.remove('hidden'); return;
    }
    const d = ['J', 'Q', 'K'].sort(() => Math.random() - 0.5), [op, me] = d, R = { J: 0, Q: 1, K: 2 }, win = R[me] > R[op];
    const oppBets = Math.random() < { J: 1 / 6, Q: 0, K: 1 / 2 }[op];
    const show = (txt, delta) => {
      k.chips += delta; k.n++;
      body.innerHTML = `<div class="tKuhn"><div>Me ${kc(op)}</div><div>You ${kc(me)}</div></div><p class="tKuhnR ${delta > 0 ? 'up' : 'dn'}">${txt} ${delta > 0 ? '+' : ''}${delta}</p><div class="tActs"><button class="act" id="kNext">${k.n >= st.kuhn ? 'See how you did' : 'Next hand'}</button></div>`;
      $('#kNext').onclick = () => { sfx('tap'); paintKuhn(st); };
    };
    // a decision counts as right unless the solution never makes it (the K always bets and calls, the J never calls, the Q never bets); the mixed ones are always fine
    const grade = ok => { score[1]++; if (ok) score[0]++; };
    const ask = (q, a, b, fa, fb) => {
      body.innerHTML = `<div class="tKuhn"><div>Me ${kc(op, 0)}</div><div>You ${kc(me)}</div></div><div class="tActs">${[a, b].map((x, i) => `<button class="act" data-i="${i}">${x}</button>`).join('')}</div>`;
      sayTut(`Hand ${k.n + 1} of ${st.kuhn}. ${q}`);
      $$('#tutBody .act').forEach(x => x.onclick = () => { sfx('tap'); (+x.dataset.i ? fb : fa)(); });
    };
    if (oppBets) ask('I bet 1 chip.', 'Call', 'Fold',
      () => { if (me === 'Q') { k.qc[0]++; k.qc[1]++; } grade(me !== 'J'); show(win ? `You call. My ${op}: you win.` : `You call. My ${op}: I win.`, win ? 2 : -2); },
      () => { if (me === 'Q') k.qc[1]++; grade(me !== 'K'); show('You fold.', -1); });
    else ask('I check.', 'Check', 'Bet 1',
      () => { if (me === 'J') k.jb[1]++; grade(me !== 'K'); show(win ? `Showdown. My ${op}: you win.` : `Showdown. My ${op}: I win.`, win ? 1 : -1); },
      () => { if (me === 'J') { k.jb[0]++; k.jb[1]++; } grade(me !== 'Q'); const call = op === 'K' || (op === 'Q' && Math.random() < 0.5);
        show(call ? `I call with the ${op}: ${win ? 'you win' : 'I win'}.` : 'I fold.', call ? (win ? 2 : -2) : 1); });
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
  const B = BASICS;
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
  const potHTML = (pot, add, show) => `<div class="tPot"><div><s style="flex:${pot}"><b>${pot}</b>pot</s><s class="c" style="flex:${add}"><b>${add}</b>you</s></div>${show ? `<p>${add} ÷ (${pot} + ${add}) = <b>${pc(add / (pot + add))}</b></p>` : ''}</div>`;
  const eqvHTML = (a, b, ca, cb) => { const q = eqAB(HANDS.indexOf(a), HANDS.indexOf(b)); return `<div class="tEqv"><div class="tCards sm">${ca.map(card).join('')}</div><i>vs</i><div class="tCards sm">${cb.map(card).join('')}</div></div><div class="tEqBar"><s style="width:${q * 100}%">${pc(q)}</s><span>${100 - Math.round(q * 100)}%</span></div>`; };
  function oddsSteps() {
    const qq = eqAB(HANDS.indexOf('AKo'), HANDS.indexOf('QQ')), sh = findSpot('UTG', [], 10, 'tourney'), r = villainRange({ line: ['UTG:All-in 10'], st: 10 }, 'tourney');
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
  //
  // R(): a range card from the data, label gets the live play %
  const R = (hero, line, st = 100, src, label) => ({ rg: [hero, line, st, src], label });
  const CHAPTERS = [
    // Basics: cash 100bb
    { id: 'table', name: 'Table & seats', sub: 'Positions, blinds, moves', steps: () => [...B.slice(0, 15), B[19]] },
    { id: 'open', name: 'Opening by seat', sub: 'The later the seat, the wider the range',
      steps: () => [B[10], { say: 'Same hand, different seat, different answer. The later you sit, the more hands you open.', ring: { dealer: 1, zones: 1 } },
        { say: 'UTG has five players behind who can wake up with a big hand. The Button has only the two blinds, and acts last after the flop.' },
        R('UTG', FT('UTG'), 100, 0, 'UTG opens'), R('BTN', FT('BTN'), 100, 0, 'BTN opens'),
        { say: 'Small blind: only the BB is left, but you play every street out of position. Raise or fold.' }] },
    { id: 'vsopen', name: 'Facing an open', sub: 'Call, 3-bet or fold behind a raise',
      steps: () => [B[13], { say: 'In the BB you already paid 1, so you defend a lot. In the SB you play out of position: 3-bet or fold.', ring: { dealer: 1, hl: ['SB', 'BB'], blinds: 1 } },
        { say: 'In position (HJ, CO, BTN) a call invites a squeeze from the blinds. Mostly 3-bet or fold.' }, { say: 'Bluff with hands just below your calls, like A5s. Not AJo: it hates a 4-bet.' }, R('BTN', OP('CO', 'BTN'), 100, 0, 'BTN vs CO plays'),
        { say: 'Someone opens, someone just calls. The caller is capped: with a monster they would have 3-bet.' }, { say: 'Squeeze: 3-bet big. Two players have to fold, but the dead money is bigger too.' }] },
    { id: 'bbdef', name: 'BB defense', sub: 'You already paid 1: the price is good',
      steps: () => [{ say: 'In the BB you already paid 1 and nobody acts after you. That makes the price to call small.' },
        { say: 'Against a wide Button or SB, defend a lot. Against UTG the range is strong: junk folds, even at a good price.' },
        R('BB', OP('BTN', 'BB'), 100, 0, 'BB vs BTN plays'), R('BB', OP('UTG', 'BB'), 100, 0, 'BB vs UTG plays'),
        { say: 'Shorter stacks (20-40bb): the BB calls less, and its 3-bets turn into shoves.' }] },
    { id: 'sb_def', name: 'SB: 3-bet or fold', sub: 'No calling from the small blind',
      steps: () => [{ say: 'Small blind facing a raise: 3-bet or fold.' }, { say: 'Why no call? The BB is still behind and can squeeze, and you play every street out of position.' }, R('SB', OP('BTN', 'SB'), 100, 0, 'SB vs BTN 3-bets')] },
    { id: 'vs3', name: 'Facing a 3-bet', sub: 'Fold, call or 4-bet',
      steps: () => [B[11], B[12], { say: 'They re-raised you. Hands that were fine to open are often a fold now. Keep the best, call some suited hands in position.' },
        { say: 'When a blind 3-bets your open, you have position: you can call more, mostly pairs and suited broadways.' }] },
    { id: 'suited', name: "Suited isn't free", sub: 'Same cards, with and without the suit',
      steps: () => [{ say: 'Same suit adds only about 3% equity. K3s from UTG is still a fold.' }, { say: 'But the suit makes flushes and flush draws, so the hand can keep going after the flop.' }] },
    { id: 'stack', name: 'Stack depth', sub: 'Why the same hand changes at 10bb', steps: () => B.slice(15, 19) },
    { id: 'odds', name: 'Pot odds & equity', sub: 'Is the price right?', steps: oddsSteps },
    // Advanced: cash, all stacks
    { id: 'boards', tab: 4, name: 'Board types', sub: 'Which flops the raiser bets, and how big', flop: ['100bb_BTN_BB_srp'], steps: boardSteps },
    { id: 'narrow', tab: 1, name: 'Watch ranges shrink', sub: 'Every action removes hands', steps: () => { const l = ['UTG:Fold', 'HJ:Fold', 'CO:Raise 2.5', 'BTN:3-bet 7.5', 'SB:Fold', 'BB:Fold', 'CO:Call 7.5']; return [
      { say: 'Every action tells you something. Watch two ranges shrink, hand by hand.' },
      { nr: [l, 3, ['CO']], say: 'CO opens to 2.5. Red: every hand CO opens.' },
      { nr: [l, 4, ['CO', 'BTN']], say: 'You 3-bet from the Button. Your range is small and strong.' },
      { nr: [l, 7, ['CO', 'BTN']], say: 'CO calls. Crossed out: hands CO folds or 4-bets. The best hands 4-bet, so what calls is narrow and has no AA or KK.' }]; } },
    { id: 'jam', tab: 1, name: 'Facing a 4-bet', sub: '4-bets, cold 4-bets, and why blockers matter',
      steps: () => [{ say: 'An open and a 3-bet before you act. Two strong ranges. Most hands are a fold, even pretty ones.' }, { say: 'Keep the very best. 4-bet them, or call a few in position. That is a cold 4-bet.' },
        { say: 'You 3-bet. They came back with a 4-bet. Now the pot is big and stacks are getting short.', ladder: 3 },
        { say: 'Holding an ace means they hold fewer aces: fewer AA and AK. That is a blocker.' },
        { say: 'Aces and kings go all-in. A few small aces shove too: the ace blocks their best hands. AQo and KQo look strong but are crushed by a 4-bet range.' }] },
    { id: 'short', tab: 1, name: 'Short stacks: 3-bet = shove', sub: '20-40bb cash: shove, call a shove, or fold',
      steps: () => [{ say: '40bb: a 4-bet is basically all-in. 20bb: a 3-bet would be most of your stack, so the 3-bet is all-in.', depth: 2 },
        { say: 'High cards and fold equity gain value. A5s and 76s lose it: there is no stack left to win later.' },
        { say: 'Facing a shove there is no more betting: just your equity against their range versus the price. Calling needs a better hand than shoving.' }, R('SB', FT('SB'), 20, 0, 'SB first in, 20bb')] },
    // Tourney: 4-40bb, BB ante
    { id: 't_ante', tab: 2, name: 'The ante: a cheaper price', sub: 'More dead money, wider opens and defense',
      steps: () => [{ say: 'Tournament: the BB posts 1 blind plus 1 ante. The pot starts at 2.5, not 1.5.' }, { say: 'More to win before the flop: open wider. The BB gets a huge price against a small open: defend much wider than in cash.' }, R('BTN', FT('BTN'), 25, 'tourney', 'BTN opens, 25bb'), R('BB', OP('BTN', 'BB'), 25, 'tourney', 'BB vs BTN, 25bb')] },
    { id: 't_push', tab: 2, name: 'Push or fold', sub: '4 to 10bb: shove, fold, or call a shove',
      steps: () => [{ say: 'Under about 12bb: shove or fold. A small raise gives them a cheap re-shove.', depth: 3 }, { say: 'The later your seat, the fewer players can wake up with a hand. Shove wider.' }, R('BTN', FT('BTN'), 8, 'tourney', 'BTN shoves 8bb'), R('CO', FT('CO'), 10, 'tourney', 'CO plays 10bb'),
        { say: 'Calling needs a better hand than shoving. A shove can win when they fold. A call never can.' }, R('BB', [...FT('BTN'), 'BTN:All-in 8', 'SB:Fold'], 8, 'tourney', 'BB calls BTN 8bb')] },
    { id: 't_limp', tab: 2, name: 'The SB limp game', sub: 'SB completes, BB checks or raises',
      steps: () => [{ say: 'Folded to the SB with an ante. Completing costs 0.5 into a 2.5 pot. Cheap.' }, { say: 'So the solver limps a lot here. Strong hands limp too, so the limp is not weak.' }, R('SB', FT('SB'), 25, 'tourney', 'SB plays 25bb'),
        { say: 'In the BB against a limp you can check for free. Raise strong hands and some weak ones. Shorter stacks: the raise becomes a shove.' }] },
    { id: 't_shove', tab: 2, name: 'Shove at 15-25bb', sub: 'Open-shove, or re-shove over an open',
      steps: () => [{ say: 'From about 25bb down, late seats start to shove instead of raise.' }, { say: 'Someone opens? A re-shove wins their open plus the blinds and ante, no flop needed. Too good to fold, too weak to call: shove.' }, R('BTN', FT('BTN'), 15, 'tourney', 'BTN plays 15bb')] },
    // Game Theory (user 12-22): famous problems, each tied back to poker. Numbers: Nagel 1995, Politiken 2005, Palacios-Huerta 2003, Kuhn 1950 (docs: Wikipedia pages of each game)
    { id: 'gt_pd', tab: 8, name: "Prisoner's dilemma", sub: 'Why the best move for you can be worse for both', steps: () => [
      { gfx: 'pd', say: 'Two suspects, questioned in separate rooms. Both stay silent: 1 year each. Both betray: 5 years each. One betrays, the other stays silent: the traitor walks free, the silent one gets 10.' },
      { gfx: 'pd', choice: 'The other one stays silent. What is better for you?', opts: ['Stay silent', 'Betray'], ans: 1, why: 'Betray: 0 years instead of 1.' },
      { gfx: 'pd', choice: 'The other one betrays. What is better for you now?', opts: ['Stay silent', 'Betray'], ans: 1, why: 'Betray: 5 years instead of 10. Whatever they do, betraying is better for you.' },
      { gfx: 'pdNash', say: 'So both betray and both get 5 years, though silence would give both 1. That is a Nash equilibrium: nobody gains by changing alone, even when everybody could do better together.' },
      { gfx: 'tft', say: 'When the game repeats, things change. In Robert Axelrod\'s computer tournaments around 1980, the winner was Tit for Tat: be nice first, then copy what the other did last time.' },
      { say: 'Poker link: a solver plays the equilibrium. It never trusts you to be nice, and it cannot be exploited by any change you make alone.' }] },
    { id: 'gt_23', tab: 8, name: 'Guess 2/3 of the average', sub: 'How many steps ahead do people think?', steps: () => [
      { gfx: 'g23', say: 'Everyone picks a number from 0 to 100. The winner is closest to two thirds of the average.' },
      { choice: 'If everyone picked at random, the average would be about 50. What would you pick?', opts: ['50', '33', '22', '0'], ans: 1, why: 'Two thirds of 50 is about 33. But others can think that too...' },
      { choice: 'If everyone thinks one step and picks 33, what wins?', opts: ['33', '22', '11', '0'], ans: 1, why: 'Two thirds of 33 is 22. Each step lowers the number again.' },
      { choice: 'Fully rational players keep going. Where does it end?', opts: ['22', '10', '1', '0'], ans: 3, why: 'Only 0 survives every step. Two thirds of 0 is 0: the equilibrium.' },
      { gfx: 'g23real', say: 'Real people stop early. In Rosemarie Nagel\'s 1995 experiments the first guesses averaged around 36. In a 2005 Danish newspaper contest with 19,196 players the average was 33, so about 22 won. Zero lost.' },
      { say: 'Poker link: the equilibrium is the safe answer, but the winning answer depends on how many steps your opponents really think. Against real players, play one step ahead of them, not ten.' }] },
    { id: 'gt_pk', tab: 8, name: 'Penalty kicks', sub: 'Mixing so the keeper cannot guess', steps: () => [
      { say: 'A penalty: the kicker picks a side, the keeper dives at the same moment. Always the same side? The keeper learns it.' },
      { choice: 'When is a kicker\'s mix of sides perfect?', opts: ['Always the stronger side', 'Half and half', 'When both sides score equally often'], ans: 2, why: 'If one side scored more, the keeper would dive there more. Balanced = both sides pay the same.' },
      { gfx: 'pk', say: 'Ignacio Palacios-Huerta studied about 1,400 professional penalties (2003). Kicks to the natural side scored about 82.7%, to the other side about 81%: statistically the same. The pros mix like the theory says.' },
      { say: 'Poker link: a bluff and a value bet from the same spot should earn the same. If your bluffs never work, opponents learned your side. Mix, and make each choice pay the same.' }] },
    { id: 'gt_chicken', tab: 8, name: 'The game of chicken', sub: 'Who blinks first?', steps: () => [
      { gfx: 'chicken', say: 'Two drivers race at each other. Swerve and you are the chicken. Nobody swerves and both crash. One swerves: the other wins.' },
      { gfx: 'chicken', choice: 'You KNOW the other driver will never swerve. Your best move?', opts: ['Drive on', 'Swerve'], ans: 1, why: 'A crash is the worst result. Against a sure non-swerver, swerving is best.' },
      { say: 'So the one who commits first wins: throw the steering wheel out of the window, and the other must swerve.' },
      { say: 'Poker link: the tournament bubble. Two big stacks both lose a lot by clashing. The one who shoves first puts the other in the chicken seat: call and risk busting, or fold.' },
      { choice: 'Bubble, you and another big stack. Who is under more pressure?', opts: ['The one who shoves first', 'The one who must call'], ans: 1, why: 'Calling risks the whole stack near the money. Shoving first hands that risk to the other player.' }] },
    { id: 'gt_ult', tab: 8, name: 'The ultimatum game', sub: 'Fair, or rational?', steps: () => [
      { gfx: 'ult', say: 'You get 100 coins and offer some to another player. If they accept, you both keep the split. If they refuse, nobody gets anything.' },
      { choice: 'A purely money-minded responder is offered 1 coin. Accept?', opts: ['Accept', 'Refuse'], ans: 0, why: '1 coin beats 0 coins. In theory any offer above 0 is accepted.' },
      { gfx: 'ult', say: 'Real people are different. In experiments since Güth (1982), most offers are 40 to 50%, and low offers are often refused, even at a cost.' },
      { say: 'Poker link: theory tells you what an unexploitable player does. Real players also play with feelings: tilt, pride, revenge calls. Equilibrium first, then notice how real people leave it.' }] },
    { id: 'gt_kuhn', tab: 8, name: 'J-Q-K poker', sub: 'Three cards, and why even the jack must bluff', steps: () => [
      { gfx: 'kuhnRules', say: 'Kuhn poker (1950): a deck of only J, Q and K. Two players put in 1 chip each and get one card. High card wins.' },
      { gfx: 'kuhnRules', say: 'The first player checks or bets 1 chip. After a check, the second player can check or bet. Facing a bet: call or fold.' },
      { choice: 'You are second and hold the K. They bet. Call or fold?', opts: ['Call', 'Fold'], ans: 0, why: 'The K always wins at showdown. Always call, always bet when checked to.' },
      { choice: 'You hold the J and they check. If you NEVER bet the J, what happens?', opts: ['Nothing changes', 'Your bets only mean K: they fold everything but a K'], ans: 1, why: 'Then your bets are never called by worse. You need some J bets so your K still gets paid.' },
      { gfx: 'kuhn', say: 'The solution: second player, after a check, bets the J 1 time in 3 and checks the Q. Facing a bet, calls the Q 1 time in 3. The first player loses 1/18 of a chip per hand even playing perfectly.' },
      { kuhn: 8, say: 'Your turn: 8 hands against me. I play the solution. Mix like it does.' }] },
    // Player Types (user 12-22): coming soon
    { id: 'pt_station', tab: 9, soon: true, name: 'The calling station', sub: 'Calls too much: value bet, never bluff' },
    { id: 'pt_nit', tab: 9, soon: true, name: 'The nit', sub: 'Too tight: steal their blinds, fold to their raises' },
    { id: 'pt_maniac', tab: 9, soon: true, name: 'The maniac', sub: 'Too aggressive: let them bluff, call down lighter' },
    // Drills
    { id: 'book', tab: 3, name: 'Range book', sub: 'Every seat\'s opening range', open: () => openPlace('book', 'academy') },
    { id: 'draw', tab: 3, name: 'Draw the range', sub: 'Paint each seat\'s opens', steps: () => drawSteps('Paint every hand you would open.', ['UTG', 'HJ', 'CO', 'BTN', 'SB'].map(p => ({ draw: p, say: `${p}. Folded to you.` }))) },
    { id: 'draw_bb', tab: 3, name: 'Draw BB defense', sub: 'Paint what the BB plays', steps: () => drawSteps('Paint every hand the BB plays (call or 3-bet).', ['BTN', 'CO', 'UTG', 'SB'].map(o => ({ draw: 'BB', line: OP(o, 'BB'), say: `${o} opens. You are BB.` }))) },
    { id: 'draw_20', tab: 3, name: 'Draw 20bb opens', sub: 'Cash, short stack', steps: () => drawSteps('20bb cash. Paint every hand you play (raise or shove).', ['UTG', 'CO', 'BTN', 'SB'].map(p => ({ draw: p, st: 20, say: `${p}, 20bb. Folded to you.` }))) },
    { id: 'draw_push', tab: 3, name: 'Draw push ranges', sub: '8bb tournament shoves', steps: () => drawSteps('Paint every hand you shove.', ['UTG', 'CO', 'BTN', 'SB'].map(p => ({ draw: p, st: 8, src: 'tourney', say: `${p}, 8bb. Shove or fold.` }))) },
  ];
  const prog = () => store.get().acad || {};
  const AC_PASS = 80;   // a chapter is passed at 80% or more (user 12-22); below that it stays the current stone. No questions = 100%
  const pretty = bd => bd.map(c => (c[0] === 'T' ? '10' : c[0]) + SYM[c[1]]).join(' ');
  const RANKS = '23456789TJQKA';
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
      ...lines.map(({ say }) => ({ say })), { say: `Most bets: ${top[0].say.split(' (')[0].toLowerCase()}. Fewest: ${top[top.length - 1].say.split(' (')[0].toLowerCase()}.` }];
  }
  // stepping stones (user 12-17): each tab is one path; the next unfinished chapter is the stone in focus,
  // finished ones replay any time. With LOCKS off (app.js) every stone is open.
  function drawAcademy() {
    const p = prog(), all = unlocked(), tab = drawAcademy.tab || 0; let num = 0, cur = -1;
    $('#acTabs').innerHTML = TABS.map(([, t, ic, col, soon], k) => `<button class="${k === tab ? 'on' : ''}${soon ? ' soon' : ''}" data-t="${k}" style="--c:${col}"><i>${ic}</i><span>${t}</span></button>`).join('');
    $$('#acTabs button').forEach(b => b.onclick = () => { sfx('tap'); drawAcademy.tab = +b.dataset.t; drawAcademy(); hostFire('academy', ['lean', 'lookL', 'nod'][b.dataset.t % 3]); });
    const X = [0, 62, 0, -62];
    $('#acList').innerHTML = `<div class="acPath">${CHAPTERS.map((c, i) => {
      if (!TABS[tab][0].includes(c.tab || 0)) return '';
      const r = p[c.id], done = r >= AC_PASS, st = c.soon ? 'lock' : c.open || done ? 'done' : cur < 0 ? (cur = i, 'cur') : all ? 'open' : 'lock';
      const x = X[num % 4]; num++;
      return `<div class="acStep s-${st}" style="--x:${x}px"><button class="acCh${st === 'lock' ? ' lock' : ''}${done ? ' done' : ''}" data-i="${i}" data-s="${st}"><b>${c.open ? '📖' : num}</b><em>${c.name}</em></button>
        ${st === 'cur' ? `<div class="acCur"><small>${c.sub}</small><button class="pill hot" data-go="${i}">Start</button></div>` : `<div class="acLab">${c.soon ? 'Coming soon' : done && !c.open ? '★ ' + r + '%' : ''}</div>`}</div>`;
    }).join('')}</div>`;
    const run = (i, st) => {
      const c = CHAPTERS[i];
      if (st === 'lock') { sfx('nope'); buzz([20, 30, 20]); hostFire('academy', 'shake'); const b = $(`#acList .acCh[data-i="${i}"]`); b.classList.remove('shake'); void b.offsetWidth; b.classList.add('shake'); return; }
      if (c.open) { sfx('tap'); return c.open(); }
      if (st === 'cur') return startChapter(i);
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
  // the shelf (user 12-22: tabs looked too plain): one book per part, [chapter tab ids, name, icon, cover colour, coming soon]. ICM joined Tourney.
  const TABS = [[[0], 'Basics', '📘', '#3F7FD9'], [[1], 'Advanced', '🧠', '#8A5BC7'], [[2, 5], 'Tourney', '🏆', '#E0A93A'], [[4], 'Postflop', '🃏', '#2F8F5B'], [[8], 'Game Theory', '♟', '#1B1A17'],
    [[6], 'Math', '➗', '#E5304C'], [[7], 'Rules', '📜', '#B5653A'], [[3], 'Drills', '🎨', '#2C8C9E'], [[9], 'Player Types', '🎭', '#7E7A70']];
  // generated chapters (tools/app/build_academy.py -> data/academy.json): steps are plain data, picks are declarative
  const addGen = list => { if (CHAPTERS.gen) return; CHAPTERS.gen = 1; list.forEach(c => { const st = c.steps; c.steps = () => st.map(x => Object.assign({}, x)); const k = CHAPTERS.findIndex(x => x.id === c.id); k >= 0 ? CHAPTERS[k] = c : CHAPTERS.push(c); }); };   // a generated chapter replaces its 'soon' placeholder (Player Types)
  const loadAll = () => Promise.all([loadData('cash'), loadData('tourney'), loadData('eq'), loadData('icm'), loadData('academy')]).then(([d, e, q, i, a]) => { spots = d; tspots = e; EQ = q; ispots = i; addGen(a); });
  const loadFlop = c => Promise.all((c.flop || []).map(k => loadData('flop/' + k).then(d => { FLD[k] = d; })));
  function startChapter(i) {
    sfx('tap'); CH = CHAPTERS[i]; score = [0, 0]; hostFire('academy', 'bow');
    loadAll().then(() => loadFlop(CH)).then(() => { STEPS = CH.steps(); TS = 0; $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'tut')); current = 'tut'; paintTut(); });
  }
  function finishChapter() {
    const pct = score[1] ? Math.round(score[0] / score[1] * 100) : 100, p = prog(), firstTime = !p[CH.id];
    p[CH.id] = Math.max(p[CH.id] || 0, pct); store.set({ acad: p, tut: 1 });
    const pass = pct >= AC_PASS;
    tutFire(pass ? 'cheer' : pct >= 60 ? 'nod' : 'shrug', 200); confetti('#tut', pass ? 22 : 0);
    sayTut(pass ? `${pct}%. You are learning fast, kid. Next lesson is open.` : `${pct}%. You need ${AC_PASS}% to open the next lesson. Try this one again.`);
    if (!REVEAL && Object.keys(p).length >= 8) {                       // the twist: the dealer was the old master all along
      REVEAL = true; store.set({ reveal: 1 });
      tutFire('wink', 1700);
      setTimeout(() => { sfx('good'); sayTut('Eight lessons. Time you knew. That chart I slid you, the first night? I wrote it, forty years ago.'); }, 1600);
    }
    $('#tutBody').innerHTML = `<div class="acDone"><b>${pct}%</b><span>${Math.round(score[0] * 10) / 10} / ${score[1]} correct</span></div>`;
    $('#tutNext').classList.remove('hidden'); $('#tutNext').textContent = CH.id === 'table' && firstTime ? "LET'S PLAY" : 'ACADEMY';
    $('#tutNext').onclick = () => { sfx('tap'); $('#tutNext').onclick = nextStep; CH.id === 'table' && firstTime ? go('lobby') : openAcademy(); };
    sfx(pass ? 'good' : 'bad');
  }
  function nextStep() { sfx('tap'); if (TS + 1 < STEPS.length && !STEPS[TS + 1].done) { TS++; paintTut(); } else finishChapter(); }
  $('#tutNext').onclick = nextStep;
  $('#tutSkip').onclick = () => { CH && CH.id !== 'table' ? openAcademy() : endTut(); };
  $('#acBack').onclick = () => go('home');
  $('#acad').onclick = () => { sfx('tap'); openAcademy(); };
  // ---------- hooks ----------
  // Lessons button removed from Settings (Academy is on the street)

  // ---------- street places: The Bar, Range book ----------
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
  // unseen stories first
  const BAR_KF = { review: x => !!x.replay, hand: x => x.kind === 'hand' && !x.replay };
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
    const head = `<div class="bHead k-${c.kind}"><b>${c.title}${c.year ? ` <em>${c.year}</em>` : ''}</b></div>`;
    const panel = (html, bind) => { box.innerHTML = head + html; bind && bind(box); };
    const close = () => {
      store.set({ barSeen: seen.includes(c.id) ? seen : seen.concat(c.id) });
      // end: the take under the last line, and the ◀ ▶ row turns into ↺ + Another story (no full text dump, nothing new below)
      if (c.take) $('#rpCap').insertAdjacentHTML('afterend', `<p class="take">${c.take}</p>`);
      box.classList.add('done');
      box.insertAdjacentHTML('beforeend', `<div id="rpEnd"><button class="pill ghost" id="barAgain" aria-label="Watch again">↺</button><button class="pill" id="barNext">Another story</button></div>`);
      $('#barNext').onclick = () => nextBarCard(B, names);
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
    window.PLACE_KIND = kind;   // picks the place's music (app.js PLACE_TRACK)
    $('#place .topbar .icon').dataset.go = from;   // ‹ goes back where you came from (Range book -> Academy)
    $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'place')); current = 'place';
    clearPlace();
    const body = $('#plBody'), title = $('#plTitle');
    if (kind === 'book') {
      title.textContent = 'Range book';
      loadAll().then(() => body.innerHTML = `<div class="tGrids wrap">${['UTG', 'HJ', 'CO', 'BTN', 'SB'].map(p => { const sp = findSpot(p, POS.slice(0, POS.indexOf(p)).map(x => x + ':Fold')); return sp ? gridHTML(sp, `${p} opens ${sp.tot[1]}%`) : ''; }).join('')}</div>`);
    } else if (kind === 'museum') {
      title.textContent = 'The Gallery';
      const mb = document.createElement('canvas'); mb.className = 'bgCv mBg v2'; $('#place').prepend(mb);   // dark gallery wall (Rive N_MuseumWall), spotlight + sign
      riveReady.then(() => { if (!window.rive || !document.body.contains(mb)) return; makeBg(mb, 'N_MuseumWall', new rive.Layout({ fit: rive.Fit.FitWidth, alignment: rive.Alignment.TopCenter })).then(r => { if (!r) return; if (!document.body.contains(mb)) return r.cleanup(); openPlace.rv.push(r); }); });
      // the curator: the strawberry stands by the sign, greets you and reacts to each piece you open
      const cu = document.createElement('canvas'); cu.className = 'bgCv plHost'; $('#place').prepend(cu); let cuR = null; body.onscroll = () => { if (document.body.contains(cu)) cu.style.transform = `translateY(${-body.scrollTop}px)`; };   // she scrolls away with the sign
      makeRive(cu, 'F_Rosa', 'State Machine 1', true).then(r => { if (!r) return; if (!document.body.contains(cu)) return r.cleanup(); cuR = r; stand(r); openPlace.rv.push(r); setTimeout(() => fire(r, 'wave'), 400); });
      const mc = c => c ? `<i class="mc${/[hd]/.test(c[1]) ? ' r' : ''}">${c[0].replace('T', '10')}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c[1]]}</i>` : '';
      // two-hand frames say whose number it is (user 12-23: "show that top pair is the one with 55.4%")
      const names = f => f.q.includes(' vs ') ? f.q.split(' vs ').map(t => t[0].toUpperCase() + t.slice(1)) : [f.a, f.b].map(h => h.map(c => c[0]).join(''));
      const rowName = (f, r) => !f.b.length ? r : [r === 'Win' ? names(f)[0] + ' wins' : r === 'Lose' ? names(f)[1] + ' wins' : r];
      const duel = (f, cls) => { const [na, nb] = names(f), eb = Math.round((100 - f.big) * 10) / 10;
        return `<div class="mDuel ${cls}"><div class="mA"><small>${na}</small><div class="mHand">${f.a.map(mc).join('')}</div><strong>${f.big}%</strong></div><em>vs</em><div class="mB"><small>${nb}</small><div class="mHand">${f.b.map(mc).join('')}</div><strong>${eb}%</strong></div></div>${f.board.length ? `<div class="mHand mBoard">${f.board.map(mc).join('')}</div>` : ''}`; };
      const hand = f => `<div class="mHand">${f.a.map(mc).join('')}${f.b.length ? '<em>vs</em>' + f.b.map(mc).join('') : ''}${f.board.length ? '<em>on</em>' + f.board.map(mc).join('') : ''}</div>`;
      loadData('museum').then(M => {
        let tab = 'All';
        const wall = () => {
          $('#mTabs').innerHTML = ['All', ...M.tabs].map(t => `<button class="${t === tab ? 'on' : ''}">${t}</button>`).join('');
          $$('#mTabs button').forEach((b, k) => b.onclick = () => { sfx('tap'); tab = b.textContent; wall(); fire(cuR, ['lean', 'lookL', 'tilt', 'nod'][k % 4]); });
          const fs = M.frames.filter(f => tab === 'All' || f.tab === tab);
          $('#mWall').innerHTML = fs.map((f, i) => `<div class="mFr" data-i="${M.frames.indexOf(f)}">${f.b.length ? `<div class="mL"><b>${f.q}</b>${duel(f, 'w')}</div>` : `<div class="mL"><b>${f.q}</b><div class="mHand">${f.a.map(mc).join('')}${f.b.length ? '<em>vs</em>' + f.b.map(mc).join('') : ''}</div>${f.board.length ? `<div class="mHand mBoard">${f.board.map(mc).join('')}</div>` : ''}</div><strong class="mQ">${f.big}%</strong>`}${mini(f)}<small class="mTap">Tap to look closer</small></div>`).join('');
          $$('#mWall .mFr').forEach(d => d.onclick = () => zoom(M.frames[+d.dataset.i], d));
          $('#mWall').scrollLeft = 0; nav();
        };
        // one frame at a time: swipe, or the arrows; the counter says where you are on the wall
        const at = () => { const w = $('#mWall'), f = w.querySelector('.mFr'); return f ? Math.round(w.scrollLeft / (f.offsetWidth + 28)) : 0; };
        const nav = () => { const n = $$('#mWall .mFr').length, i = Math.min(at(), n - 1); $('#mNav span').textContent = `${i + 1} / ${n}`; $('#mPrev').disabled = i <= 0; $('#mNext').disabled = i >= n - 1; };
        const step = d => { const f = $('#mWall .mFr'); if (f) { sfx('tap'); $('#mWall').scrollBy({ left: d * (f.offsetWidth + 28), behavior: 'smooth' }); } };
        // the wall piece: up to three of the frame's numbers as small bars under the big one (user 12-23: the frames looked empty)
        const mini = f => `<div class="mMini">${f.rows.slice(0, 3).map(r => `<div class="${f.b.length ? { Win: 'sa', Lose: 'sb' }[r[0]] || '' : ''}"><span>${rowName(f, r[0])}</span><i><u style="width:${Math.min(100, r[1])}%"></u></i><b>${r[1]}%</b></div>`).join('')}</div>`;
        const zoom = (f, from) => {
          sfx('pop'); fire(cuR, f.big >= 70 ? 'wow' : f.big <= 35 ? 'nervous' : ['nod', 'smug', 'lookL'][f.q.length % 3]);
          $('#mZoom').innerHTML = `<div class="mStage"><canvas></canvas><div class="mBig"><b>${f.q}</b>${f.b.length ? duel(f, 'z') : hand(f) + `<strong>${f.big}%</strong>`}${f.rows.map(r => `<div class="mRow ${f.b.length ? { Win: 'sa', Lose: 'sb' }[r[0]] || '' : ''}"><span>${rowName(f, r[0])}</span><i><u style="width:${Math.min(100, r[1])}%"></u></i><b>${r[1]}%</b></div>`).join('')}<p>${f.tip}</p></div></div>`;
          $('#mZoom').classList.remove('hidden');
          // the piece comes off the wall: it grows out of the frame you tapped to the middle of the screen (user 12-23: no feeling of it coming out)
          const stg = $('#mZoom .mStage');
          if (from && stg) { const a = from.getBoundingClientRect(), b = stg.getBoundingClientRect(), k = stg.offsetWidth / b.width;
            stg.style.transition = 'none'; stg.style.transform = `translate(${(a.left + a.width / 2 - b.left - b.width / 2) * k}px,${(a.top + a.height / 2 - b.top - b.height / 2) * k}px) scale(${a.width / b.width})`;
            $('#mZoom').classList.add('fly'); void stg.offsetWidth;
            stg.style.transition = 'transform .5s cubic-bezier(.2,1.25,.4,1)'; stg.style.transform = ''; setTimeout(() => $('#mZoom') && $('#mZoom').classList.remove('fly'), 520); }   // gold frame (Rive N_Frame_L) drops in, swings and settles; the piece fades in on its mat
          let fr = null; makeRive($('#mZoom canvas'), 'N_Frame_L', 'State Machine 1', true).then(r => { if (r && $('#mZoom canvas')) { fr = r; $('#mZoom .mStage').classList.add('rv'); } else if (r) r.cleanup(); });
          $('#mZoom').onclick = () => { sfx('back'); fire(cuR, 'bow'); if (fr) fr.cleanup(); $('#mZoom').innerHTML = ''; $('#mZoom').classList.add('hidden'); };
        };
        body.innerHTML = '<div id="mTabs"></div><div id="mWall"></div><div id="mNav"><button id="mPrev" aria-label="Previous">◀</button><span></span><button id="mNext" aria-label="Next">▶</button></div><div id="mZoom" class="hidden"></div>';
        $('#mPrev').onclick = () => step(-1); $('#mNext').onclick = () => step(1); $('#mWall').onscroll = nav;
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
    const want = SV.M.t === 'night' && !SV.M.rain && window.makeBg;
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
    { name: 'The Bar', ri: 'bar', ic: '🍺', go: () => openPlace('bar') },
    { name: 'Gallery', ri: 'museum', ic: '🖼', go: () => openPlace('museum') },
    { name: 'Range Lab', short: 'Lab', ic: '🧪', go: () => window.BC_LAB && BC_LAB.open() },
    { name: 'The Tower', short: 'Tower', ic: '🗼', go: () => window.BC_TOWER && BC_TOWER.open() },   // heads-up matches, one fruit per floor
    { name: 'Fruit Cup', short: 'Cup', ic: '🏆', go: () => window.BC_CUP && BC_CUP.open() }   // six-player tournament, last one standing wins (fruitcup.js, user 12-29)
  ];
  // a building that is not open yet: a card that says so, tap anywhere to close
  function soon(name, text) {
    sfx('pop'); const el = document.createElement('div'); el.className = 'soonPop';
    el.innerHTML = `<div><small>COMING SOON</small><b>${name}</b><p>${text}</p><button class="pill hot">OK</button></div>`;
    el.onclick = () => { sfx('tap'); el.remove(); }; $('#stage').appendChild(el);
  }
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
  window.BC_STORY = { openPlace, clearPlace, placeBg, walking: () => !!SV.walk, setMood: m => { SV.M = m; } };
  const play = $('#play'), old = play.onclick;
  play.onclick = () => store.get().tut ? old() : startChapter(0);
})();
