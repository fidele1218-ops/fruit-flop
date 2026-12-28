// Fruit Cup: a whole six-player tournament (you + five fruits), winner takes the cup, no ICM. Rules, side pots, blinds, the fruits' play and a
// referee. Plain JSON state, no screen code; runs in the browser and in node (tools/test/cup_check.js).
// Chips are whole numbers. Everyone starts with 40 big blinds of level 1; the big blind also posts the ante (one big blind, dead money).
// The fruits: preflop with 3+ players = solver (data/tourney.json, nearest stack); heads-up and any pot with two players after the flop = The Tower's
// network (lib/duel.js + lib/tower_net.js); 3+ players after the flop = a simple rule player. No fruit ever sees anyone else's cards.
(function (root) {
  'use strict';
  const POS = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'], R = 'AKQJT98765432';
  const START = 4000, EVERY = 8;                       // starting chips (40bb at level 1), hands per level
  const LEVELS = [100, 150, 200, 300, 400, 500, 600, 800, 1000, 1200, 1500, 2000, 2500, 3000, 4000, 5000, 6000, 8000, 10000, 12000, 15000, 20000];
  const DEPTHS = [4, 5, 6, 7, 8, 10, 15, 20, 25, 40];  // stacks the tourney data was solved at (bb)
  const VERB = /^(Fold|Check|Limp|Call|Raise|3-bet|4-bet|5-bet|All-in)/;
  const bbOf = G => LEVELS[Math.min(LEVELS.length - 1, Math.floor(G.handNo / EVERY))];
  // hand index in the 13x13 grid (same order as app.js HANDS); card = rank*4+suit, rank 12 = ace
  const handIdx = ([a, b]) => { let x = 12 - (a >> 2), y = 12 - (b >> 2); if (x > y) [x, y] = [y, x]; return x === y ? x * 13 + x : (a & 3) === (b & 3) ? x * 13 + y : y * 13 + x; };
  const handName = c => { const i = handIdx(c), x = Math.floor(i / 13), y = i % 13; return x === y ? R[x] + R[x] : x < y ? R[x] + R[y] + 's' : R[y] + R[x] + 'o'; };

  // ---------- solver data ----------
  // key = depth + the line with sizes left out ('UTG:Fold|HJ:Raise|CO:3-bet'); 'Call all-in' counts as Call
  const verb = a => (a.match(VERB) || [a])[0];
  function indexSpots(spots) {
    const m = new Map();
    for (const s of spots) m.set(s.st + '|' + s.line.map(x => { const [p, a] = x.split(':'); return p + ':' + verb(a); }).join('|') + '|' + s.hero, s);
    return m;
  }
  const nearestDepth = bb => DEPTHS.reduce((a, d) => Math.abs(Math.log(d / bb)) < Math.abs(Math.log(a / bb)) ? d : a, DEPTHS[0]);
  // the solver spot for whoever acts now (only with 3+ players and before the flop), with depth = that player's effective stack
  function spotFor(G) {
    const H = G.hand;
    if (!G.data || H.street || H.alive.length < 3) return null;
    const s = H.turn, others = H.alive.filter(x => x !== s && !H.folded[x]);
    const eff = Math.min(H.start[s], Math.max(...others.map(x => H.start[x]))) / H.bb;
    const st = Math.min(40, nearestDepth(eff)), miss = POS.slice(0, 6 - H.alive.length).map(p => p + ':Fold');
    return G.data.get(st + '|' + [...miss, ...H.line].join('|') + '|' + H.pos[s]) || null;
  }

  // ---------- the game ----------
  function newGame(names, rnd = Math.random) {
    const G = { seats: names.map((name, i) => ({ name, chips: START, place: 0 })), btn: Math.floor(rnd() * names.length), handNo: 0, total: START * names.length, out: [], hand: null, data: null };
    return G;
  }
  const alive = G => G.seats.map((s, i) => s.chips > 0 ? i : -1).filter(i => i >= 0);
  const nextOf = (list, s) => list[(list.indexOf(s) + 1) % list.length];
  const after = (n, s, f) => { for (let k = 1; k <= n; k++) { const x = (s + k) % n; if (f(x)) return x; } return -1; };

  function startHand(G, rnd = Math.random) {
    if (G.hand && !G.hand.over) throw Error('hand still running');
    const A = alive(G), n = G.seats.length;
    if (A.length < 2) throw Error('the cup is over');
    G.btn = after(n, G.btn, x => G.seats[x].chips > 0);
    const bb = bbOf(G), sb = bb / 2, deck = [...Array(52).keys()];
    for (let i = 0; i < 52; i++) { const k = i + Math.floor(rnd() * (52 - i)); [deck[i], deck[k]] = [deck[k], deck[i]]; }
    // seats in betting order (UTG first, BB last); heads-up the button is the small blind
    const order = []; let x = G.btn; for (let k = 0; k < A.length; k++) { x = after(n, x, y => G.seats[y].chips > 0); order.push(x); }
    // order now starts at the seat after the button: SB, BB, ... ; rotate so UTG comes first
    const sbSeat = A.length === 2 ? G.btn : order[0], bbSeat = A.length === 2 ? order[0] : order[1];
    const ring = []; x = bbSeat; for (let k = 0; k < A.length; k++) { x = after(n, x, y => G.seats[y].chips > 0); ring.push(x); }   // UTG .. BB
    const pos = {}; ring.forEach((s, i) => pos[s] = A.length === 2 ? (s === G.btn ? 'SB' : 'BB') : POS[6 - A.length + i]);
    const H = { no: G.handNo + 1, bb, sb, alive: ring, pos, btnSeat: G.btn, sbSeat, bbSeat, cards: {}, board: deck.slice(2 * A.length, 2 * A.length + 5),
      street: 0, bet: {}, put: {}, folded: {}, open: {}, pending: [], start: {}, dead: 0, cur: bb, full: bb, line: [], log: [], turn: -1, over: null,
      duel: { hist: [], raises: 0, aggr: -1, prev: -1, inc: 1 } };
    ring.forEach((s, i) => { H.cards[s] = [deck[2 * i], deck[2 * i + 1]]; H.bet[s] = 0; H.put[s] = 0; H.folded[s] = false; H.open[s] = true; H.start[s] = G.seats[s].chips; });
    G.hand = H;
    const pay = (s, c) => { c = Math.min(c, G.seats[s].chips); G.seats[s].chips -= c; H.bet[s] += c; H.put[s] += c; return c; };
    pay(sbSeat, sb); pay(bbSeat, bb);
    const ante = Math.min(bb, G.seats[bbSeat].chips); G.seats[bbSeat].chips -= ante; H.dead = ante;   // the big blind goes in before the ante
    H.ante = ante; H.post = Object.assign({}, H.put);
    ring.forEach(s => { if (G.seats[s].chips > 0) need(H, s); });
    H.turn = ring.find(s => has(H, s)) ?? -1;
    settle(G);
    referee(G);
    return H;
  }
  const live = H => H.alive.filter(s => !H.folded[s]);
  const has = (H, s) => H.pending.includes(s), need = (H, s) => { if (!has(H, s)) H.pending.push(s); };
  const canAct = (G, s) => !G.hand.folded[s] && G.seats[s].chips > 0;
  // what the player to act may do: toCall, the smallest and largest raise (this street's total), or no raise
  function limits(G) {
    const H = G.hand, s = H.turn, me = G.seats[s].chips, toCall = Math.max(0, H.cur - H.bet[s]);
    const others = live(H).filter(x => x !== s && G.seats[x].chips > 0);
    const allIn = H.bet[s] + me, can = H.open[s] && me > toCall && others.length > 0;
    return { toCall: Math.min(toCall, me), all: allIn, min: can ? Math.min(allIn, H.cur + H.full) : null, max: can ? allIn : null };
  }
  // one action: {kind: 'fold'|'check'|'call'|'raise', to: this street's total for a raise}, verb = name in the solver line (optional)
  function act(G, a, verbName) {
    const H = G.hand, s = H.turn, L = limits(G);
    if (H.over || s < 0) throw Error('nobody to act');
    if (a.kind === 'check' && L.toCall) a = { kind: 'call' };
    if (a.kind === 'fold' && !L.toCall) a = { kind: 'check' };
    if (a.kind === 'raise' && L.min == null) a = { kind: L.toCall ? 'call' : 'check' };
    let to = H.bet[s];
    if (a.kind === 'call') to = H.bet[s] + L.toCall;
    if (a.kind === 'raise') { to = Math.round(a.to); if (to >= L.all) to = L.all; else if (to < L.min) to = L.min; }
    const v = verbName || nameOf(G, a.kind, to, L);
    const prevCur = H.cur;
    if (a.kind === 'fold') H.folded[s] = true;
    else {
      const add = to - H.bet[s]; G.seats[s].chips -= add; H.bet[s] = to; H.put[s] += add;
      if (to > H.cur) {
        const inc = to - H.cur;
        H.cur = to;
        if (inc >= H.full) { H.full = inc; live(H).forEach(x => { if (x !== s) H.open[x] = true; }); }
        live(H).forEach(x => { if (x !== s && G.seats[x].chips > 0) need(H, x); });
      }
    }
    H.open[s] = false; H.pending = H.pending.filter(x => x !== s);
    H.log.push({ seat: s, street: H.street, kind: a.kind, to, all: G.seats[s].chips === 0 && a.kind !== 'fold' });
    if (!H.street) H.line.push(H.pos[s] + ':' + v);
    duelNote(G, s, a.kind, to, prevCur);
    advance(G);
    referee(G);
  }
  function nameOf(G, kind, to, L) {
    const H = G.hand;
    if (kind === 'fold') return 'Fold';
    if (kind === 'check') return 'Check';
    if (kind === 'raise' && to >= L.all) return 'All-in';
    if (kind === 'call') return !H.street && H.cur === H.bb && !H.line.some(x => /:(Raise|3-bet|4-bet|5-bet|All-in)/.test(x)) ? 'Limp' : 'Call';
    const n = H.line.filter(x => /:(Raise|3-bet|4-bet|5-bet|All-in)/.test(x)).length;
    return ['Raise', '3-bet', '4-bet', '5-bet'][Math.min(3, n)];
  }
  function advance(G) {
    const H = G.hand, L = live(H);
    if (L.length === 1) return finish(G);
    // next player who still has to act, clockwise from the last one
    if (H.pending.length) { const ring = H.alive; let x = H.turn; for (let k = 0; k < ring.length; k++) { x = nextOf(ring, x); if (has(H, x)) { H.turn = x; return; } } }
    // street over
    settle(G);
  }
  // starts the next street (or runs the cards out) when nobody has to act
  function settle(G) {
    const H = G.hand;
    while (!H.over && !H.pending.length) {
      if (live(H).length === 1) return finish(G);
      if (H.street === 3) return finish(G);
      H.street++; H.cur = 0; H.full = H.bb;
      H.alive.forEach(s => { H.bet[s] = 0; H.open[s] = true; });
      H.duel.prev = H.duel.aggr; H.duel.aggr = -1; H.duel.raises = 0; H.duel.inc = 1;
      const can = live(H).filter(s => G.seats[s].chips > 0);
      if (can.length >= 2) can.forEach(s => need(H, s));
      // after the flop the first seat after the button acts first (heads-up that is the big blind)
      const ring = H.alive, i0 = ring.indexOf(nextOf(ring, H.btnSeat) ?? ring[0]), seq = [...ring.slice(i0), ...ring.slice(0, i0)];
      H.turn = seq.find(s => has(H, s)) ?? -1;
    }
  }
  // pots: layers of what each player put in; folded chips stay in the pots they reached; the ante goes to the main pot
  function pots(H) {
    const L = live(H), lv = [...new Set(L.map(s => H.put[s]))].sort((a, b) => a - b), out = [];
    let prev = 0;
    for (const v of lv) {
      let amt = 0; for (const s of H.alive) amt += Math.max(0, Math.min(H.put[s], v) - prev);
      if (amt) out.push({ amt, who: L.filter(s => H.put[s] >= v) });
      prev = v;
    }
    // chips folded players put in above the top live level (cannot happen: a raise is always called or the raiser is live) go to the last pot
    let extra = 0; for (const s of H.alive) extra += Math.max(0, H.put[s] - prev);
    if (extra) out[out.length - 1].amt += extra;
    if (out.length) out[0].amt += H.dead; else out.push({ amt: H.dead, who: L });
    return out;
  }
  function finish(G) {
    const H = G.hand, L = live(H), show = L.length > 1, n = G.seats.length;
    const val = {}; if (show) L.forEach(s => val[s] = root.towerValue([...H.cards[s], ...H.board], 7));
    const won = {}; H.alive.forEach(s => won[s] = 0);
    const P = pots(H);
    for (const p of P) {
      const best = show ? Math.max(...p.who.map(s => val[s])) : 0, w = show ? p.who.filter(s => val[s] === best) : p.who;
      const share = Math.floor(p.amt / w.length); let odd = p.amt - share * w.length;
      w.forEach(s => won[s] += share);
      // odd chips: first winners clockwise from the button
      for (let k = 1; odd > 0 && k <= n; k++) { const s = (H.btnSeat + k) % n; if (w.includes(s)) { won[s]++; odd--; } }
    }
    H.alive.forEach(s => G.seats[s].chips += won[s]);
    H.pending = []; H.turn = -1;
    const busted = H.alive.filter(s => G.seats[s].chips === 0).sort((a, b) => H.start[a] - H.start[b]);
    let left = alive(G).length + busted.length;
    for (const s of busted) { G.seats[s].place = left--; G.out.push(s); }
    if (alive(G).length === 1) G.seats[alive(G)[0]].place = 1;
    H.over = { won, pots: P, shown: show, value: val, board: show ? H.board : H.board.slice(0, [0, 3, 4, 5][H.street]), busted };
    G.handNo++;
  }
  const over = G => alive(G).length < 2;

  // ---------- referee: every rule that must hold after each action ----------
  function referee(G) {
    const H = G.hand, bad = m => { throw Error('referee: ' + m + ' (hand ' + H.no + ')'); };
    let sum = 0; G.seats.forEach(x => { if (!Number.isInteger(x.chips) || x.chips < 0) bad('bad stack ' + x.chips); sum += x.chips; });
    if (!H.over) { for (const s of H.alive) sum += H.put[s]; sum += H.dead; }
    if (sum !== G.total) bad('chips do not add up: ' + sum + ' vs ' + G.total);
    if (H.over) {
      const won = Object.values(H.over.won).reduce((a, b) => a + b, 0), inPot = H.alive.reduce((a, s) => a + H.put[s], 0) + H.dead;
      if (won !== inPot) bad('pots paid ' + won + ' of ' + inPot);
      if (H.over.pots.reduce((a, p) => a + p.amt, 0) !== inPot) bad('side pots do not add up');
      return;
    }
    const s = H.turn;
    if (s < 0) bad('nobody to act');
    if (H.folded[s]) bad('a folded player is asked to act');
    if (G.seats[s].chips === 0) bad('an all-in player is asked to act');
    for (const x of live(H)) if (H.bet[x] > H.cur) bad('a bet above the current bet');
  }

  // ---------- the menu: what the buttons offer ----------
  // With solver data: its actions (so a line stays inside the solved tree). Otherwise fold / check / call / three sizes / all-in.
  function menu(G) {
    const H = G.hand, L = limits(G), sp = spotFor(G), out = [];
    if (sp) {
      sp.acts.forEach((a, i) => {
        const v = verb(a), amt = parseFloat(a.split(' ').pop()) * H.bb;
        let o;
        if (v === 'Fold') o = { kind: 'fold' }; else if (v === 'Check') o = { kind: 'check' };
        else if (v === 'Call' || v === 'Limp') o = { kind: 'call' };
        else o = { kind: 'raise', to: v === 'All-in' ? L.all : Math.min(L.all, Math.max(L.min ?? 0, Math.round(amt))) };
        if (o.kind === 'raise' && (L.min == null)) o = { kind: 'call' };
        o.verb = v; o.i = i; o.label = a; out.push(o);
      });
      return { spot: sp, opts: out, L };
    }
    if (L.toCall) out.push({ kind: 'fold', label: 'Fold' });
    out.push(L.toCall ? { kind: 'call', label: 'Call' } : { kind: 'check', label: 'Check' });
    if (L.min != null) {
      const pot = H.alive.reduce((a, s) => a + H.put[s], 0) + H.dead + L.toCall;
      // before the flop: open to 2.5bb, raise to 3x; after it: a third and three quarters of the pot
      const tos = H.street ? [0.33, 0.75].map(f => H.cur + Math.round(f * pot)) : [H.cur <= H.bb ? Math.round(2.5 * H.bb) : 3 * H.cur];
      for (const t of tos) if (t >= L.min && t < L.all) out.push({ kind: 'raise', to: t, label: 'Raise' });
      out.push({ kind: 'raise', to: L.all, label: 'All-in' });
    }
    return { spot: null, opts: out, L };
  }

  // ---------- the Tower network's view (two players in the pot) ----------
  const PRE = [0.5, 0.75, 1.25], POST = [0.33, 0.75, 1.25];
  const r1 = x => Math.round(x * 10) / 10;
  function duelPlayers(H) { const L = live(H); if (L.length !== 2) return null; const ip = H.alive.length === 2 ? H.btnSeat : (H.alive.indexOf(L[0]) > H.alive.indexOf(L[1]) ? L[0] : L[1]); return ip === L[0] ? [L[1], L[0]] : [L[0], L[1]]; }  // [out of position, in position = 'button']
  function duelNote(G, s, kind, to, prevCur) {
    const H = G.hand, D = H.duel, pl = duelPlayers(H) || [s, s];
    const who = s === pl[1] ? 1 : 0, op = H.bet[pl[1 - who]] ?? 0;
    let slot = kind === 'fold' ? 0 : kind === 'raise' && to > prevCur ? (G.seats[s].chips === 0 ? 5 : 2) : 1;
    if (slot === 2) { const f = Math.log(Math.max(1e-3, (to - prevCur) / (2 * Math.max(prevCur, H.bb)))), d = (H.street ? POST : PRE).map(x => Math.abs(f - Math.log(x))); slot = 2 + d.indexOf(Math.min(...d)); }
    if (slot > 1) { D.raises++; D.aggr = who; D.inc = Math.max(D.inc, r1((to - prevCur) / H.bb)); }
    D.hist.push([who, slot]);
  }
  function duelView(G) {
    const H = G.hand, pl = duelPlayers(H); if (!pl) return null;
    const me = H.turn === pl[1] ? 1 : 0, b = x => r1(x / H.bb), own = H.cards[H.turn];
    const stack = b(Math.min(...pl.map(s => H.put[s] + G.seats[s].chips))), base = b(Math.min(...pl.map(s => H.put[s] - H.bet[s])));
    return { street: H.street, turn: me, put: pl.map(s => Math.min(stack, b(H.put[s]))), base, raises: H.duel.raises, prev: H.duel.prev, aggr: H.duel.aggr, inc: H.duel.inc,
      hist: H.duel.hist.slice(-8), stack, cards: me ? [null, own] : [own, null], runout: H.board.slice(0, [0, 3, 4, 5][H.street]), over: null, acted: [false, false] };
  }

  // ---------- the fruits ----------
  // rule player for 3+ players after the flop: its own hand against random hands only
  function equity(G, s, opp, sims, rnd) {
    const H = G.hand, shown = H.board.slice(0, [0, 3, 4, 5][H.street]), used = new Set([...H.cards[s], ...shown]);
    const rest = [...Array(52).keys()].filter(c => !used.has(c)); let win = 0;
    for (let t = 0; t < sims; t++) {
      for (let i = 0; i < 2 * opp + 5 - shown.length; i++) { const k = i + Math.floor(rnd() * (rest.length - i)); [rest[i], rest[k]] = [rest[k], rest[i]]; }
      const bd = [...shown, ...rest.slice(2 * opp, 2 * opp + 5 - shown.length)], me = root.towerValue([...H.cards[s], ...bd], 7);
      let best = 0, tie = 1;
      for (let o = 0; o < opp; o++) { const v = root.towerValue([rest[2 * o], rest[2 * o + 1], ...bd], 7); if (v > best) { best = v; tie = 1; } else if (v === best) tie++; }
      if (me > best) win++; else if (me === best) win += 1 / (tie + 1);
    }
    return win / sims;
  }
  function rulePick(G, M, rnd) {
    const H = G.hand, s = H.turn, L = M.L, opp = live(H).length - 1, eq = equity(G, s, opp, 160, rnd), fair = 1 / (opp + 1);
    const pot = H.alive.reduce((a, x) => a + H.put[x], 0) + H.dead, r = eq / fair, find = k => M.opts.find(o => o.kind === k);
    const raise = f => { const to = H.cur + Math.round(f * (pot + L.toCall)); return { kind: 'raise', to: Math.min(L.all, Math.max(L.min, to)) }; };
    if (!L.toCall) {
      if (L.min != null && (r > 1.7 || (r > 1.25 && rnd() < .5) || rnd() < .06)) return raise(r > 2 && rnd() < .5 ? .75 : .5);
      return { kind: 'check' };
    }
    const odds = L.toCall / (pot + L.toCall);
    if (L.min != null && r > 2.2 && rnd() < .5) return raise(1);
    if (eq > odds * 1.05 || (L.toCall <= H.bb && rnd() < .5)) return { kind: 'call' };
    return find('fold') || { kind: 'check' };
  }
  // before the flop, a line the solver never reached: a plain strength rule (strength = equity against one random hand)
  let STR = null;
  function strength(c) {
    if (!STR) { const R2 = 'AKQJT98765432'; STR = []; for (let i = 0; i < 169; i++) { const x = Math.floor(i / 13), y = i % 13, hi = Math.min(x, y), lo = Math.max(x, y);
      STR.push((x === y ? 0.5 + (12 - x) * 0.028 : 0.3 + (12 - hi) * 0.018 + (12 - lo) * 0.008 + (x < y ? 0.03 : 0) + (lo - hi === 1 ? 0.015 : 0))); } }
    return STR[handIdx(c)];
  }
  function preRule(G, M, rnd) {
    const H = G.hand, s = H.turn, L = M.L, st = strength(H.cards[s]), stack = (G.seats[s].chips + H.bet[s]) / H.bb, price = L.toCall / H.bb;
    const raised = H.cur > H.bb;
    if (!raised) {
      if (st > (stack < 12 ? 0.56 : 0.62) && L.min != null) return { kind: 'raise', to: stack < 12 ? L.all : Math.round(2.2 * H.bb) };
      return L.toCall ? { kind: 'fold' } : { kind: 'check' };
    }
    const need = 0.6 + Math.min(0.2, price / Math.max(1, stack) * 0.25);
    if (st > need + 0.12 && L.min != null) return { kind: 'raise', to: L.all };
    if (st > need) return { kind: 'call' };
    return { kind: 'fold' };
  }
  // ai = The Tower's network (or null in tests: the rule player stands in); call = its easy-mode share (0 = full strength)
  function think(G, ai, rnd = Math.random, call = 0) {
    const H = G.hand, M = menu(G);
    if (M.spot) {
      const n = M.spot.acts.length, h = handIdx(H.cards[H.turn]); let x = rnd() * 100;
      for (let k = 0; k < n; k++) { const f = M.spot.f.charCodeAt(h * n + k) - 48; if ((x -= f) <= 0) return M.opts[k]; }
      return M.opts[0];
    }
    const v = live(H).length === 2 && ai && root.Duel ? duelView(G) : null;
    if (v) {
      const slot = root.Duel.think(ai, v, call, rnd);
      const L = M.L;
      if (slot === 0) return L.toCall ? { kind: 'fold' } : { kind: 'check' };
      if (slot === 1 || L.min == null) return L.toCall ? { kind: 'call' } : { kind: 'check' };
      if (slot === 5) return { kind: 'raise', to: L.all };
      const m = root.Duel.menu(v)[slot]; if (m == null) return { kind: 'raise', to: L.all };
      return { kind: 'raise', to: Math.round((m - v.base) * H.bb) };
    }
    return H.street ? rulePick(G, M, rnd) : preRule(G, M, rnd);
  }
  root.Cup = { POS, START, EVERY, LEVELS, newGame, startHand, act, menu, limits, think, pots, alive, over, live, bbOf, indexSpots, spotFor, handName, handIdx, duelView };
  if (typeof module !== 'undefined') module.exports = root.Cup;
})(typeof window !== 'undefined' ? window : globalThis);
