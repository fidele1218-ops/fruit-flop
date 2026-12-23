// Range Lab (user 12-23): one hand followed from preflop to the flop, two ranges side by side: what the opponent still has, and what the
// opponent puts you on. Each step asks one question first; answering shows how both ranges changed. Cash flops only (data/flop).
// Only lines the data rebuilds exactly are used (docs/knowledge/25-range-lab-accuracy.md): preflop, flop OOP check, IP bet, OOP call.
// Every node's action shares are recomputed from the ranges and a board is skipped when they differ from the solver's by more than 5 points,
// and lines reached under 5% are never shown. Hand groups are by rank only (two pair+, top pair, weaker pair, no pair), so each 13x13
// cell has exactly one group; draws and flushes depend on suits the data does not store and are left out. Monotone flops are skipped.
(() => {
  const COMBOS = h => h.length === 2 ? 6 : h[2] === 's' ? 4 : 12;
  const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' }, RK = '23456789TJQKA', SU = 'shdc';
  const OPP = { UTG: 'Mika', HJ: 'Dex', CO: 'Jun', BTN: 'Theo', SB: 'Jun', BB: 'Rosa' };   // the regular (fruit) who plays the other seat
  const ON = p => nick(OPP[p]);
  let L = null;
  // ---------- cards + a 5-7 card hand score (category * 1e6 + kickers) ----------
  const cid = c => RK.indexOf(c[0]) * 4 + SU.indexOf(c[1]);
  function topStraight(m) { if ((m & 0b1000000001111) === 0b1000000001111 && !(m & 0b10000)) { /* wheel only if no 6-high */ } for (let t = 12; t >= 4; t--) { const n = 0b11111 << (t - 4); if ((m & n) === n) return t; } return (m & 0b1000000001111) === 0b1000000001111 ? 3 : -1; }
  function score(cs) {
    const cnt = new Array(13).fill(0), sm = [0, 0, 0, 0], sc = [0, 0, 0, 0]; let rm = 0;
    for (const c of cs) { const r = c >> 2, s = c & 3; cnt[r]++; sm[s] |= 1 << r; sc[s]++; rm |= 1 << r; }
    const K = (cat, ...k) => cat * 1e6 + k.reduce((a, x, i) => a + x * 13 ** (4 - i), 0);
    let fl = -1; for (let s = 0; s < 4; s++) if (sc[s] >= 5) { const t = topStraight(sm[s]); if (t >= 0) return K(8, t); fl = sm[s]; }
    let q = -1; const tr = [], pr = [], sg = [];
    for (let r = 12; r >= 0; r--) { if (cnt[r] === 4) q = r; else if (cnt[r] === 3) tr.push(r); else if (cnt[r] === 2) pr.push(r); else if (cnt[r] === 1) sg.push(r); }
    if (q >= 0) return K(7, q, Math.max(tr[0] ?? -1, pr[0] ?? -1, sg[0] ?? -1));
    if (tr.length && (tr.length > 1 || pr.length)) return K(6, tr[0], Math.max(tr[1] ?? -1, pr[0] ?? -1));
    if (fl >= 0) { const k = []; for (let r = 12; r >= 0 && k.length < 5; r--) if (fl & 1 << r) k.push(r); return K(5, ...k); }
    const st = topStraight(rm); if (st >= 0) return K(4, st);
    if (tr.length) return K(3, tr[0], sg[0], sg[1]);
    if (pr.length > 1) return K(2, pr[0], pr[1], Math.max(pr[2] ?? -1, sg[0] ?? -1));
    if (pr.length) return K(1, pr[0], sg[0], sg[1], sg[2]);
    return K(0, ...sg.slice(0, 5));
  }
  // what a hand is on this flop (0 strong .. 4 nothing); preflop: a rough family
  const FLOP_T = ['Two pair or better', 'Top pair or overpair', 'Weaker pair', 'Draw', 'Nothing'];
  function flopType(a, b, bd) {
    const cat = Math.floor(score([a, b, ...bd]) / 1e6), br = bd.map(c => c >> 2), top = Math.max(...br);
    const catB = br[0] === br[1] && br[1] === br[2] ? 3 : br[0] === br[1] || br[1] === br[2] || br[0] === br[2] ? 1 : 0;
    if (cat >= 4 || cat >= catB + 2) return 0;
    const r1 = a >> 2, r2 = b >> 2;
    if (r1 === r2) { if (r1 > top) return 1; if (!br.includes(r1)) return 2; }
    else { if (r1 === top || r2 === top) return 1; if (br.includes(r1) || br.includes(r2)) return 2; }
    const all = [a, b, ...bd];
    for (let s = 0; s < 4; s++) if (all.filter(c => (c & 3) === s).length >= 4 && ((a & 3) === s || (b & 3) === s)) return 3;
    let m = 0; all.forEach(c => m |= 1 << (c >> 2));
    for (let lo = 1; lo <= 8; lo++) { const n = 0b1111 << lo; if ((m & n) === n && ((n >> r1) & 1 || (n >> r2) & 1)) return 3; }
    return 4;
  }

  // ---------- rank-only hand groups (exact per class: no suits involved) ----------
  const G4 = ['Two pair+', 'Top pair', 'Weaker pair', 'No pair'];
  // on screen three groups only (user 12-24 "too complex"): top pair or better / weaker pair / no pair, one warm family, darker = stronger
  const G3 = ['Top pair+', 'Weaker pair', 'No pair'], C3 = ['#B3202E', '#F08A3E', '#F7D3AE'], g3 = g => g < 2 ? 0 : g - 1;
  const rcat = rs => {
    const cnt = new Array(13).fill(0); let m = 0; rs.forEach(r => { cnt[r]++; m |= 1 << r; });
    const n = c => cnt.filter(x => x === c).length;
    if (n(4)) return 7; if (n(3) && (n(2) || n(3) > 1)) return 6;
    if (rs.length >= 5 && topStraight(m) >= 0) return 4; if (n(3)) return 3; if (n(2) > 1) return 2; return n(2) ? 1 : 0;
  };
  function group(h, br) {
    const r1 = RK.indexOf(h[0]), r2 = RK.indexOf(h[1]), top = Math.max(...br), cat = rcat([r1, r2, ...br]);
    if (cat >= 4 || cat >= rcat(br) + 2) return 0;
    if (r1 === r2) return r1 > top ? 1 : br.includes(r1) ? 0 : 2;
    return r1 === top || r2 === top ? 1 : br.includes(r1) || br.includes(r2) ? 2 : 3;
  }
  // share of a class's combos the board leaves (exact on the flop)
  function alive(h, bd) {
    let ok = 0, all = 0;
    for (const x of SU) for (const y of SU) { if (h.length === 2 ? x >= y : h[2] === 's' ? x !== y : x === y) continue; all++; if (!bd.includes(h[0] + x) && !bd.includes(h[1] + y)) ok++; }
    return all ? ok / all : 0;
  }
  const mixOf = (sp, i) => { const n = sp.acts.length, f = []; for (let k = 0; k < n; k++) f.push(sp.f.charCodeAt(i * n + k) - 48); return f; };
  const findPre = (cash, st, hero, nf) => cash.find(s => s.st === st && s.hero === hero && s.line.filter(x => !/:Fold$/.test(x)).join('|') === nf.join('|'));
  // narrow a range by one action: keep each class in proportion to how often it takes it (m(i) = mix or null = not in the node)
  const narrow = (w, m, k) => w.map((x, i) => { if (!x) return 0; const f = m(i); if (!f) return 0; const s = f.reduce((a, b) => a + b, 0) || 1; const v = x * f[k] / s; return v < 0.005 ? 0 : v; });
  // why a hand left a range (user 12-24: show folded and raised-away hands apart from hands still in): 'f' folded, 'r' bet or raised, 'c' checked or called
  // instead. A hand keeps the reason of the step where it left.
  const KINDC = a => /^Fold/.test(a) ? 'f' : /^(Check|Call|Limp)/.test(a) ? 'c' : 'r';
  const why = (w0, w1, m, acts, k, rm) => w1.map((x, i) => { if (x || !w0[i]) return rm ? rm[i] : null; const f = m(i); if (!f) return 'f'; let b = -1, bj = -1; f.forEach((v, j) => { if (j !== k && v > b) { b = v; bj = j; } }); return bj < 0 ? 'f' : KINDC(acts[bj]); });
  const mass = (w, ub) => w.reduce((a, x, i) => a + x * COMBOS(HANDS[i]) * (ub ? ub[i] : 1), 0);
  // action shares the range implies at a node, to compare with the solver's own (the data check)
  const implied = (w, ub, m, n) => { const t = new Array(n).fill(0); let all = 0; w.forEach((x, i) => { const f = m(i); if (!x || !f) return; const s = f.reduce((a, b) => a + b, 0) || 1, c = x * COMBOS(HANDS[i]) * ub[i]; f.forEach((v, k) => t[k] += c * v / s); all += c; }); return t.map(x => all ? x / all * 100 : 0); };
  const groups = (w, ub, gr) => { const t = [0, 0, 0, 0]; let all = 0; w.forEach((x, i) => { const c = x * COMBOS(HANDS[i]) * ub[i]; t[gr[i]] += c; all += c; }); return t.map(x => all ? x / all * 100 : 0); };
  // 3-bet pots are off until they are re-solved (doc 28: cash 60/100bb trees have no 5-bet all-in, so the opener's call vs a 3-bet is likely off); set true to bring them back
  const SHOW_3BP = false;
  const MIN_CALL = 0.03;   // the caller must keep at least 3% of all hands

  // ---------- one hand: every number on screen comes from here (tools/test/lab_check.js runs it on every spot and flop) ----------
  // returns null when the line cannot be shown exactly on this board
  function build(cash, sp, st, board, me) {
    const oop = sp.oop, ip = sp.ip, op = sp.opener, other = op === oop ? ip : oop, three = sp.kind === '3bp';
    if (three && !SHOW_3BP) return null;
    me = me === oop || me === ip ? me : ip; const opp = me === oop ? ip : oop;
    // preflop: open, then call or 3-bet, then (3-bet pot) the opener calls
    const rfi = findPre(cash, st, op, []); if (!rfi) return null;
    const ra = rfi.acts.findIndex(a => /^Raise/.test(a)); if (ra < 0) return null;
    const vo = findPre(cash, st, other, [op + ':' + rfi.acts[ra]]); if (!vo) return null;
    const da = vo.acts.findIndex(a => three ? /^3-bet/.test(a) : /^Call/.test(a)); if (da < 0) return null;
    const one = HANDS.map(() => 1), W = { [op]: narrow(one, i => mixOf(rfi, i), ra) }, RM = { [op]: why(one, W[op], i => mixOf(rfi, i), rfi.acts, ra, null) };
    const before = W[other] = one; let caller = other, cstep = { sp: vo, k: da }, cbefore = before;
    W[other] = narrow(one, i => mixOf(vo, i), da); RM[other] = why(one, W[other], i => mixOf(vo, i), vo.acts, da, null);
    const pre = [[op, rfi.acts[ra]], [other, vo.acts[da]]];
    if (three) {
      const v3 = findPre(cash, st, op, [op + ':' + rfi.acts[ra], other + ':' + vo.acts[da]]); if (!v3) return null;
      const ca = v3.acts.findIndex(a => /^Call/.test(a)); if (ca < 0) return null;
      cbefore = W[op]; W[op] = narrow(W[op], i => mixOf(v3, i), ca); RM[op] = why(cbefore, W[op], i => mixOf(v3, i), v3.acts, ca, RM[op]); caller = op; cstep = { sp: v3, k: ca }; pre.push([op, v3.acts[ca]]);
    }
    // a caller who keeps almost nothing (e.g. 100bb CO cold-calls a UTG open 1%) leaves an empty grid: such spots are not shown
    if (mass(W[caller]) / 1326 < MIN_CALL) return null;
    // Q1 (pick the grid): the opponent's real range and look-alikes from the same seat at the same stack: their call against other
    // openers, or (when they opened) the opens of other seats. Look-alikes differ by at least 4% of all hands, the nearest ones first
    const rfiW = o => { const r = findPre(cash, st, o, []); if (!r) return null; const k = r.acts.findIndex(a => /^Raise/.test(a)); return k < 0 ? null : { w: narrow(one, i => mixOf(r, i), k), r, k }; };
    const callW = (o, c) => { const R = rfiW(o); if (!R) return null; const v = findPre(cash, st, c, [o + ':' + R.r.acts[R.k]]); if (!v) return null; const k = v.acts.findIndex(a => /^Call/.test(a)); return k < 0 ? null : narrow(one, i => mixOf(v, i), k); };
    const size = w => mass(w) / 1326 * 100, oppOpens = opp === op, T = size(W[opp]);
    const alts = POS.filter(x => x !== op && (oppOpens ? x !== 'BB' : POS.indexOf(x) < POS.indexOf(opp))).map(x => ({ seat: x, w: oppOpens ? (rfiW(x) || {}).w : callW(x, opp) }))
      .filter(a => a.w).map(a => Object.assign(a, { size: size(a.w) })).filter(a => Math.abs(a.size - T) >= 4).sort((a, b) => Math.abs(a.size - T) - Math.abs(b.size - T)).slice(0, 2);
    if (!alts.length) return null;
    const pick = shuffle([{ seat: oppOpens ? opp : op, w: W[opp], size: T, real: true }, ...alts]);
    // Q2 (why is it out): a hand the caller held before the call and dropped, by folding or by raising (90%+ one way, so the answer is
    // clear). Raises that look weak (not AA-JJ, AK, AQs) and folds that look decent are asked first
    const cs0 = cstep.sp, outs = [];
    HANDS.forEach((h, i) => {
      if (!(cbefore[i] >= 0.5) || W[caller][i] >= 0.005) return;
      const f = mixOf(cs0, i), t = f.reduce((a, b) => a + b, 0) || 1, by = c => f.reduce((a, v, k) => a + (KINDC(cs0.acts[k]) === c ? v : 0), 0) / t * 100;
      const fo = by('f'), ra = by('r'), k = fo >= 90 ? 'f' : ra >= 90 ? 'r' : null; if (!k) return;
      const hi = RK.indexOf(h[1]) >= 8 || h.length === 2 || (h[2] === 's' && RK.indexOf(h[0]) >= 11);   // both cards T+, a pair, or suited A/K
      outs.push({ h, i, k, share: k === 'f' ? fo : ra, look: k === 'r' ? !/^(AA|KK|QQ|JJ|AKs|AKo|AQs)$/.test(h) : hi });
    });
    const has = k => outs.some(o => o.k === k), tidy = k => outs.some(o => o.k === k && o.look);
    let kinds = ['f', 'r'].filter(tidy); if (!kinds.length) kinds = ['f', 'r'].filter(has); if (!kinds.length) return null;   // a kind with a hand worth asking first
    const kind = kinds[Math.floor(Math.random() * kinds.length)], pool = outs.filter(o => o.k === kind), good = pool.filter(o => o.look);
    const q2 = (good.length ? good : pool)[Math.floor(Math.random() * (good.length || pool.length))];
    const pre0 = { me: W[me].slice(), opp: W[opp].slice(), meR: RM[me], oppR: RM[opp], caller, pre, pick, oppOpens, q2, open: rfi.tot[ra], call: vo.tot[da] };
    // the flop
    const fl = sp.boards[board]; if (!fl || !fl.root || !fl.Check) return null;
    const cs = board.match(/../g); if (cs[0][1] === cs[1][1] && cs[1][1] === cs[2][1]) return null;   // monotone: flushes depend on suits
    const br = cs.map(c => RK.indexOf(c[0])), ub = HANDS.map(h => alive(h, cs)), gr = HANDS.map(h => group(h, br));
    const nm = n => i => n.h[HANDS[i]] || null;
    const chk = fl.root.a.indexOf('Check'); if (chk < 0) return null;
    const bets = fl.Check.a.map((a, k) => [a, k]).filter(([a]) => /^Bet/.test(a)).sort((x, y) => fl.Check.f[y[1]] - fl.Check.f[x[1]]); if (!bets.length) return null;
    const [bet, bk] = bets[0], node = fl['Check/' + bet]; if (!node) return null;
    const call = node.a.indexOf('Call'); if (call < 0) return null;
    const reach = fl.root.f[chk] / 100 * fl.Check.f[bk] / 100 * node.f[call] / 100;
    if (reach < 0.05) return null;
    // the data check: shares implied by our ranges vs the solver's, at all three nodes
    const wo0 = W[oop], wi0 = W[ip];
    const errs = [[implied(wo0, ub, nm(fl.root), fl.root.a.length), fl.root.f]];
    const wo1 = narrow(wo0, nm(fl.root), chk); errs.push([implied(wi0, ub, nm(fl.Check), fl.Check.a.length), fl.Check.f]);
    const wi1 = narrow(wi0, nm(fl.Check), bk); errs.push([implied(wo1, ub, nm(node), node.a.length), node.f]);
    const wo2 = narrow(wo1, nm(node), call);
    const ro0 = RM[oop], ri0 = RM[ip], ro1 = why(wo0, wo1, nm(fl.root), fl.root.a, chk, ro0), ri1 = why(wi0, wi1, nm(fl.Check), fl.Check.a, bk, ri0), ro2 = why(wo1, wo2, nm(node), node.a, call, ro1);
    const err = Math.max(...errs.map(([a, b]) => Math.max(...a.map((x, k) => Math.abs(x - b[k])))));
    if (err > 5) return null;
    const side = (o, i) => ({ [oop]: o, [ip]: i });
    const R = [side(ro0, ri0), side(ro1, ri1), side(ro2, ri1)];
    const flop = [side(wo0, wi0), side(wo1, wi1), side(wo2, wi1)].map((s, n) => ({ me: s[me], opp: s[opp], meR: R[n][me], oppR: R[n][opp], meG: groups(s[me], ub, gr), oppG: groups(s[opp], ub, gr) }));
    return { spot: sp.spot, st, kind: sp.kind, oop, ip, me, opp, board, bet, betF: fl.Check.f[bk], chkF: fl.root.f[chk], node: { a: node.a, f: node.f }, reach, err, ub, gr, pre0, flop };
  }
  // the four questions (12-24: each one is answered by reading the grid on screen); answers follow from build()'s numbers by fixed rules
  const r0 = x => Math.round(x);
  const top2 = g => g[0] + g[1];
  // answer bands: the value sits at least 4 points from every edge (so the grid can settle it), a random band set among those that fit
  const BANDS = [[10, 25], [15, 30], [20, 40], [30, 50], [40, 60], [50, 70], [60, 80]];
  function bandQ(v) {
    let ok = BANDS.filter(([a, b]) => Math.abs(v - a) >= 4 && Math.abs(v - b) >= 4); if (!ok.length) return null;
    const near = ok.filter(([a, b]) => Math.min(Math.abs(v - a), Math.abs(v - b)) <= 15); if (near.length) ok = near;   // an edge close enough that the grid has to be read
    const at = ([a, b]) => v < a ? 0 : v < b ? 1 : 2, by = [0, 1, 2].map(k => ok.filter(x => at(x) === k)).filter(l => l.length);   // a random answer first, so no band is the usual one
    const l = by[Math.floor(Math.random() * by.length)], [a, b] = l[Math.floor(Math.random() * l.length)];
    return { o: [`Under ${a}%`, `${a}–${b}%`, `Over ${b}%`], a: v < a ? 0 : v < b ? 1 : 2, cut: [a, b] };
  }
  function questions(H) {
    const Name = p => p === H.me ? 'You' : ON(p), her = p => p === H.me ? 'your' : 'their', P = H.pre0, c = P.caller, o = ON(H.opp), f = H.flop;
    const L3 = 'ABC'.slice(0, P.pick.length).split('');
    const lab = x => P.oppOpens ? `${x.seat} open` : `vs ${x.seat} open`;
    const q1 = { q: `Which grid is ${o}'s ${P.oppOpens ? 'opening' : 'calling'} range?`, o: L3, a: P.pick.findIndex(x => x.real), pick: true,
      why: P.pick.map((x, k) => `${L3[k]}: ${lab(x)}, ${r0(x.size)}% of hands.`).join(' ') + (P.oppOpens ? ' Later seats open wider.' : ' Against a later open the call is wider.') };
    const Q2 = P.q2, act = Q2.k === 'f' ? (c === H.me ? 'fold' : 'folds') : (c === H.me ? 'raise' : 'raises');
    const q2 = { q: `Why is ${Q2.h} not in ${c === H.me ? 'your' : o + "'s"} calling range?`, o: ['Folds it', 'Raises it'], a: Q2.k === 'f' ? 0 : 1, hand: Q2.h,
      why: `${Name(c)} ${act} ${Q2.h} ${r0(Q2.share)}% of the time. Blue = hands that left by raising.` };
    const v3 = top2(f[0].oppG), b3 = bandQ(v3);
    const q3 = b3 && { q: `About how much of ${o}'s range is top pair or better?`, o: b3.o, a: b3.a, cut: b3.cut, val: v3,
      why: `${r0(v3)}%. Count by combos: a pair has 6, a suited hand 4, an offsuit hand 12.` };
    const callerOpp = H.opp === H.oop, v4 = callerOpp ? f[2].oppG[3] : top2(f[2].oppG), was = callerOpp ? f[1].oppG[3] : top2(f[0].oppG), b4 = bandQ(v4);
    const q4 = b4 && { q: callerOpp ? `${o} called. About how much of ${her(H.opp)} range is no pair now?` : `${o} bet. About how much of ${her(H.opp)} betting range is top pair or better?`,
      o: b4.o, a: b4.a, cut: b4.cut, val: v4, why: `${r0(v4)}% (${r0(was)}% before ${callerOpp ? 'the call' : 'the bet'}).` };
    return q3 && q4 ? [q1, q2, q3, q4] : null;
  }

  // ---------- screen ----------
  const IN_C = '#E0673A';   // preflop: in the range
  // hands no longer in the range, by how they left (cool colours, apart from the warm in-range ones)
  const RAISE_C = '#3F63B5';   // hands that left by raising (e.g. AA after the BB only calls); folded / checked hands are simply empty
  const bcard = c => `<div class="bcard${/[hd]/.test(c[1]) ? ' r' : ''}"><b>${c[0] === 'T' ? '10' : c[0]}</b><i>${SYM[c[1]]}</i></div>`;
  const pretty = b => b.match(/../g).map(c => (c[0] === 'T' ? '10' : c[0]) + SYM[c[1]]).join(' ');
  const amt = a => a.split(' ')[1];
  // the five states: before anyone acts, after preflop, flop, after the bet, after the call
  function state(n) {
    const H = L.H, one = HANDS.map(() => 1);
    if (n === 0) return { me: one, opp: one };
    if (n === 1) return { me: H.pre0.me, opp: H.pre0.opp, meR: H.pre0.meR, oppR: H.pre0.oppR };
    return H.flop[n - 2];
  }
  const SHOW = [1, 1, 2, 4];   // the state each question shows: after preflop (pick, why out), the flop, after check / bet / call
  // a cell: in-range hands fill from the bottom by the share still in (colour = hand group on the flop); hands that left show how they left
  // a cell: solid = mostly in (50%+), half = sometimes (5-50%), empty = gone; blue = left by raising (hidden while question 2 asks why).
  // Every cell shows its hand; once answered, a hand partly in shows its %. On a two-tone flop a suited hand that can make the flush draw
  // carries the suit (cards only: the solver keeps one number per hand for all suits)
  const colOf = (S, i) => S.meG ? C3[g3(L.H.gr[i])] : IN_C;
  const raised = (S, side, i) => { const rm = S[side + 'R']; return !(S[side][i] >= 0.05) && !!rm && rm[i] === 'r'; };
  const fdSuit = () => { const cs = L.H.board.match(/../g), n = {}; cs.forEach(c => n[c[1]] = (n[c[1]] || 0) + 1); return Object.keys(n).find(k => n[k] === 2) || null; };
  const canFd = (h, su, bd) => su && h[2] === 's' && !bd.includes(h[0] + su) && !bd.includes(h[1] + su);
  function cell(S, side, i, o) {
    const h = HANDS[i], x = S[side][i], on = x >= 0.05, r = !o.hideR && raised(S, side, i), n = Math.round(x * 100);
    const lv = r ? 'full' : !on ? 'none' : x >= 0.5 ? 'full' : 'half', fd = o.fd && on && canFd(h, o.fd, o.bd);
    return `<div data-h="${h}" class="${o.mark === h ? 'mk ' : ''}${lv}${r ? ' rz' : ''}${S.meG && on && g3(L.H.gr[i]) === 0 && x >= 0.5 ? ' dk' : ''}" style="--bg:${r ? RAISE_C : colOf(S, i)}">${fd ? `<i class="fdm">${SYM[o.fd]}</i>` : ''}<b>${h}</b>${o.pct && on && n < 100 ? `<small>${n}%</small>` : ''}</div>`;
  }
  const grid = (S, side, o = {}) => `<div class="rlG rlS${o.mini ? ' mini' : ''}">${HANDS.map((h, i) => cell(S, side, i, o)).join('')}</div>`;
  function legend(S, side, o) {
    const k = S.meG ? G3.map((t, j) => [C3[j], t]) : [[IN_C, 'In']];
    if (!o.hideR && HANDS.some((h, i) => raised(S, side, i))) k.push([RAISE_C, 'Raised instead']);
    return `<div class="rlLeg">${k.map(([c, t]) => `<span style="--k:${c}">${t}</span>`).join('')}<span class="half" style="--k:#8A8478">Sometimes</span>${o.fd ? `<span class="fdl">${SYM[o.fd]} = can make a flush draw · tap a hand for suits</span>` : ''}</div>`;
  }
  // the side each grid question is about first (the other one is one tap away): question 2 = the caller, then the opponent
  const askSide = i => i === 1 ? (L.H.pre0.caller === L.H.me ? 'me' : 'opp') : 'opp';
  function pane(side, S, i, done) {
    const me = side === 'me', grp = !!S.meG, pct = mass(S[side], grp ? L.H.ub : null) / (grp ? 1176 : 1326) * 100, flop = i >= 2;
    const o = { pct: done, hideR: i === 1 && !done, mark: i === 1 && side === askSide(1) ? L.qs[1].hand : me ? L.mark : null, fd: flop ? fdSuit() : null, bd: L.H.board.match(/../g) };
    const tab = sd => `<button class="rlTab ${sd}${sd === side ? ' on' : ''}" data-t="${sd}">${sd === 'me' ? 'Your range' : `${ON(L.H.opp)}'s range`}</button>`;
    return `<div class="rlTabs">${tab('opp')}${tab('me')}</div>
      <div class="rlCard one ${side}"><small class="rlSub"><span>${me ? `As ${ON(L.H.opp)} sees you` : `${ON(L.H.opp)} · ${L.H.opp}`} · ${Math.round(pct)}% of hands</span></small>
      ${grid(S, side, o)}${legend(S, side, o)}</div>`;
  }
  // question 1: the grids to pick from (no names, no %); after the answer each says what it is
  function pickRow(Q, done) {
    const P = L.H.pre0, lab = x => P.oppOpens ? `${x.seat} open` : `vs ${x.seat} open`;
    return `<div class="rlPick">${P.pick.map((x, k) => `<div class="rlCard pk${done ? (k === Q.a ? ' ok' : k === L.ans ? ' no' : '') : ''}" data-k="${k}"><b class="l">${Q.o[k]}</b>${grid({ g: x.w }, 'g', { mini: 1 })}${done ? `<small>${lab(x)}</small>` : ''}</div>`).join('')}</div>`;
  }
  function say(i) {
    const H = L.H, P = H.pre0.pre, nm = p => p === H.me ? 'You' : ON(p) + ` (${p})`, v = (p, a) => { const w = a.split(' ')[0].toLowerCase(); return `${nm(p)} ${p === H.me ? w : w + 's'}${a.split(' ')[1] ? ' ' + a.split(' ')[1] + 'bb' : ''}`; };
    const pre = P.map(([p, a], k) => v(p, k ? a : a.replace(/^Raise/, 'Open'))).join(', ').replace(/, You /g, ', you ') + '.';
    if (i <= 1) return pre;
    if (i === 2) return `The flop: ${pretty(H.board)}`;
    return `${v(H.oop, 'Check')}, ${v(H.ip, H.bet)}, ${v(H.oop, 'Call').replace(/^You /, 'you ')}.`.replace(/, You /, ', you ');
  }
  // a tapped hand on the flop: its combos one by one (blocked by the board, or what it makes; the draw comes from the cards)
  function suits(h) {
    const H = L.H, bd = H.board.match(/../g), su = fdSuit(), g = H.gr[HANDS.indexOf(h)], cs = [];
    for (const x of SU) for (const y of SU) { if (h.length === 2 ? x >= y : h[2] === 's' ? x !== y : x === y) continue; const a = h[0] + x, b = h[1] + y, bl = bd.find(c => c === a || c === b);
      cs.push(`<div class="${bl ? 'bl' : ''}"><span>${pretty(a + b)}</span>${bl ? `<s>Not possible: ${pretty(bl)} is on the board</s>` : `<span>${h.length === 2 && g === 1 && !bd.some(c => c[0] === h[0]) ? 'Overpair' : G4[g]}${su && x === su && y === su ? ' <em>+ flush draw</em>' : ''}</span>`}</div>`); }
    const z = document.createElement('div'); z.id = 'rlZoom';
    z.innerHTML = `<div class="sheetBox rlPop"><div class="rlZh"><b>${h} on ${pretty(H.board)}</b><button class="icon" aria-label="Close">✕</button></div><div class="rlCombos${cs.length > 6 ? ' two' : ''}">${cs.join('')}</div>
      <p>One solver number covers every suit of ${h}, so the grid shows one % for all of them. What each combo makes and the blocked ones come from the cards.</p></div>`;
    $('#place').appendChild(z); sfx('tap');
    z.onclick = e => { if (e.target === z || e.target.closest('.icon')) { sfx('tap'); z.remove(); } };
  }
  function draw() {
    const H = L.H, i = L.i, Q = L.qs[i], done = L.ans != null, S = state(SHOW[i]);
    $('#lbTop').innerHTML = `<button class="rlSpot" id="rlSpotB"><span class="rlMax">6-max</span><b>Cash ${H.st}bb · ${H.kind === '3bp' ? '3-bet pot' : 'raised pot'}</b><em>Change ▾</em></button>`;
    if (L.shown !== i) { L.shown = i; play(i); }   // a new step plays its moves on the felt; redraws keep the felt as it is
    if (L.tabFor !== i) { L.tabFor = i; L.tab = askSide(i); }
    $('#rlRest').innerHTML = `      <div class="rlSteps">${[0, 1, 2, 3].map(k => `<i class="${k < i || (k === i && done) ? 'on' : k === i ? 'now' : ''}"></i>`).join('')}</div>
      <div class="rlSay">${say(i)}</div>
      ${Q.pick ? pickRow(Q, done) : pane(L.tab, S, i, done)}
      <div class="rlQ"><p>${Q.q}</p><div class="tActs">${Q.o.map((o, k) => `<button class="act${done ? (k === Q.a ? ' ans' : k === L.ans ? ' miss' : '') : ''}" data-k="${k}" ${done ? 'disabled' : ''}>${o}</button>`).join('')}</div>
        ${done ? `<div class="rlWhy"><b class="${L.ans === Q.a ? '' : 'no'}">${L.ans === Q.a ? 'Right.' : 'Not quite.'}</b> ${Q.why}</div><button class="pill hot" id="rlNext">${i < 3 ? 'Next' : 'New hand'}</button>` : ''}</div>`;
    $('#rlSpotB').onclick = () => { sfx('tap'); picker(); };
    $$('#lab .rlQ .act').forEach(b => b.onclick = () => answer(+b.dataset.k));
    $$('#lab .rlPick .pk').forEach(c => c.onclick = () => answer(+c.dataset.k));
    $$('#lab .rlTab').forEach(t => t.onclick = () => { if (t.dataset.t === L.tab) return; sfx('tap'); L.tab = t.dataset.t; draw(); });
    if (i >= 2) $$('#lab .rlCard.one .rlG div').forEach(c => c.onclick = () => suits(c.dataset.h));
    const nx = $('#rlNext'); if (nx) nx.onclick = () => { sfx('tap'); if (L.i < 3) { L.i++; L.ans = null; draw(); } else newHand(); };
  }
  // ---------- the moves on the felt (user 12-24: show the betting, not only a sentence): chips go out seat by seat, the pot grows, the flop turns ----------
  // money: each player's chips in front this street; the pot pill counts everything in the middle and in front
  function moves(i) {
    const H = L.H, ev = [];
    // preflop goes round the table from UTG: everyone but the two players folds in turn (user 12-24: show who is out)
    if (i === 0) {
      const pre = H.pre0.pre.map(([p, a], k) => ({ p, w: k ? a.split(' ')[0] : 'Open', to: +a.split(' ')[1] })), first = new Set();
      POS.forEach(p => { const e = pre.find(x => x.p === p); if (e) { first.add(e); ev.push(e); } else ev.push({ p, w: 'Fold' }); });
      pre.forEach(e => { if (!first.has(e)) ev.push(e); });
    }
    if (i === 2) ev.push({ sweep: 1 }, { flop: 1 });
    if (i === 3) ev.push({ p: H.oop, w: 'Check' }, { p: H.ip, w: 'Bet', to: +H.bet.split(' ')[1] }, { p: H.oop, w: 'Call', to: +H.bet.split(' ')[1] });
    return ev;
  }
  function apply(T, e) {
    if (e.sweep) { T.front = {}; T.bub = {}; T.last = null; return; }
    if (e.flop) { T.flop = true; return; }
    if (e.w === 'Fold') { T.out = Object.assign({}, T.out, { [e.p]: 1 }); T.last = e.p; return; }
    T.bub = Object.assign({}, T.bub, { [e.p]: e.w + (e.to ? ' ' + e.to : '') }); T.last = e.p;
    if (e.to) { T.pot += e.to - (T.front[e.p] || 0); T.front = Object.assign({}, T.front, { [e.p]: e.to }); }
  }
  // the felt at the start of step i (blinds posted), or after it
  function feltAt(i, after) {
    const H = L.H, T = { pot: 1.5, front: {}, bub: {}, out: {}, flop: false, last: null };
    ['SB', 'BB'].forEach(p => { if (p === H.oop || p === H.ip) T.front[p] = p === 'SB' ? 0.5 : 1; });
    for (let k = 0; k < i + (after ? 1 : 0); k++) { T.bub = {}; T.last = null; moves(k).forEach(e => apply(T, e)); }
    if (!after) { T.bub = {}; T.last = null; }
    return T;
  }
  function paintFelt(T, anim) {
    const H = L.H, bd = $('#rlBoard'); if (!bd) return;
    const flopNow = T.flop && !bd.querySelector('.bcard:not(.back)');
    if (flopNow || !T.flop) bd.innerHTML = T.flop ? H.board.match(/../g).map((c, k) => bcard(c).replace('class="bcard', `style="animation-delay:${anim ? k * .18 : 0}s" class="bcard`)).join('') : '<div class="bcard back"></div><div class="bcard back"></div><div class="bcard back"></div>';
    [[H.opp, '#rlBubO', '#rlBetO'], [H.me, '#rlBubM', '#rlBetM']].forEach(([p, b, c]) => {
      const e = $(b), t = T.bub[p] || ''; e.textContent = t.toUpperCase(); e.classList.toggle('hidden', !t); if (anim && T.last === p) { e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; }
      const m = T.front[p], ch = $(c); ch.innerHTML = m ? `<div class="stk">${chipStack(m >= 10 ? 3 : 2)}</div>` : ''; ch.className = 'bet rlBet' + (anim && T.last === p && m ? ' in' : '');
    });
    $('#rlPot').textContent = `Pot ${+T.pot.toFixed(1)}bb`;
    $$('#lab .rlMini').forEach(m => { const p = m.dataset.p; m.classList.toggle('out', !!T.out[p]); m.classList.toggle('pop', !!(anim && T.last === p)); });
  }
  // play step i: one move every 0.65 s; a tap on the felt jumps to the end
  function play(i) {
    (L.tm || []).forEach(clearTimeout); L.tm = [];
    const T = feltAt(i, false); paintFelt(T, false);
    const ev = moves(i), end = () => { (L.tm || []).forEach(clearTimeout); L.tm = []; paintFelt(feltAt(i, true), false); };
    let t = 350;   // a fold takes 0.3 s, a bet or a card 0.65 s
    ev.forEach(e => { L.tm.push(setTimeout(() => { apply(T, e); paintFelt(T, true); if (e.w !== 'Fold') sfx(e.flop ? 'flip' : e.w === 'Check' ? 'tap' : e.w === 'Call' ? 'call' : 'raise'); }, t)); t += e.w === 'Fold' ? 300 : 650; });
    const f = $('.rlFelt'); if (f) f.onclick = () => { if (L.tm.length) { sfx('tap'); end(); } };
  }
  // the six seats clockwise in table order (user 12-24): seats after the opponent up to you sit on the top rail (left to right),
  // seats after you up to the opponent on the bottom rail (right to left, so the ring reads clockwise)
  function ring(opp, me) {
    const at = k => POS[(k + 6) % 6], o = POS.indexOf(opp), m = POS.indexOf(me), top = [], bot = [];
    for (let k = o + 1; at(k) !== me; k++) top.push(at(k));
    for (let k = m + 1; at(k) !== opp; k++) bot.push(at(k));
    return { top, bot };
  }
  // the felt with the two fruits (the opponent's regular, your peach): built once per hand, the board and the speech bubbles change per step
  function felt() {
    const H = L.H;
    $('#lbMain').innerHTML = `<div class="rlFelt"><div class="rlSeat opp"><canvas id="rlOppRv"></canvas><span>${ON(H.opp)} · ${H.opp}${H.opp === 'BTN' ? '<b class="rlD">D</b>' : ''}</span><i class="rlBub hidden" id="rlBubO"></i></div>
      <div class="rlBoard" id="rlBoard"></div><i class="rlPot" id="rlPot"></i>${(R => [['t', R.top], ['b', R.bot.slice().reverse()]].map(([c, ps]) => ps.length ? `<div class="rlMinis ${c}">${ps.map(p => `<i class="rlMini" data-p="${p}">${p}${p === 'BTN' ? '<b class="rlD">D</b>' : ''}</i>`).join('')}</div>` : '').join(''))(ring(H.opp, H.me))}<div class="bet rlBet" id="rlBetO"></div><div class="bet rlBet" id="rlBetM"></div><div class="rlSeat me"><canvas id="rlMeRv"></canvas><span>You · ${H.me}${H.me === 'BTN' ? '<b class="rlD">D</b>' : ''}</span><i class="rlBub hidden" id="rlBubM"></i></div></div><div id="rlRest"></div>`;
    (L.rv || []).forEach(r => r && r.cleanup()); const k = L.rv = [];
    [['#rlOppRv', OPP[H.opp]], ['#rlMeRv', 'F_Hero', 'State Machine 1', true]].forEach(([sel, ab, sm, bind], n) =>
      makeRive($(sel), ab, sm, bind).then(r => { if (!r) return; if (L.rv !== k) return r.cleanup(); k[n] = r; }));
  }
  function answer(k) {
    if (L.ans != null) return;
    const Q = L.qs[L.i]; L.ans = k; sfx(k === Q.a ? 'good' : 'bad');
    draw();
    const [ro, rm] = L.rv || [];
    fire(ro, k === Q.a ? 'shrug' : 'smug'); fire(rm, k === Q.a ? 'correct' : 'wrong');
  }
  // stack and pot (the seats come at random)
  function picker() {
    const stacks = [...new Set(Object.values(L.idx).map(v => v.st))].sort((x, y) => y - x);
    const z = document.createElement('div'); z.id = 'rlZoom';
    z.innerHTML = `<div class="sheetBox"><div class="rlZh"><b>Table</b><button class="icon" aria-label="Close">✕</button></div><p class="rlZs">6-max cash. The seats change every hand.</p>
      <b class="rlLab">Stack</b><div class="rlChips">${stacks.map(x => `<button data-st="${x}" class="${x === L.st ? 'on' : ''}">${x}bb</button>`).join('')}</div>
      <b class="rlLab">Pot</b><div class="rlChips">${[['srp', 'Open + call'], ['3bp', '3-bet pot']].filter(([k]) => SHOW_3BP || k !== '3bp').map(([k, t]) => `<button data-pk="${k}" class="${k === L.kind ? 'on' : ''}">${t}</button>`).join('')}</div>
      <button class="pill hot" id="rlGo">Deal</button></div>`;
    $('#place').appendChild(z);
    z.onclick = e => { if (e.target === z || e.target.closest('.icon')) { sfx('tap'); z.remove(); } };
    $$('#rlZoom .rlChips button').forEach(b => b.onclick = () => { sfx('tap'); if (b.dataset.st) L.st = +b.dataset.st; else L.kind = b.dataset.pk; $$('#rlZoom .rlChips button').forEach(x => x.classList.toggle('on', x.dataset.st ? +x.dataset.st === L.st : x.dataset.pk === L.kind)); });
    $('#rlGo').onclick = () => { z.remove(); newHand(); };
  }
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // a hand that can be shown exactly: random seats and flop at this stack and pot (or the table's own spot and flop)
  async function newHand(ctx) {
    sfx('flip');
    const cash = await loadData('cash');
    const names = ctx ? [ctx.spot] : shuffle(Object.keys(L.idx).filter(k => L.idx[k].st === L.st && k.endsWith('_' + L.kind)));
    for (const n of names) {
      const sp = await loadData('flop/' + n), st = L.idx[n].st, bs = shuffle(Object.keys(sp.boards));
      if (ctx && ctx.board) bs.unshift(ctx.board);
      for (const b of bs) { const H = build(cash, sp, st, b, ctx && ctx.me), qs = H && questions(H); if (qs) { Object.assign(L, { H, qs, i: 0, ans: null, st, kind: sp.kind, mark: ctx ? ctx.mark : null }); L.shown = -1; felt(); return draw(); } }
    }
    $('#lbMain').innerHTML = '<p class="fqSub">No hand here can be shown exactly yet. Try another stack.</p>';
  }
  async function open(from = 'home', ctx) {
    L = L || { st: 100, kind: 'srp' };
    $('#place .topbar .icon').dataset.go = from;
    $$('.screen').forEach(s => s.classList.toggle('hidden', s.id !== 'place')); current = 'place'; window.PLACE_KIND = 'lab';
    window.BC_STORY && BC_STORY.clearPlace();
    $('#plTitle').textContent = 'Range Lab';
    if (window.BC_STORY && BC_STORY.placeBg) BC_STORY.placeBg('LabBG', null, 'labBg');   // the v2 lab room (telescope, range screens)
    $('#plBody').innerHTML = '<div id="lab"><div id="lbTop"></div><div id="lbMain"><p class="fqSub">Loading…</p></div></div>';
    (L.rv || []).forEach(r => r && r.cleanup()); L.rv = null;
    L.idx = await loadData('flop/index');
    if (!SHOW_3BP) L.kind = 'srp';
    if (ctx && L.idx[ctx.spot] && (SHOW_3BP || !/3bp$/.test(ctx.spot))) { L.st = L.idx[ctx.spot].st; L.kind = /3bp$/.test(ctx.spot) ? '3bp' : 'srp'; return newHand(ctx); }
    newHand();
  }

  // ---------- links from the tables: the same spot (and flop), you in your seat, your hand outlined ----------
  async function forPre(sp, h) {
    const idx = await loadData('flop/index'), nf = sp.line.filter(x => !/:Fold$/.test(x)), key = (a, b, k) => `${sp.st}bb_${a}_${b}_${k}`;
    const has = k => idx[k] ? k : null;
    if (!nf.length) { const k = has(key(sp.hero, 'BB', 'srp')) || Object.keys(idx).find(x => x.startsWith(`${sp.st}bb_${sp.hero}_`)); return k ? { spot: k, me: sp.hero, mark: h } : null; }
    const [p1, a1] = nf[0].split(':');
    if (nf.length === 1 && /^Raise/.test(a1)) { const k = has(key(p1, sp.hero, 'srp')) || has(key(p1, sp.hero, '3bp')); return k ? { spot: k, me: sp.hero, mark: h } : null; }
    if (nf.length === 2 && p1 === sp.hero && /^3-bet/.test(nf[1].split(':')[1])) { const k = has(key(sp.hero, nf[1].split(':')[0], '3bp')); return k ? { spot: k, me: sp.hero, mark: h } : null; }
    return null;
  }
  const forFlop = q => ({ spot: q.sp.spot, board: q.b, me: q.s.hero, mark: q.h });
  // Academy explanations: what two hole cards make on a flop (index into FLOP_T)
  const kind = (cards, board) => flopType(cid(cards[0]), cid(cards[1]), board.map(cid));
  window.BC_LAB = { open, forPre, forFlop, kind, FLOP_T, build, questions, ring };
})();
