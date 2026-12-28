// A heads-up no-limit hand (The Tower): rules, bet menu and the AI's decision. Plain JSON state, no screen code.
// Same menu as tower/engine/src/game.rs on branch claude/tower-ai, which the network was taught with. Needs lib/tower_net.js.
// Seat 1 = button = small blind. h.stack is the shorter stack, so nobody can ever put in chips the other one cannot match.
(function (root) {
  'use strict';
  const PRE = [0.5, 0.75, 1.25], POST = [0.33, 0.75, 1.25], EPS = 1e-6;
  const r1 = x => Math.round(x * 10) / 10;   // every amount is a whole number of 0.1bb, so chips never drift
  function newHand(deck, stack) {
    const h = { cards: [[deck[0], deck[1]], [deck[2], deck[3]]], runout: deck.slice(4, 9), stack, street: 0, base: 0, put: [Math.min(1, stack), Math.min(.5, stack)],
      raises: 0, inc: 1, aggr: -1, prev: -1, hist: [], turn: 1, acted: [false, false], over: null };
    if (stack <= .5 + EPS) finish(h);           // the small blind alone is all-in
    return h;
  }
  const board = h => h.runout.slice(0, [0, 3, 4, 5][h.street]);
  // Chips each choice takes the player to (whole hand), null when it is not on the menu: fold, check/call, three sizes, all-in
  function menu(h) {
    const me = h.put[h.turn], op = h.put[1 - h.turn], facing = op - me > EPS, m = [facing ? me : null, op, null, null, null, null], pre = !h.street;
    if (op >= h.stack - EPS || h.raises >= (pre ? 4 : 3)) return m;
    const sizes = pre ? (h.raises ? [3, 4] : [2, 3, 4]) : h.raises ? [3] : h.street === 1 ? [2, 3] : [2, 3, 4];
    const behind = h.stack - h.base;
    let jam = pre || behind <= 6 * h.base;
    for (const s of sizes) {
      const to = Math.max(r1(op + (pre ? PRE : POST)[s - 2] * 2 * op), r1(op + h.inc));
      if (to - h.base >= (pre ? .6 : .67) * behind - EPS) jam = true; else m[s] = to;
    }
    if (jam) m[5] = h.stack;
    return m;
  }
  // Smallest and largest bet or raise, in chips put in over the whole hand; null when nobody can raise
  function range(h) {
    const op = h.put[1 - h.turn];
    return op >= h.stack - EPS ? null : [Math.min(h.stack, r1(op + h.inc)), h.stack];
  }
  // The taught size closest to a free one, for the AI's memory of the hand. It also sees the real chips.
  function nearest(h, to) {
    if (to >= h.stack - EPS) return 5;
    const op = h.put[1 - h.turn], f = Math.log(Math.max(1e-3, (to - op) / (2 * op))), d = (h.street ? POST : PRE).map(x => Math.abs(f - Math.log(x)));
    return 2 + d.indexOf(Math.min(...d));
  }
  function finish(h) {   // all cards out, the best hand wins; over.win = what seat 0 gains
    const v = h.cards.map(c => root.towerValue([...c, ...h.runout], 7)), pot = Math.min(...h.put);
    h.over = { win: v[0] > v[1] ? pot : v[0] < v[1] ? -pot : 0, shown: true, value: v };
  }
  // slot: a menu choice; or `size` = chips (whole hand) for a free bet or raise
  function act(h, slot, size) {
    if (h.over) throw Error('hand is over');
    const me = h.turn;
    if (size != null) {
      const lim = range(h); size = r1(size);
      if (!lim || size < lim[0] - EPS || size > lim[1] + EPS) throw Error('size not allowed');
      const m = menu(h); slot = m.findIndex((x, i) => i > 1 && x != null && Math.abs(x - size) < EPS); if (slot < 0) slot = nearest(h, size);
    }
    const to = size == null ? menu(h)[slot] : size;
    if (to == null) throw Error('not on the menu');
    h.hist.push([me, slot]);
    if (!slot) { h.over = { win: me ? h.put[1] : -h.put[0], shown: false }; return; }
    if (slot > 1) { h.inc = Math.max(h.inc, r1(to - h.put[1 - me])); h.raises++; h.aggr = me; h.acted[1 - me] = false; }
    h.put[me] = to; h.acted[me] = true; h.turn = 1 - me;
    if (Math.min(...h.put) >= h.stack - EPS) return finish(h);   // both all-in
    if (h.acted[0] && h.acted[1]) {
      if (h.street === 3) return finish(h);
      h.street++; h.base = h.put[0]; h.prev = h.aggr; h.aggr = -1; h.raises = 0; h.inc = 1; h.acted = [false, false]; h.turn = 0;
    }
  }
  // What the player to act may know: own cards, the board so far, the betting. The other hand and the cards to come are left out.
  function view(h) {
    const v = Object.assign({}, h, { cards: [null, null], runout: board(h), over: null });
    v.cards[h.turn] = h.cards[h.turn];
    return v;
  }
  // For the hand review: a played hand is kept as {d: the nine cards, s: stack, a: actions}; an action is 0 fold, 1 check or call, above 1 = the chips a bet
  // or raise takes the player to over the whole hand. see(h, x) runs before every action.
  function replay(g, see) {
    const h = newHand(g.d, g.s);
    for (const x of g.a) { if (see) see(h, x); const m = menu(h), i = x > 1 ? m.findIndex((y, k) => k > 1 && y != null && Math.abs(y - x) < EPS) : x; i < 0 ? act(h, null, x) : act(h, i); }
    return h;
  }
  // what the full-strength network would do for the player to act; always the same answer for the same spot
  function advice(ai, h) { let s = 1; return shares(ai, view(h), null, () => (s = s * 48271 % 2147483647) / 2147483647); }
  // The characters: one network, one habit each, felt over many hands and never silly: strong hands are not folded, and weak ones do not call off a stack.
  // p = the shares (fold, check or call, three sizes, all-in), by = how strong the habit is, bet = there is a bet to face, big = that bet is more than a
  // third of what is left, win = how often the hand beats a random one by the river. A habit only moves shares, so they still add up to 1.
  const give = (p, from, to, by) => { const x = p[from] * by; p[from] -= x; p[to] += x; };
  const HABITS = {
    curious: (p, by, { bet, big, win }) => { if (bet && win > (big ? .5 : .25)) give(p, 0, 1, by); if (win < .75 && (!big || win > .5)) for (let i = 2; i < 5; i++) give(p, i, 1, by); },   // has to see: calls where it should fold, or raise
    timid: (p, by, { bet, win }) => { if (bet && win < .65) for (let i = 1; i < 6; i++) give(p, i, 0, by); },   // folds to bets too often
    lazy: (p, by, { street, bet, win }) => { if (street > 1 && win < .75) for (let i = bet ? 1 : 2; i < 6; i++) give(p, i, bet ? 0 : 1, by); },   // gives up on the turn and river
    honest: (p, by, { street, win }) => { if (street && win < .8) for (let i = 2; i < 6; i++) give(p, i, 1, by); },   // after the flop it bets only when it has something
    reckless: (p, by, { bet, big, sizes }) => { const k = bet ? 0 : 1, x = p[k] * by; if (sizes.length && !big) { p[k] -= x; sizes.forEach(i => { p[i] += x / sizes.length; }); } },   // bets and raises where it should check or fold
  };
  // how often the network makes each choice of the menu, bent by a character's habit {habit, by} if there is one
  function shares(ai, v, who, rnd) {
    const me = v.turn, op = 1 - me, m = menu(v), b = v.runout, f = ai.features(...v.cards[me], b, 120, rnd);
    const p = ai.policy({ street: v.street, button: me, raises: v.raises, prev: v.prev < 0 ? 0 : v.prev === me ? 1 : 2, legal: m.reduce((a, x, i) => a | (x != null) << i, 0),
      board: b, stack: v.stack, put: [v.put[me], v.put[op]], bet: [v.put[me] - v.base, v.put[op] - v.base], hist: v.hist.map(([w, s]) => (w === me) << 3 | s) }, f);
    if (who) {
      const o = { street: v.street, bet: m[0] != null, big: v.put[op] - v.put[me] > (v.stack - v.put[me]) / 3, win: f[3] / 255, sizes: [2, 3, 4].filter(i => m[i] != null) };
      if (who.heat > 1 && !o.big) {   // less sure between the choices it really considers (3% or more): it slips more often, but never plays something wild
        let t = 0; for (let i = 0; i < 6; i++) t += p[i] = p[i] < .03 ? 0 : p[i] ** (1 / who.heat);
        for (let i = 0; i < 6; i++) p[i] /= t;
      }
      if (who.habit) HABITS[who.habit](p, who.by, o);
    }
    return p;
  }
  function decide(ai, v, who, rnd) {
    const p = shares(ai, v, who, rnd);
    let x = rnd();
    for (let i = 0; i < 6; i++) if (p[i] && (x -= p[i]) <= 0) return i;
    return 1;
  }
  const think = (ai, h, who, rnd = Math.random) => decide(ai, view(h), who, rnd);
  root.Duel = { newHand, board, menu, range, act, view, think, shares, replay, advice };
  if (typeof module !== 'undefined') module.exports = root.Duel;
})(typeof window !== 'undefined' ? window : globalThis);
