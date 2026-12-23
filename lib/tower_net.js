// The Tower's player: runs offline, no libraries. Same inputs as engine/src/feat.rs and net.rs.
(function (root) {
  'use strict';
  const HI = new Uint8Array(8192), CNT = new Uint8Array(8192), STR = new Uint8Array(8192);
  for (let m = 1; m < 8192; m++) {
    HI[m] = 31 - Math.clz32(m); CNT[m] = CNT[m >> 1] + (m & 1);
    const w = m << 1 | m >> 12 & 1;
    for (let t = 13; t >= 4; t--) if ((w >> (t - 4) & 31) === 31) { STR[m] = t; break; }
  }
  const s = new Int32Array(4);
  // Strength of any 5 to 7 cards (card = rank*4+suit); higher wins, top digit is the category.
  function value(c, n) {
    s[0] = s[1] = s[2] = s[3] = 0;
    for (let i = 0; i < n; i++) s[c[i] & 3] |= 1 << (c[i] >> 2);
    const a = s[0], b = s[1], d = s[2], e = s[3], all = a | b | d | e;
    let f = 0;
    for (let i = 0; i < 4; i++) if (CNT[s[i]] >= 5) f = s[i];
    if (f && STR[f]) return 8 << 20 | STR[f];
    const two = a & b | a & d | a & e | b & d | b & e | d & e, three = a & b & d | a & b & e | a & d & e | b & d & e, four = a & b & d & e;
    if (four) { const q = HI[four]; return 7 << 20 | q << 4 | HI[all & ~(1 << q)]; }
    if (three) { const t = HI[three], r = two & ~(1 << t); if (r) return 6 << 20 | t << 4 | HI[r]; }
    if (f) { while (CNT[f] > 5) f &= f - 1; return 5 << 20 | f; }
    if (STR[all]) return 4 << 20 | STR[all];
    const top = (m, k) => { while (CNT[m] > k) m &= m - 1; return m; };
    if (three) { const t = HI[three]; return 3 << 20 | t << 13 | top(all & ~(1 << t), 2); }
    if (two) {
      const p = HI[two], r = two & ~(1 << p);
      if (r) { const q = HI[r]; return 2 << 20 | p << 8 | q << 4 | HI[all & ~(1 << p) & ~(1 << q)]; }
      return 1 << 20 | p << 13 | top(all & ~(1 << p), 3);
    }
    return top(all, 5);
  }
  // Share of all opposing hands beaten on this board, ties half.
  const h7 = new Uint8Array(7);
  function strength(a, b, board) {
    const n = board.length, left = [];
    for (let c = 0; c < 52; c++) if (c !== a && c !== b && !board.includes(c)) left.push(c);
    for (let i = 0; i < n; i++) h7[i + 2] = board[i];
    h7[0] = a; h7[1] = b;
    const me = value(h7, n + 2);
    let w = 0, t = 0;
    for (let i = 0; i < left.length; i++) {
      h7[0] = left[i];
      for (let k = 0; k < i; k++) { h7[1] = left[k]; const v = value(h7, n + 2); w += v < me ? 1 : v === me ? .5 : 0; t++; }
    }
    return w / t;
  }
  function suitNames(board) {
    const key = [0, 1, 2, 3].map(x => {
      let n = 0, r = [0, 0, 0];
      board.forEach((c, i) => { if ((c & 3) === x) { n++; r[i < 3 ? 0 : i - 2] |= 1 << (c >> 2); } });
      return [n, ...r, -x];
    });
    const name = [0, 0, 0, 0];
    [0, 1, 2, 3].sort((x, y) => { for (let i = 0; i < 5; i++) if (key[x][i] !== key[y][i]) return key[y][i] - key[x][i]; return 0; })
      .forEach((x, i) => { name[x] = i; });
    return name;
  }
  class Tower {
    // buf: file written by train/pack.py (preflop table, then 8-bit weights)
    constructor(buf) {
      const u = new Uint32Array(buf, 0, 2), h = this.h = u[0];
      this.pre = new Uint8Array(buf, 8, 2197);
      let at = 2208;
      const take = (nIn, nOut, bias) => {
        const scale = new Float32Array(buf, at, nIn); at += 4 * nIn;
        const b = bias ? new Float32Array(buf, at, nOut) : null; if (bias) at += 4 * nOut;
        const w = new Int8Array(buf, at, nIn * nOut); at += nIn * nOut + 3 & ~3;
        return { scale, b, w, nIn, nOut };
      };
      this.emb = take(427, h, false); this.dense = take(19, h, true);
      this.mid = []; for (let i = 0; i < u[1]; i++) this.mid.push(take(h, h, true));
      this.out = take(h, 6, true);
    }
    // 13 numbers about my two cards; `most` runouts are enough on the flop
    features(a, b, board, most = 120, rnd = Math.random) {
      const f = new Uint8Array(13), q = x => Math.round(x * 255);
      if (!board.length) {
        const x = Math.max(a >> 2, b >> 2), y = Math.min(a >> 2, b >> 2);
        return this.pre.subarray(13 * ((a & 3) === (b & 3) ? x * 13 + y : y * 13 + x)).slice(0, 13);
      }
      const nm = suitNames(board), c = [a, b].map(v => v >> 2 << 2 | nm[v & 3]).sort((x, y) => y - x);
      f[0] = c[0]; f[1] = c[1];
      const now = strength(a, b, board), left = [];
      for (let i = 0; i < 52; i++) if (i !== a && i !== b && !board.includes(i)) left.push(i);
      let runs = [];
      if (board.length === 5) runs = [null];
      else if (board.length === 4) runs = left.map(x => [x]);
      else for (let i = 0; i < left.length; i++) for (let k = 0; k < i; k++) runs.push([left[i], left[k]]);
      if (runs.length > most) for (let i = 0; i < most; i++) { const k = i + Math.floor(rnd() * (runs.length - i)); [runs[i], runs[k]] = [runs[k], runs[i]]; }
      const n = Math.min(runs.length, most), bin = [0, 0, 0, 0, 0, 0, 0, 0];
      let sum = 0;
      for (let i = 0; i < n; i++) { const x = runs[i] ? strength(a, b, board.concat(runs[i])) : now; sum += x; bin[Math.min(7, Math.floor(x * 8))]++; }
      f[2] = q(now); f[3] = q(sum / n);
      for (let i = 0; i < 8; i++) f[4 + i] = q(bin[i] / n);
      f[12] = value([a, b, ...board], 2 + board.length) >> 20;
      return f;
    }
    // o: {street, button, raises, prev, legal (bits), board (real suits), stack, put:[me,opp], bet:[me,opp], hist (oldest first)}
    // Returns the chance of fold, check/call, small, medium, big, all-in.
    policy(o, f) {
      const h = this.h, x = Float32Array.from(this.dense.b), nm = suitNames(o.board);
      const add = (l, i, v, y) => { const k = v * l.scale[i], w = l.w, p = i * l.nOut; for (let j = 0; j < l.nOut; j++) y[j] += k * w[p + j]; };
      const e = i => add(this.emb, i, 1, x);
      e(f[0]); e(f[1] + 52); e(418 + f[12]);
      o.board.forEach((c, i) => e((c >> 2 << 2 | nm[c & 3]) + [104, 104, 104, 156, 208][i]));
      for (let i = 0; i < 8; i++) e(260 + 17 * i + (i < o.hist.length ? o.hist[o.hist.length - 1 - i] : 16));
      for (let i = 0; i < 6; i++) if (o.legal >> i & 1) e(412 + i);
      e(396 + o.street * 2 + o.button); e(404 + Math.min(4, o.raises)); e(409 + o.prev);
      const [me, op] = o.put, [b0, b1] = o.bet, st = o.stack, pot = me + op, call = b1 - b0, L = Math.log1p;
      const d = [];
      for (let i = 0; i < 10; i++) d.push(f[2 + i] / 255);
      d.push(d[0] * d[0], L(st) / 4, L(pot) / 4, call / (pot + call), L(Math.max(0, st - Math.max(me, op)) / pot) / 3, b1 / pot, b0 / pot, Math.max(0, st - me) / st, Math.max(0, st - op) / st);
      d.forEach((v, i) => add(this.dense, i, v, x));
      for (let j = 0; j < h; j++) if (x[j] < 0) x[j] = 0;
      for (const l of this.mid) {
        const y = Float32Array.from(l.b);
        for (let i = 0; i < h; i++) if (x[i]) add(l, i, x[i], y);
        for (let j = 0; j < h; j++) if (y[j] > 0) x[j] += y[j];
      }
      const z = Float32Array.from(this.out.b);
      for (let i = 0; i < h; i++) if (x[i]) add(this.out, i, x[i], z);
      let top = -1e9, sum = 0; const p = [0, 0, 0, 0, 0, 0];
      for (let i = 0; i < 6; i++) if (o.legal >> i & 1) top = Math.max(top, z[i]);
      for (let i = 0; i < 6; i++) if (o.legal >> i & 1) sum += p[i] = Math.exp(z[i] - top);
      return p.map(v => v / sum);
    }
  }
  root.Tower = Tower; root.towerValue = value;
  if (typeof module !== 'undefined') module.exports = { Tower, value, strength, suitNames };
})(typeof window !== 'undefined' ? window : globalThis);
