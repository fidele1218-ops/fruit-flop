// Flop tables: heads-up flop decisions from our own postflop solves (data/flop/<spot>.json for cash, data/tflop for tourney 40/25/20/15bb; built by
// tools/app/build_flop.py), played on the same table screen as the preflop tables (app.js: newFlopHand / chooseFlop).
// The answer is graded against the solver's mix for that exact hand class.
(() => {
  const SU = 's h d c'.split(' ');
  const pick = a => a[Math.floor(Math.random() * a.length)];
  const pickW = l => { let s = l.reduce((a, x) => a + x[1], 0) * Math.random(); for (const [v, w] of l) if ((s -= w) <= 0) return v; return l[l.length - 1][0]; };

  // concrete cards for a class like 'AKs' / 'T9o' / '77', avoiding the board
  function deal(cls, board) {
    const used = new Set(board.match(/../g));
    for (let n = 0; n < 200; n++) {
      const a = pick(SU), b = cls.length === 2 || cls[2] === 'o' ? pick(SU.filter(x => x !== a)) : a;
      const c1 = cls[0] + a, c2 = cls[1] + b;
      if (!used.has(c1) && !used.has(c2)) return [c1, c2];
    }
    return null;
  }
  // who acts at this node and what happened before
  function story(sp, node) {
    const pre = sp.kind === '3bp' ? `${sp.opener} opens, ${sp.opener === sp.oop ? sp.ip : sp.oop} 3-bets, ${sp.opener} calls.` : `${sp.opener} opens, ${sp.opener === sp.oop ? sp.ip : sp.oop} calls.`;
    if (node === 'root') return { hero: sp.oop, pre, now: 'First to act.' };
    if (node === 'Check') return { hero: sp.ip, pre, now: `${sp.oop} checks.` };
    const bet = node.split('/')[1].split(' ')[1];
    if (/^Check\/Bet/.test(node)) return { hero: sp.oop, pre, now: `You check, ${sp.ip} bets ${bet}bb.`, bet: +bet };
    return null;
  }
  // n.x = hands never dealt at that node (unconverged, docs/knowledge/20-data-bug-log.md); the range grid still shows them
  // mixed hands come up most, obvious ones rarely (same idea as the preflop tables)
  const hard = fr => { const m = Math.max(...fr); return m < 85 ? 4 : m < 95 ? 2 : 0.1; };
  // grade: an action the solver takes often is right, a rare one is close, one it never takes is wrong
  const grade = (fr, k) => { const best = Math.max(...fr); return fr[k] >= Math.max(25, best * 0.5) ? 'good' : fr[k] >= 10 ? 'mix' : 'bad'; };

  // one question for table T: spot, board, node, hand class, its concrete cards and the solver's mix
  async function pickQ(T) {
    const dir = T.dir || 'flop', idx = await loadData(dir + '/index');
    const names = Object.keys(idx).filter(k => (T.st || []).includes(idx[k].st));
    for (let tries = 0; tries < 20; tries++) {
      const sp = await loadData(dir + '/' + pick(names)), opts = [];
      for (const [b, nodes] of Object.entries(sp.boards))
        for (const [nk, n] of Object.entries(nodes)) if (story(sp, nk)) for (const [h, fr] of Object.entries(n.h)) if (!(n.x || []).includes(h)) opts.push([[b, nk, h], hard(fr)]);
      if (!opts.length) continue;
      const [b, nk, h] = pickW(opts), n = sp.boards[b][nk], hand = deal(h, b);
      if (hand) return { sp, b, nk, h, n, hand, fr: n.h[h], s: story(sp, nk), st: idx[sp.spot] ? idx[sp.spot].st : null };
    }
    throw new Error('no flop question');
  }

  // ---------- turn + river tables (user 12-21: Pro, like the flop): tools/app/build_turn.py, build_river.py ----------
  // {boards: {flop: {flopLine: {turnCard: {node: {a, f, k, h, e}}}}}}; node 'root' = OOP first on the turn, 'Check' = IP after a check,
  // 'Bet X' = IP facing OOP's bet. k = class indices (chr 48 + index in HANDS), h = % per class per action, e = EV per class per action in 0.1bb.
  // Pot and stacks come from the spot's flop file (data/flop or data/tflop).
  function node(raw) {
    const n = raw.a.length, h = {}, e = {};
    [...raw.k].forEach((ch, i) => { const c = HANDS[ch.charCodeAt(0) - 48]; h[c] = [...raw.h.slice(i * n, i * n + n)].map(x => x.charCodeAt(0) - 48); e[c] = raw.e.slice(i * n, i * n + n).map(x => x / 10); });
    return { a: raw.a, f: raw.f, h, e };
  }
  // a street's line, OOP first then alternating: [[pos, action, chips put in]]; a call matches the bet
  const betOf = l => +((l.match(/Bet ([\d.]+)/) || [])[1] || 0);
  const lineSeq = (l, oop, ip) => { const bet = betOf(l); return l.split('/').map((a, i) => [i % 2 ? ip : oop, a, /^(Bet|Call)/.test(a) ? bet : 0]); };
  // turn and river tables: data/turn/<spot>.json {boards: {flop: {flopLine: {turn: {node}}}}} and data/river/<spot>.json
  // {boards: {flop: {flopLine: {turn: {turnLine: {river: {node}}}}}}}; node 'root' = OOP first, 'Check' = IP after a check, 'Bet X' = IP facing a bet
  async function pickLateQ(T) {
    const dir = T.river ? 'river' : 'turn', idx = await loadData(dir + '/index');
    const names = Object.keys(idx).filter(k => (idx[k].dir || 'flop') === T.src && (T.st || []).includes(parseFloat(k.replace(/^t/, ''))));
    for (let tries = 0; tries < 20; tries++) {
      const name = pick(names), [tf, fsp] = await Promise.all([loadData(dir + '/' + name), loadData(T.src + '/' + name)]), opts = [];
      const walk = (o, path, depth) => { for (const [k, v] of Object.entries(o)) depth ? walk(v, path.concat(k), depth - 1) : v.a.length > 1 && opts.push(path.concat(k)); };   // a node with one action is no decision
      walk(tf.boards, [], dir === 'turn' ? 3 : 5);
      if (!opts.length) continue;
      const path = pick(opts), nk = path[path.length - 1];
      let raw = tf.boards; path.forEach(k => { raw = raw[k]; });
      const n = node(raw), [b, fl, tc] = path, tl = dir === 'river' ? path[3] : null, rc = dir === 'river' ? path[4] : null;
      const fbet = betOf(fl), tbet = tl ? betOf(tl) : 0, pot = +(fsp.pot + 2 * fbet + 2 * tbet).toFixed(1), stack = +(fsp.stack - fbet - tbet).toFixed(1);
      const bet = /^(Bet|All-in) /.test(nk) ? +nk.split(' ')[1] : 0, hero = nk === 'root' ? fsp.oop : fsp.ip, nodePot = pot + bet;
      // unconverged hands are never dealt (same rule as tools/app/flop_x.py): two actions each >= 20% whose EVs differ by > 10% of the pot
      const ok = Object.keys(n.h).filter(c => { const f = n.h[c], ev = n.e[c], big = f.map((x, i) => x >= 20 ? i : -1).filter(i => i >= 0); return !(big.length > 1 && Math.max(...big.map(i => ev[i])) - Math.min(...big.map(i => ev[i])) > 0.1 * nodePot); });
      if (!ok.length) continue;
      const board = b + tc + (rc || ''), hcl = pickW(ok.map(c => [c, hard(n.h[c])])), hand = deal(hcl, board); if (!hand) continue;
      const sp = { spot: name, kind: fsp.kind, opener: fsp.opener, oop: fsp.oop, ip: fsp.ip, pot, stack };
      const pre = fsp.kind === '3bp' ? `${fsp.opener} opens, ${fsp.opener === fsp.oop ? fsp.ip : fsp.oop} 3-bets, ${fsp.opener} calls.` : `${fsp.opener} opens, ${fsp.opener === fsp.oop ? fsp.ip : fsp.oop} calls.`;
      const say = (p, a) => { const me = p === hero, w = a.split(' '); return `${me ? 'you' : p} ${w[0].toLowerCase()}${me ? '' : 's'}${w[1] ? ' ' + w[1] : ''}`; };
      const txt = (st, l) => st + ': ' + lineSeq(l, fsp.oop, fsp.ip).map(([p, a]) => say(p, a)).join(', ') + '.';
      const nodeSeq = nk === 'root' ? [] : [[fsp.oop, nk, bet]], street = dir === 'turn' ? 'turn' : 'river';
      const now = nk === 'root' ? `First to act on the ${street}.` : nk === 'Check' ? `${fsp.oop} checks the ${street}.` : `${fsp.oop} bets ${bet}bb on the ${street}.`;
      const later = dir === 'turn' ? [{ card: tc, seq: nodeSeq, pot, stack }]
        : [{ card: tc, seq: lineSeq(tl, fsp.oop, fsp.ip), pot: +(fsp.pot + 2 * fbet).toFixed(1), stack: +(fsp.stack - fbet).toFixed(1) }, { card: rc, seq: nodeSeq, pot, stack }];
      const s = { hero, pre: [pre, txt('Flop', fl), tl ? txt('Turn', tl) : ''].filter(Boolean).join(' '), now, bet: bet || undefined, flopSeq: lineSeq(fl, fsp.oop, fsp.ip), later };
      return { sp, b: board, flop: b, nk, h: hcl, n, hand, fr: n.h[hcl], s, st: parseFloat(name.replace(/^t/, '')), late: dir, flopPot: fsp.pot, flopStack: fsp.stack };
    }
    throw new Error('no ' + dir + ' question');
  }

  window.BC_FLOP = { deal, story, pickQ: T => T.turn || T.river ? pickLateQ(T) : pickQ(T), grade };   // Academy flop chapters reuse deal + story
})();
