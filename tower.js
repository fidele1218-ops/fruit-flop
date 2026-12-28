// The Tower: one fruit per floor, a real heads-up match against each. Every hand is played to the river, the stacks move, and it ends when one side has
// every chip. Beating a floor opens the next one.
// The opponent is a small neural network that runs on the phone: lib/tower_net.js (the network), tower_ai.js (its weights; swap this file for a
// stronger one), lib/duel.js (rules). They load on the first visit. Each floor's match is saved after every action.
'use strict';
(() => {
  // The floors, bottom to top: everything about a floor is in this table. bb = the starting stack of both sides (blinds are always 0.5/1; 40 at most, the
  // network never saw deeper). One network plays them all: habit = its character (lib/duel.js HABITS), by = how strong (0 none - 1 always), heat = how unsure
  // it is between the choices it considers (1 = full strength). Lost to the dealer's level at 20bb, bb per 100 hands (+-5): 15, 10, 6, 4, 3, 0. Meant to be
  // mild (user 12-29): felt over many hands, not in one. line = who it is, under the name (user's OK 12-29); secret = shown in the review once beaten.
  const FLOORS = [
    { who: 'Jun', fruit: 'Avocado', color: '#A9C25A', bb: 40, habit: 'curious', by: .7, heat: 3, line: "Opens every box, even other people's.", secret: 'Avo calls too much. Bet your good hands, skip the bluffs.' },
    { who: 'Mika', fruit: 'Grape', color: '#9B6BE0', bb: 40, habit: 'timid', by: .35, heat: 2, line: 'Checks the door lock three times.', secret: 'Grapey folds to bets too often. Bluff more.' },
    { who: 'Dex', fruit: 'Blueberry', color: '#4A6FE0', bb: 40, habit: 'lazy', by: .6, heat: 3, line: 'Starts a diet on Monday, quits on Tuesday.', secret: 'Blu gives up on the turn and river. Keep betting.' },
    { who: 'Rosa', fruit: 'Strawberry', color: '#E5484D', bb: 40, habit: 'honest', by: 1, heat: 2, line: "Can't keep a surprise party secret.", secret: 'Berry never bluffs after the flop. Fold when Berry bets.' },
    { who: 'Theo', fruit: 'Pineapple', color: '#F6B82E', bb: 40, habit: 'reckless', by: .1, heat: 1, line: 'Jumps first, looks later.', secret: 'Piney bets and bluffs too much. Call more.' },
    { who: 'Dealer', fruit: 'Watermelon', color: '#3F9B57', bb: 40, habit: '', by: 0, heat: 1, line: 'Nobody has ever seen a drop of sweat.', secret: 'The Dealer has no habit to find. Play well.' },
  ];
  // the dealer has no table talk anywhere else in the app
  const DEALER = { raise: ['The house raises.', 'Stay focused.'], big: ['The house insists.', 'Are you sure?'], jam: ['The house bets it all.', 'Final exam.'], call: ['I see you.', 'Noted.'], fold: ['Well played.', 'Take it.'], check: ['Go ahead.', 'After you.'] };
  const box = $('#tower'), W = 390;
  const CAT = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
  const bb = x => String(Math.round(x * 10) / 10), r1 = x => Math.round(x * 10) / 10;
  box.innerHTML = `<div class="twBg" id="twHis"></div><div class="twBg" id="twLine"></div><div class="twBg" id="twMine"></div><div id="twRays"></div>
    <div class="topbar"><button class="icon" id="twBack">‹</button><div class="chipL" id="twInfo"></div><button class="icon" id="twMute">🔊</button></div>
    <div class="twSc" id="twS0"><small></small><b></b></div><div class="twSc" id="twS1"><small></small><b></b></div><div id="twVs">VS</div>
    <canvas id="twHero"></canvas><canvas id="twFoe"></canvas><div class="twSay" id="twSay0"></div><div class="twSay" id="twSay1"></div>
    <div id="twFelt"><i></i></div><div id="twBoard"></div><div id="twPot"></div><div id="twD" class="dbtn still"><b>D</b></div>
    <div class="twBet" id="twB0"></div><div class="twBet" id="twB1"></div>
    <div id="twCards"></div><div id="twFoeCards"></div>
    <div id="twMsg"></div><div id="twActs"></div><div id="twList"></div>
    <div id="twEnd"><b></b><p></p><div class="twSc"><small></small><b></b></div><span></span><button class="pill" id="twEndRev">Review hands</button><div class="resBtns"><button class="pill" id="twLeave">Leave</button><button class="pill hot" id="twAgain"></button></div></div>`;
  const el = id => $('#tw' + id);
  let T = null, S = null, F = null, ai = null, run = 0, riv = null, look = null;   // T = all floors {m: running matches, rec: [won, lost]} by fruit, S = this match, F = its floor
    // look = what the table shows right now (it runs behind S while chips and cards move)
  const save = () => { if (S.chips[0] && S.chips[1]) T.m[F.who] = S; else delete T.m[F.who]; store.set({ tower: T }); };
  const rec = f => T.rec[f.who] || [0, 0], beaten = f => rec(f)[0] > 0;
  const isOpen = i => !i || unlocked() || beaten(FLOORS[i - 1]) || beaten(FLOORS[i]) || !!T.m[FLOORS[i].who];
  const name = f => nick(f.who), floor = f => FLOORS.indexOf(f) + 1 + 'F', bank = () => r1(S.chips[0] + S.chips[1]);
  const seat = p => S.btn === p ? 1 : 0, who = s => s === seat(0) ? 0 : 1;   // player 0 = you, 1 = the fruit
  // a pause inside a hand: never comes back once the screen was left or a new match began
  const wait = ms => { const id = run; return new Promise(r => setTimeout(() => id === run && r(), ms)); };
  const face = (p, t) => riv && riv.then(r => r[p] && fire(r[p], t));
  const any = a => a[Math.floor(Math.random() * a.length)];

  // ---------- loading ----------
  let loading = null;
  const load = () => loading || (loading = Promise.all([loadJS('lib/tower_net.js'), loadJS('tower_ai.js')]).then(() => loadJS('lib/duel.js')).then(() => {
    const s = atob(window.TOWER_AI), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    window.TOWER_AI = null; ai = new Tower(u.buffer);
  }).catch(e => { loading = null; throw e; }));

  // ---------- drawing ----------
  const card = (c, k, cls = '') => `<div class="bcard${c & 1 ^ c >> 1 & 1 ? ' r' : ''}${cls}" style="animation-delay:${k * .12}s"><b>${['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'][c >> 2]}</b><i>${'♣♦♥♠'[c & 3]}</i></div>`;
  const chips = x => `<div class="stk">${chipStack(x >= 20 ? 5 : x >= 8 ? 4 : x >= 3 ? 3 : 2)}</div><span class="amt">${bb(x)}</span>`;
  function slant(share) {   // the line between the two colours leans towards whoever is behind
    const d = (share - .5) * 90, a = 262 + d, b = 128 + d, poly = o => `polygon(0 0,${a + o}px 0,${b + o}px 844px,0 844px)`;
    el('Mine').style.clipPath = poly(0); el('Line').style.clipPath = poly(4);
  }
  // paint everything from `look`: {left:[you, fruit], bet:[..], pot, board, show}
  function paint() {
    const h = S.h;
    for (const p of [0, 1]) {
      const s = el('S' + p); s.querySelector('small').textContent = (p ? name(F) : 'You') + ' · ' + (S.btn === p ? 'BTN' : 'BB');
      s.querySelector('b').textContent = bb(look.left[p]) + 'bb'; s.classList.toggle('on', look.turn === p);
      const b = el('B' + p), t = look.bet[p] ? bb(look.bet[p]) : '';
      if (b.dataset.t !== t) { b.dataset.t = t; b.className = 'twBet' + (t ? ' in' : ''); b.innerHTML = t ? chips(look.bet[p]) : ''; if (t) { b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; } }
    }
    el('Pot').textContent = 'Pot ' + bb(look.pot + look.bet[0] + look.bet[1]) + 'bb';
    el('D').style.left = (S.btn ? 342 : 48) + 'px';
    info();
    const B = el('Board');
    if (B.dataset.n !== S.n + ':' + look.board) {
      const old = B.dataset.n && B.dataset.n.split(':')[0] === String(S.n) ? +B.dataset.n.split(':')[1] : 0;
      B.innerHTML = [0, 1, 2, 3, 4].map(i => i < look.board ? card(h.runout[i], Math.max(0, i - old), i < old ? ' still' : '') : '<div class="twGap"></div>').join('');
      B.dataset.n = S.n + ':' + look.board;
    }
    const C = el('FoeCards'), k = S.n + (look.show ? 'o' : 'c');
    if (C.dataset.n !== k) { C.dataset.n = k; C.className = look.show ? 'open' : ''; C.innerHTML = look.show ? h.cards[seat(1)].map((c, i) => card(c, i)).join('') : '<div class="bcard back"></div><div class="bcard back"></div>'; }
    const M = el('Cards');
    if (M.dataset.n !== String(S.n)) { M.dataset.n = S.n; M.innerHTML = h.cards[seat(0)].map((c, i) => card(c, i, ' my')).join(''); }
    slant(S.from[0] / bank());
  }
  // the table exactly as the saved hand has it
  function settle() {
    const h = S.h, o = h.over, bet = [0, 1].map(p => o ? 0 : r1(h.put[seat(p)] - h.base));
    look = { left: [0, 1].map(p => o ? S.chips[p] : r1(S.from[p] - h.put[seat(p)])), bet, pot: o ? r1(2 * Math.min(...h.put)) : r1(2 * h.base), board: o && o.shown ? 5 : Duel.board(h).length, show: !!(o && o.shown), turn: o ? -1 : who(h.turn) };
    paint();
  }
  const info = () => { const [w, l] = rec(F); el('Info').textContent = `${floor(F)} · Hand ${S.n}` + (w + l ? ` · You ${w}-${l}` : ''); };
  const msg = t => { el('Msg').textContent = t || ''; };
  function say(p, t, cls = '') { const e = el('Say' + p); e.textContent = t; e.className = 'twSay ' + cls; if (t) { void e.offsetWidth; e.classList.add('show'); } }
  let bag = {};
  function talk(k) {   // the fruit's own table talk for the kind of action; it never depends on its cards
    const a = (LINES[F.who] || DEALER)[k] || []; if (!bag[k] || !bag[k].length) bag[k] = a.slice().sort(() => Math.random() - .5); return bag[k].pop() || '';
  }

  // ---------- a hand ----------
  function deck9() {   // nine different cards from the phone's own random numbers
    const d = [...Array(52).keys()], u = new Uint32Array(1);
    for (let i = 0; i < 9; i++) { const n = 52 - i, top = 4294967296 - 4294967296 % n; do crypto.getRandomValues(u); while (u[0] >= top); const k = i + u[0] % n; [d[i], d[k]] = [d[k], d[i]]; }
    return d.slice(0, 9);
  }
  function deal() {
    const d = deck9(), s = Math.min(...S.chips);
    S.btn = 1 - S.btn; S.n++; S.from = S.chips.slice(); S.h = Duel.newHand(d, s);
    S.log = (S.log || []).slice(-99).concat({ n: S.n, b: S.btn, d, s, a: [] });   // for the review: about 60 bytes a hand, the last 100 hands
    if (S.h.over) pay();
    save();
  }
  function pay() {   // stacks after the hand
    const w = S.h.over.win * (seat(0) ? -1 : 1);
    S.chips = [r1(S.from[0] + w), r1(S.from[1] - w)];
    if (!S.chips[0] || !S.chips[1]) { const [a, b] = rec(F); T.rec[F.who] = S.chips[0] ? [a + 1, b] : [a, b + 1]; if (S.log) T.last = { who: F.who, log: S.log }; }
  }
  async function start() {   // a new hand comes out, then play
    const h = S.h, o = h.over;
    msg(''); say(0, ''); say(1, ''); ['reset'].forEach(t => { face(0, t); face(1, t); });
    look = { left: [0, 1].map(p => r1(S.from[p] - h.put[seat(p)])), bet: [0, 1].map(p => h.put[seat(p)]), pot: 0, board: 0, show: false, turn: -1 };
    el('Acts').innerHTML = ''; el('Cards').dataset.n = ''; paint(); sfx(S.n === 1 ? 'bell' : 'deal');
    await wait(650);
    if (o) { await street(0); return ended(); }
    play();
  }
  async function play() {
    while (!S.h.over) {
      look.turn = who(S.h.turn); paint();
      if (look.turn === 0) return ask();
      el('Acts').innerHTML = ''; msg(name(F) + ' is thinking…'); face(1, 'think'); face(0, 'lookR');
      await wait(60);                                   // let the face change before the network works
      const t = performance.now(), slot = Duel.think(ai, S.h, F);
      await wait(Math.max(0, 650 + Math.random() * 600 - (performance.now() - t)));
      msg(''); await move(slot);
    }
    ended();
  }
  // an action (0 fold, 1 check or call, above 1 = chips over the whole hand) in words, before it is played
  function tell(h, x) {
    const op = h.put[1 - h.turn], first = !!h.street && !h.raises, to = r1((x > 1 ? x : op) - h.base);
    const kind = !x ? 'fold' : x === 1 ? op - h.put[h.turn] > 1e-6 ? 'call' : 'check' : x >= h.stack - 1e-6 ? 'jam' : 'raise';
    return { kind, to, first, label: { fold: 'Fold', check: 'Check', call: 'Call', jam: 'All-in ' + bb(to), raise: (first ? 'Bet ' : 'Raise to ') + bb(to) }[kind] };
  }
  // one action: the rules first (and saved), then the show
  async function move(slot, size) {
    const h = S.h, p = who(h.turn), s0 = h.street, x = size != null ? r1(size) : slot < 2 ? slot : Duel.menu(h)[slot], { kind, to, first, label } = tell(h, x), g = S.log && S.log[S.log.length - 1];
    if (g && g.n === S.n) g.a.push(x);
    Duel.act(h, slot, size); if (h.over) pay(); save();
    look.turn = -1;
    if (kind !== 'fold' && kind !== 'check') { look.bet[p] = to; look.left[p] = r1(S.from[p] - h.put[seat(p)]); }
    const line = p && Math.random() < (kind === 'jam' ? 1 : .45) ? talk(kind === 'raise' && h.raises > 1 ? 'big' : kind) : '';
    say(1 - p, ''); say(p, label + (line ? '\n' + line : ''), kind);
    sfx(kind === 'raise' && !first && h.raises > 1 ? 'raise3' : { fold: 'fold', check: 'check', call: 'call', raise: 'raise', jam: 'allin' }[kind]);
    face(p, { fold: 'fold', check: 'nod', call: 'nod', raise: 'raise', jam: p ? 'slam' : 'raise' }[kind]); if (line) voice(LINES[F.who] ? F.who : 'Dex', kind === 'fold' ? 'sigh' : 'hmm');
    if (kind === 'jam') { buzz([60, 40, 110]); banner('ALL IN'); face(1 - p, 'wow'); }
    paint(); await wait(kind === 'jam' ? 1300 : line ? 1000 : 600);
    if (h.over || h.street !== s0) await street(h.over ? 0 : Duel.board(h).length);
  }
  function banner(t) { const b = document.createElement('div'); b.className = 'twBan'; b.textContent = t; box.appendChild(b); setTimeout(() => b.remove(), 1250); }
  // chips go to the middle, then the next cards; n = 0: the hand is over
  async function street(n) {
    const h = S.h, o = h.over, low = Math.min(...h.put);
    if (o) for (const p of [0, 1]) { const extra = r1(h.put[seat(p)] - low); if (extra > 0) { look.left[p] = r1(look.left[p] + extra); look.bet[p] = r1(look.bet[p] - extra); } }   // what nobody called goes back
    paint();
    if (look.bet[0] || look.bet[1]) { [0, 1].forEach(p => el('B' + p).classList.add('sweep')); sfx('call'); await wait(380); }
    look.bet = [0, 0]; look.pot = r1(2 * (o ? low : h.base)); paint();
    if (!o) { say(0, ''); say(1, ''); look.board = n; paint(); sfx('flip'); face(any([0, 1]), any(['lookL', 'nod', 'sus', 'lookR'])); return wait(n === 3 ? 650 : 450); }
    if (!o.shown) return;
    look.show = true; paint(); sfx('flip'); await wait(700);
    while (look.board < 5) { look.board = look.board < 3 ? 3 : look.board + 1; paint(); sfx('flip'); face(0, 'nervous'); face(1, 'nervous'); await wait(look.board === 3 ? 1000 : 1150); }   // all-in: the rest comes card by card
  }
  function ended() {
    const h = S.h, o = h.over, w = r1(o.win * (seat(0) ? -1 : 1)), cat = p => CAT[o.value[seat(p)] >> 20], out = !S.chips[0] || !S.chips[1];
    look.turn = -1; settle();
    const pot = el('Pot'); pot.className = w > 0 ? 'to0' : w < 0 ? 'to1' : ''; setTimeout(() => { pot.className = ''; }, 900);
    slant(S.chips[0] / bank());
    msg(!w ? `Split pot · ${cat(0)}` : (w > 0 ? 'You win ' : name(F) + ' wins ') + bb(Math.abs(w)) + 'bb' + (o.shown ? ' · ' + cat(w > 0 ? 0 : 1) : ''));
    if (o.shown) { say(0, cat(0), 'cat'); say(1, cat(1), 'cat'); }
    sfx(w > 0 ? 'good' : w < 0 ? 'bad' : 'mix'); const big = Math.abs(w) >= 10;
    face(0, w > 0 ? big ? 'cheer' : 'correct' : w < 0 ? big ? 'cry' : 'wrong' : 'shrug'); face(1, w < 0 ? big ? 'laugh' : 'smug' : w > 0 ? big ? 'cry' : 'sus' : 'shrug');
    el('Acts').innerHTML = `<div class="twRow">${S.log && S.log.length ? '<button class="act" data-rev>Review</button>' : ''}<button class="act go" data-next>${out ? 'See result' : 'Next hand'}</button></div>`;
  }

  // ---------- your move ----------
  let lim = null, to = 0, off = 0, verb = '';
  function ask() {
    const h = S.h, m = Duel.menu(h), op = h.put[1 - h.turn], call = r1(op - h.put[h.turn]), pre = !h.street;
    lim = Duel.range(h); off = h.base; verb = pre || h.raises ? 'Raise' : 'Bet';
    let html = '';
    if (lim) {
      const fix = x => Math.min(lim[1], Math.max(lim[0], r1(x))), pct = f => fix(op + f * 2 * op);
      const q = (pre && !h.raises ? [['2bb', fix(2)], ['2.5bb', fix(2.5)], ['3.5bb', fix(3.5)]] : [['⅓ pot', pct(1 / 3)], ['¾ pot', pct(.75)], ['1¼ pot', pct(1.25)]]).filter(([, x]) => x < lim[1]);
      q.push(['All-in', lim[1]]);
      html = `<div class="twRow q">${q.map(([n, x]) => `<button data-to="${x}">${n}</button>`).join('')}</div>` +
        (lim[1] > lim[0] ? `<div class="twRow z"><button data-d="-.5" aria-label="Smaller">−</button><input id="twSize" type="range" min="0" max="1000" aria-label="Size"><button data-d=".5" aria-label="Bigger">+</button></div>` : '');
    }
    el('Acts').innerHTML = html + `<div class="twRow">${m[0] != null ? '<button class="act fold" data-s="0">Fold</button>' : ''}<button class="act call" data-s="1">${call > 0 ? `Call <small>${bb(call)}</small>` : 'Check'}</button>${lim ? '<button class="act raise" data-raise></button>' : ''}</div>`;
    if (lim) size(m[3] != null ? m[3] : m[2] != null ? m[2] : lim[1]);
    msg('Your move'); sfx('turn');
  }
  function size(x, drag) {   // x = chips over the whole hand; the slider moves in even ratios, so small bets are as easy to hit as big ones
    const [lo, hi] = lim, a = lo - off, b = hi - off; to = Math.min(hi, Math.max(lo, r1(x)));
    const z = $('#twSize'), now = r1(to - off); if (z) { if (!drag) z.value = Math.round(1000 * Math.log(now / a) / Math.log(b / a)); z.style.setProperty('--p', z.value / 10 + '%'); }
    box.querySelector('[data-raise]').innerHTML = `${to >= hi ? 'All-in' : verb} <small>${bb(now)}</small>`;
    box.querySelectorAll('.q button').forEach(q => q.classList.toggle('on', Math.abs(q.dataset.to - to) < .05));
  }
  el('Acts').oninput = e => { const [lo, hi] = lim, a = lo - off, v = +e.target.value; size(v >= 1000 ? hi : off + a * ((hi - off) / a) ** (v / 1000), true); };
  el('Acts').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('rev' in d) { sfx('tap'); return review({ who: F.who, log: S.log }, S.log.length - 1); }
    if ('next' in d) { sfx('tap'); if (!S.chips[0] || !S.chips[1]) return finale(); deal(); return start(); }
    if (d.to) { sfx('tap'); return size(+d.to); }
    if (d.d) { sfx('tap'); return size(to + +d.d); }
    el('Acts').innerHTML = ''; msg(''); buzz(12);
    ('raise' in d ? move(null, to) : move(+d.s)).then(play);
  };

  // ---------- match ----------
  function finale() {
    const win = !!S.chips[0], E = el('End'), hands = S.n + (S.n === 1 ? ' hand' : ' hands'), up = win && FLOORS[FLOORS.indexOf(F) + 1], [w, l] = rec(F); el('Acts').innerHTML = ''; msg(''); say(0, ''); say(1, '');
    box.classList.add('end', win ? 'win' : 'lose');
    E.querySelector('b').textContent = win ? 'YOU WIN' : 'BUSTED';
    E.querySelector('p').textContent = win ? up ? `${name(F)} is out after ${hands}. ${floor(F)} cleared.` : 'The Dealer is out. You beat the tower!' : `${name(F)} took your whole stack in ${hands}.`;
    E.querySelector('.twSc small').textContent = win ? 'Stack won' : 'Your stack'; E.querySelector('.twSc b').textContent = bb(S.chips[0]) + 'bb';
    E.querySelector('span').textContent = `You ${w} - ${l} ${name(F)}`;
    el('EndRev').hidden = !(T.last && T.last.log && T.last.log.length); const A = el('Again'); A.textContent = up ? `Next: ${name(up)} · ${floor(up)}` : 'Rematch'; A.classList.toggle('up', !!up); A.onclick = () => { sfx('tap'); up ? duel(up) : fresh(); };
    confetti('#twEnd', win ? 30 : 0); jingle(win); riv && riv.then(r => { const v = r[win ? 0 : 1]; try { v && v.resizeDrawingSurfaceToCanvas((window.devicePixelRatio || 1) * 1.5); } catch (e) {} });
    const id = run, mood = n => { if (id !== run) return; face(win ? 0 : 1, ['cheer', 'laugh', 'smug'][n % 3]); face(win ? 1 : 0, ['cry', 'sink', 'shake'][n % 3]); setTimeout(mood, 3200, n + 1); }; mood(0);
    info();
  }
  function fresh() {
    clear(); S = { chips: [F.bb, F.bb], btn: Math.random() < .5 ? 0 : 1, n: 0 };
    deal(); banner('VS ' + name(F).toUpperCase()); start();
  }
  function clear() { run++; confetti('#twEnd', 0); box.classList.remove('end', 'win', 'lose', 'list'); el('Acts').innerHTML = ''; msg(''); say(0, ''); say(1, ''); }
  // sit down on a floor: go on with its match, or begin one
  let foe = '';
  function duel(f) {
    clear(); const id = run; if (F !== f) bag = {}; F = f; S = null; slant(.5);
    ['Board', 'FoeCards', 'Cards'].forEach(k => { el(k).innerHTML = ''; el(k).dataset.n = ''; }); [0, 1].forEach(p => { el('B' + p).innerHTML = ''; el('B' + p).dataset.t = ''; });
    // white or dark words on the fruit's colour, whichever reads better
    const [r, g, b] = [1, 3, 5].map(i => parseInt(f.color.slice(i, i + 2), 16)); box.style.setProperty('--his', f.color); box.style.setProperty('--ink', r * .299 + g * .587 + b * .114 > 150 ? '#1B1A17' : '#FFFDF8');
    if (foe !== f.who) {
      const old = riv, hero = old ? old.then(r => { r[1] && r[1].cleanup(); return r[0]; }) : makeRive(el('Hero'), 'F_Hero', 'State Machine 1', true); foe = f.who;
      riv = hero.then(h => makeRive(el('Foe'), 'F_' + f.who, 'State Machine 1', true).then(v => [h, v]));
    }
    sync(); msg('Shuffling…');
    load().then(() => {
      if (id !== run) return; msg(''); S = T.m[f.who] || null;
      if (!S) return fresh();
      settle(); S.h.over ? ended() : play();
    }).catch(() => { if (id !== run) return; msg('Could not load. Check your connection.'); el('Acts').innerHTML = '<div class="twRow"><button class="act go" id="twRetry">Try again</button></div>'; $('#twRetry').onclick = e => { e.stopPropagation(); duel(f); }; });
  }

  // ---------- hand review (screen: review.js) ----------
  // m = {who, log}. Under each of your decisions stands, small, what the dealer (the network at full strength) would do there: a strong player's view, not a
  // solver's, and never a grade. Until the match is over the fruit's cards stay hidden unless they were shown; what its habit was comes out once its floor is beaten.
  function review(m, at = -1) {
    const f = FLOORS.find(x => x.who === m.who), running = T.m[m.who], done = !(running && running.log === m.log), id = run;
    Promise.all([load(), window.BC_REVIEW || loadJS('review.js')]).then(() => id === run && (BC_REVIEW.open(box, { title: 'You vs ' + name(f), note: beaten(f) ? f.secret : '', count: m.log.length, at, hand: i => played(m.log[i], f, done), close: sync }), sync())).catch(() => {});
  }
  function played(g, f, done) {   // a saved hand in the form review.js reads
    const me = g.b ? 0 : 1, acts = [], pc = v => Math.round(v * 100);
    const h = Duel.replay(g, (h, x) => {
      const { kind, to } = tell(h, x), a = { seat: h.turn, street: h.street, kind: kind === 'jam' ? 'raise' : kind, to: kind === 'fold' ? 0 : to, allIn: (x > 1 ? x : h.put[1 - h.turn]) >= h.stack - 1e-6 && kind !== 'check' && !!x }; acts.push(a);
      if (h.turn !== me) return;
      const p = Duel.advice(ai, h), up = h.street && !h.raises ? 'Bet' : 'Raise';
      a.tip = 'Dealer: ' + [['Fold', p[0]], [h.put[1 - me] > h.put[me] ? 'Call' : 'Check', p[1]], [up, p[2] + p[3] + p[4]], ['All-in', p[5]]].filter(([, v]) => pc(v) > 0).sort((a, b) => b[1] - a[1]).map(([n, v]) => `${n} ${pc(v)}%`).join(' · ');
    });
    const o = h.over, w = r1(o.win);
    return { n: g.n, me, bb: 1, ante: 0, board: h.runout.slice(0, o.shown ? 5 : Duel.board(h).length), acts, net: [w, -w], shown: o.shown, made: o.shown ? o.value.map(v => CAT[v >> 20]) : null,
      seats: [0, 1].map(s => ({ name: name(f), pos: s ? 'BTN' : 'BB', start: g.s, post: Math.min(s ? .5 : 1, g.s), cards: s === me || done || o.shown ? h.cards[s] : null })) };
  }
  el('EndRev').onclick = () => { sfx('tap'); review(T.last); };

  // ---------- the floors ----------
  // the lowest floor not beaten yet is the big one; beaten floors can be played again
  let cast = null;
  function list() {
    clear(); const now = FLOORS.findIndex(f => !beaten(f)); box.classList.add('list');
    if (!cast) {
      el('List').innerHTML = '<h1>THE TOWER</h1><p></p>' + FLOORS.map((f, i) => `<button class="twFl" data-f="${i}" style="--c:${f.color}"><i></i><canvas></canvas><b>${i + 1}F</b><strong>${f.who === 'Dealer' ? 'The Dealer' : name(f)}</strong><small>${f.line}</small><em></em></button>`).reverse().join('') + '<button class="pill" id="twLast"></button>';
      $('#twLast').onclick = () => { sfx('tap'); review(T.last); };
      cast = Promise.all(FLOORS.map((f, i) => makeRive(el('List').querySelector(`[data-f="${i}"] canvas`), 'F_' + f.who, 'State Machine 1', true)));
    }
    el('List').querySelector('p').textContent = now < 0 ? 'All six floors beaten. Play any of them again.' : 'Six fruits. One table each. Heads-up.';
    FLOORS.forEach((f, i) => {
      const e = el('List').querySelector(`[data-f="${i}"]`), m = T.m[f.who], [w, l] = rec(f), can = isOpen(i);
      e.className = 'twFl' + (i === now ? ' now' : '') + (beaten(f) ? ' beat' : '') + (can ? '' : ' lock');
      e.querySelector('b').textContent = `${i + 1}F` + (w + l ? ` · ${w}-${l}` : ''); e.querySelector('small').textContent = f.line;
      e.querySelector('em').textContent = !can ? '🔒' : m ? `Continue · ${bb(m.chips[0])}bb` : i === now ? 'DUEL' : beaten(f) ? 'BEAT' : 'DUEL';
      e.querySelector('em').className = m || !beaten(f) ? can ? 'go' : '' : 'stamp';
    });
    $('#twLast').hidden = !T.last; if (T.last) $('#twLast').textContent = `Review last match · ${nick(T.last.who)}`;
    sync(); load().catch(() => {});   // the network comes in while the floors are on screen
  }
  el('List').onclick = e => {
    const b = e.target.closest('[data-f]'); if (!b) return; const i = +b.dataset.f;
    if (isOpen(i)) { sfx('tap'); return duel(FLOORS[i]); }
    sfx('fold'); cast.then(c => { if (!c[i]) return; c[i].play(); fire(c[i], 'shake'); }); b.querySelector('small').textContent = `Beat ${name(FLOORS[i - 1])} first`;
  };
  // only what is on screen moves: on the list the next fruit to beat, the others stand still
  function sync() {
    const on = !box.classList.contains('hidden') && !box.classList.contains('rvOn'), L = box.classList.contains('list'), now = FLOORS.findIndex(f => !beaten(f));
    cast && cast.then(c => c.forEach((r, i) => { if (!r) return; stand(r, i !== now); r.play(); if (!on || !L) r.pause(); else if (i !== now) setTimeout(() => box.classList.contains('list') && r.pause(), 400); }));
    riv && riv.then(r => r.forEach(v => v && (on && !box.classList.contains('list') ? v.play() : v.pause())));
  }
  function open() {
    $$('.screen').forEach(s => s.classList.toggle('hidden', s !== box)); current = 'tower'; paintMute();
    if (!T) {
      const s = store.get().tower; T = s && s.m ? s : { m: {}, rec: {} };
      if (s && s.v === 1) { T.rec.Mika = [s.w, s.l]; if (s.h && s.chips[0] && s.chips[1]) T.m.Mika = { chips: s.chips, btn: s.btn, n: s.n, from: s.from, h: s.h }; }   // up to bc-v311 the grape was the only opponent
    }
    list();
  }
  const leave = () => { if (box.classList.contains('rvOn')) { sfx('tap'); return BC_REVIEW.back(); } if (!box.classList.contains('list')) return list(); run++; go('home'); };
  const paintMute = () => { el('Mute').textContent = opt('sfx') || opt('music') ? '🔊' : '🔇'; };
  el('Back').onclick = leave; el('Leave').onclick = leave;
  el('Mute').onclick = () => { $('#mute').onclick(); paintMute(); };
  new MutationObserver(() => { const h = box.classList.contains('hidden'); if (h !== sync.h) { sync.h = h; sync(); } }).observe(box, { attributes: true, attributeFilter: ['class'] });
  window.BC_TOWER = { open, get state() { return S; } };
})();
