// Fruit Cup (user 12-29): a whole six-player tournament, you + five fruits, last one standing lifts the cup (no ICM, no prizes).
// Rules, blinds, side pots, the fruits' play and a referee live in lib/cup.js (checked by tools/test/cup_check.js); this file is only the screen.
// Before the flop you pick the solver's own sizes (data/tourney.json, nearest stack); after it any size. At the end: finishing order + hand review (review.js).
'use strict';
(() => {
  const box = $('#cup'), W = 390;
  // seats clockwise from you, the same places as the preflop tables (app.js GEO); call = the fruit's mild style in heads-up pots
  // (share of its turns it just checks or calls; The Tower's floors x 0.3, so nobody is extreme)
  const FRUITS = [
    { name: 'You' },
    { name: 'Jun', x: 38, head: 372, S: 164, bx: 100, by: 404, call: .21, color: '#A9C25A' },
    { name: 'Theo', x: 84, head: 214, S: 132, bx: 126, by: 300, call: .03, color: '#F6B82E' },
    { name: 'Mika', x: 195, head: 152, S: 116, bx: 195, by: 262, call: .15, color: '#9B6BE0' },
    { name: 'Dex', x: 306, head: 214, S: 132, bx: 264, by: 300, call: .1, color: '#4A6FE0' },
    { name: 'Rosa', x: 352, head: 372, S: 164, bx: 290, by: 404, call: .06, color: '#E5484D' }
  ];
  const CAT = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
  const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
  const css = document.createElement('style');
  css.textContent = `
#cup{background:#2A2036;overflow:hidden}#cup .cpBg{position:absolute;left:0;top:-11px;width:390px;height:844px}
#cup .tags{z-index:21}#cpLv{background:#FFE08A!important;border-width:3px;box-shadow:2px 2px 0 #1B1A17}
#cpCam{position:absolute;left:0;top:40px;width:390px;height:804px;overflow:hidden}#cup .cpFelt{transform-origin:0 222px;transform:scaleY(1.27)}#cpCam canvas.fr{position:absolute;transition:opacity .3s}
#cpPot{position:absolute;left:120px;width:150px;top:384px;text-align:center;font:800 18px 'Caveat',cursive}
#cpBoard{position:absolute;left:0;right:0;top:318px;display:flex;justify-content:center;gap:5px;z-index:3}#cpBoard .bcard{width:40px;height:56px}#cpBoard .bcard b{font-size:20px}#cpBoard .bcard i{font-size:16px}#cpBoard .bcard.still{animation:none}
#cpShow .sc{position:absolute;transform:translateX(-50%);display:flex;gap:2px;z-index:6}#cpShow .bcard{width:30px;height:42px;border-width:2px;animation:none}#cpShow .bcard b{font-size:15px}#cpShow .bcard i{font-size:12px}
#cpShow .sc.win .bcard{box-shadow:0 0 0 3px #FFE08A,2px 2px 0 #1B1A17}
#cpHand{position:absolute;left:0;top:560px;width:390px;height:170px;pointer-events:none}
#cpHand .card{position:absolute;top:20px;width:84px;height:118px;border-radius:12px;border:3px solid #1B1A17;background:#FFFDF8;box-shadow:3px 3px 0 rgba(27,26,23,.25);display:flex;flex-direction:column;align-items:center;justify-content:center;animation:dealin .35s ease-out backwards}
#cpHand .card b{font-size:40px;line-height:1}#cpHand .card i{font-style:normal;font-size:30px;line-height:1}#cpHand .card.r{color:#D3122F}
#cpHand .card:first-child{left:105px;transform:rotate(-9deg) translateY(14px)}#cpHand .card:last-child{left:201px;transform:rotate(8deg) translateY(14px);animation-delay:.08s}
#cpHand.fold .card{opacity:.45;filter:grayscale(.6)}
#cpMsg{position:absolute;left:0;right:0;top:520px;text-align:center;z-index:12;pointer-events:none}#cpMsg span{display:inline-block;background:#FFFDF8;border:2.5px solid #1B1A17;border-radius:12px;padding:3px 12px;font-weight:800;font-size:15px;box-shadow:2px 2px 0 #1B1A17}#cpMsg span:empty{display:none}
#cpActs{position:absolute;left:14px;right:14px;bottom:16px;display:grid;gap:9px;z-index:20}
#cpActs .twRow .act{font-size:17px}#cpActs .twRow .act small{font-size:14px}
.ntag.out{opacity:.6;background:#D9D3C7}.ntag.out .stk{color:#6E695E}
#cup.rvOn :is(.tags,#cpActs,#cpMsg,#cpInfo,#cpMute){display:none}
#cpPage{position:absolute;inset:0;z-index:40;background:#FFF5E6;display:none;flex-direction:column;align-items:center;padding:18px 18px 0;overflow-y:auto;color:#1B1A17}
#cup.page #cpPage{display:flex}
#cpPage .back{position:absolute;left:12px;top:12px}
#cpPage h1{font:900 46px/1 'Space Grotesk',sans-serif;margin:56px 0 6px;letter-spacing:1px}
#cpPage .sub{font-size:14px;color:#6E675E;margin-bottom:14px;text-align:center}
.cpRow{display:flex;gap:6px;margin:6px 0 14px}
.cpRow div{width:62px;height:80px;border:3px solid #1B1A17;border-radius:14px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;font:700 12px 'Space Grotesk',sans-serif;padding-bottom:4px;position:relative;overflow:hidden}
.cpRow canvas{position:absolute;left:3px;top:0;width:50px;height:50px}
.cpBox{width:100%;background:#fff;border:3px solid #1B1A17;border-radius:18px;padding:12px 14px;margin-bottom:12px;box-shadow:4px 4px 0 #1B1A17}
.cpBox h3{margin:0 0 6px;font-size:16px}.cpBox ul{margin:0;padding-left:18px}.cpBox li{margin:3px 0;font-size:14px}
.cpBox table{width:100%;border-collapse:collapse;font-size:14px}.cpBox td{padding:4px 2px;border-bottom:1px dashed #DDD3C4}.cpBox td:last-child{text-align:right}
.cpBox .mk{display:inline-block;min-width:22px;text-align:center;border-radius:8px;background:#F3E6CC;padding:0 4px;font-weight:800;margin-right:4px}.cpBox tr.me td{font-weight:800}
.cpGo{margin:6px 0 10px;background:#FF5A36;color:#fff;font:800 22px 'Space Grotesk',sans-serif;border:3px solid #1B1A17;border-radius:16px;padding:12px 0;width:240px;box-shadow:4px 4px 0 #1B1A17}
.cpAlt{background:#FFFDF8;color:#1B1A17;font-size:18px}
`;
  document.head.appendChild(css);
  const felt = $('#felt').outerHTML.replace('id="felt"', 'class="cpFelt" style="position:absolute;left:0;top:0"');
  box.innerHTML = `<div class="topbar"><button class="icon" id="cpBack">‹</button><div class="chipL" id="cpInfo"></div><span></span><button class="icon" id="cpMute">🔊</button></div>
    <div class="tags"><span class="tag" id="cpLv"></span><span class="tag" id="cpLeft"></span></div>
    <div id="cpCam"><canvas class="cpBg" width="780" height="1688"></canvas><div id="cpSeats"></div>${felt}<div id="cpBoard"></div><div id="cpPot"></div><div id="cpBets"></div><div id="cpTags"></div><div id="cpShow"></div></div>
    <div id="cpHand"></div><div id="cpMsg"><span></span></div><div id="cpActs"></div>
    <div id="cpPage"></div>`;
  const el = id => $('#cp' + id);
  let C = null, G = null, ai = null, run = 0, bgR = null, rivs = null, look = { bub: {} };
  const bb = x => { const v = x / G.hand.bb; return String(v >= 10 ? Math.round(v * 10) / 10 : Math.round(v * 100) / 100); };
  const wait = ms => { const id = run; return new Promise(r => setTimeout(() => id === run && r(), ms)); };
  const msg = t => { el('Msg').firstChild.textContent = t || ''; };
  const name = s => s ? nick(FRUITS[s].name) : 'You';
  const face = (s, t) => rivs && s && rivs.then(r => r[s] && fire(r[s], t));
  const save = () => { C.g = G && !Cup.over(G) && G.seats[0].chips ? Object.assign({}, G, { data: null }) : null; store.set({ cup: C }); };

  // ---------- loading ----------
  let loading = null;
  const load = () => loading || (loading = Promise.all([loadJS('lib/tower_net.js'), loadJS('tower_ai.js'), loadJS('lib/cup.js'), loadJS('review.js').catch(() => null), loadData('tourney')]).then(([, , , , sp]) => loadJS('lib/duel.js').then(() => {
    const s = atob(window.TOWER_AI), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    window.TOWER_AI = null; ai = new Tower(u.buffer); load.data = Cup.indexSpots(sp);
  })).catch(e => { loading = null; throw e; }));

  // ---------- drawing ----------
  const card = (c, cls = 'bcard') => `<div class="${cls}${c & 1 ^ c >> 1 & 1 ? ' r' : ''}"><b>${['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'][c >> 2]}</b><i>${'♣♦♥♠'[c & 3]}</i></div>`;
  const posTag = p => `<em class="p-${p}">${p}</em>`;
  function seatsUp() {
    if (rivs) return;
    const box2 = el('Seats');
    rivs = Promise.all(FRUITS.map((f, s) => {
      if (!s) return null;
      const c = document.createElement('canvas'); c.className = 'fr'; c.width = c.height = 400; box2.appendChild(c); f.cv = c;
      c.style.width = c.style.height = f.S + 'px'; c.style.left = (f.x - f.S / 2) + 'px'; c.style.top = (f.head - 125 * f.S / 400) + 'px';
      return makeRive(c, f.name);
    }));
    makeBg($('#cup .cpBg'), 'TableBG').then(r => { bgR = r; if (box.classList.contains('hidden') && r) r.pause(); });
  }
  function paint() {
    const H = G.hand, lvl = Math.floor((H.no - 1) / Cup.EVERY), left = Cup.alive(G).length + (H.over ? 0 : 0), next = Cup.EVERY - (H.no - 1) % Cup.EVERY;
    el('Info').textContent = 'Hand ' + H.no;
    el('Lv').innerHTML = `Lv ${lvl + 1} · ${H.sb}/${H.bb}`;
    el('Left').textContent = `${Cup.alive(G).length} left · next level in ${next} hand${next > 1 ? 's' : ''}`;
    let tags = '', bets = '', show = '';
    FRUITS.forEach((f, s) => {
      const st = G.seats[s], inHand = H.alive.includes(s), p = H.pos[s];
      const stack = st.chips, chips = inHand && H.bet[s] ? H.bet[s] : 0;
      const g = s ? f : { x: 195, bx: 195, by: 452 };
      if (chips) bets += `<div class="bet${look.last === s ? ' in' : ''}" style="left:${g.bx}px;top:${g.by - 14}px"><div class="stk">${chipStack(chips >= 10 * H.bb ? 4 : chips >= 2 * H.bb ? 3 : 2)}</div><span class="amt">${bb(chips)}</span></div>`;
      if (s === H.btnSeat) { const x = s ? g.bx + (g.x - g.bx) * 0.22 + (g.bx < 195 ? 24 : g.bx > 195 ? -24 : 34) : 252, y = s ? g.by + (g.bx === 195 ? 4 : 22) : 446; bets += `<div class="dbtn still" style="left:${Math.round(x)}px;top:${Math.round(y)}px"><b>D</b></div>`; }
      if (!s) { tags += `<div class="ntag me" style="left:195px;top:492px">You${p ? posTag(p) : ''}<b class="stk">${st.place && !inHand ? 'OUT · ' + ORD[st.place] : bb(stack) + 'bb'}</b></div>`; return; }
      const ty = f.head - 46 * f.S / 400 - 40;
      if (f.cv) f.cv.style.opacity = st.place > 1 && !inHand ? 0 : 1;
      if (st.place > 1 && !inHand) {
        tags += `<div class="chair" style="left:${f.x}px;top:${f.head}px;width:${f.S * 0.42}px"></div><div class="ntag out" style="left:${f.x}px;top:${ty}px">${name(s)}<b class="stk">OUT · ${ORD[st.place]}</b></div>`;
        return;
      }
      tags += `<div class="ntag${H.folded[s] ? ' fold' : ''}" style="left:${f.x}px;top:${ty}px">${name(s)}${p ? posTag(p) : ''}<b class="stk">${bb(stack)}bb</b></div>`;
      const b = look.bub[s]; if (b) tags += `<div class="bub ${b[1]}" style="left:${Math.min(350, Math.max(40, f.x))}px;top:${ty - 28}px">${b[0]}</div>`;
      if (look.show && look.show[s]) show += `<div class="sc${look.win && look.win.includes(s) ? ' win' : ''}" style="left:${f.x}px;top:${ty + 44}px">${H.cards[s].map(c => card(c)).join('')}</div>`;
    });
    if (look.bub[0]) tags += `<div class="bub ${look.bub[0][1]}" style="left:195px;top:464px">${look.bub[0][0]}</div>`;
    el('Bets').innerHTML = bets; el('Tags').innerHTML = tags; el('Show').innerHTML = show;
    const pot = H.alive.reduce((a, s) => a + H.put[s] - (H.over ? 0 : H.bet[s]), 0) + H.dead;
    el('Pot').textContent = look.potTxt || (pot ? 'Pot ' + bb(pot) + 'bb' : '');
    const n = look.board || 0, B = el('Board');
    if (B.dataset.k !== H.no + ':' + n) { const old = B.dataset.k && B.dataset.k.split(':')[0] === String(H.no) ? +B.dataset.k.split(':')[1] : 0; B.innerHTML = H.board.slice(0, n).map((c, i) => card(c, 'bcard' + (i < old ? ' still' : ''))).join(''); B.dataset.k = H.no + ':' + n; }
    const M = el('Hand');
    if (M.dataset.k !== String(H.no)) { M.dataset.k = H.no; M.innerHTML = H.alive.includes(0) ? H.cards[0].map(c => card(c, 'card')).join('') : ''; }
    M.classList.toggle('fold', !!H.folded[0]);
  }

  // ---------- a hand ----------
  const label = (H, s, a, cur) => {
    if (a.kind === 'fold') return ['Fold', 'fold'];
    if (a.kind === 'check') return ['Check', 'call'];
    if (a.kind === 'call') return [(a.all ? 'All-in ' : 'Call ') + bb(a.to), a.all ? 'jam' : 'call'];
    return [(a.all ? 'All-in ' : !cur && H.street ? 'Bet ' : 'Raise to ') + bb(a.to), a.all ? 'jam' : 'raise'];
  };
  async function deal() {
    Cup.startHand(G); C.hands.push(null); save();
    look = { bub: {}, board: 0 }; el('Acts').innerHTML = ''; msg('');
    paint(); sfx(G.hand.no === 1 ? 'bell' : 'deal');
    if (G.hand.no > 1 && (G.hand.no - 1) % Cup.EVERY === 0) { banner('BLINDS UP · ' + G.hand.sb + '/' + G.hand.bb); await wait(900); }
    await wait(500); play();
  }
  async function play() {
    const H = G.hand;
    while (!H.over) {
      look.board = [0, 3, 4, 5][H.street]; paint();
      if (H.turn === 0) return ask();
      const s = H.turn, fast = !H.alive.includes(0) || H.folded[0];
      msg(name(s) + ' is thinking…'); face(s, 'think');
      await wait(fast ? 250 : 500 + Math.random() * 500);
      msg(''); await move(Cup.think(G, ai, Math.random, FRUITS[s].call));
    }
    ended();
  }
  async function move(o) {
    const H = G.hand, s = H.turn, s0 = H.street, cur = H.cur;
    Cup.act(G, o, o.verb); save();
    const a = H.log[H.log.length - 1], [t, k] = label(H, s, a, cur);
    look.bub = { [s]: [t, k] }; look.last = s;
    sfx({ fold: 'fold', call: 'call', raise: 'raise', jam: 'allin' }[k] || 'check');
    face(s, { fold: 'fold', call: 'nod', raise: 'raise', jam: 'slam' }[k]);
    if (k === 'jam') { buzz([60, 40, 110]); banner('ALL IN'); }
    paint(); await wait(k === 'jam' ? 1100 : (H.folded[0] || !H.alive.includes(0)) ? 260 : 520);
    if (H.over || H.street !== s0) {
      look.bub = {}; paint();
      if (!H.over) { look.board = [0, 3, 4, 5][H.street]; sfx('flip'); paint(); await wait(H.street === 1 ? 650 : 450); }
    }
  }
  async function ended() {
    const H = G.hand, O = H.over, n = O.board.length;
    el('Acts').innerHTML = '';
    if (O.shown) {
      look.show = {}; Cup.live(H).forEach(s => look.show[s] = 1);
      paint(); sfx('flip'); await wait(600);
      while ((look.board || 0) < 5) { look.board = (look.board || 0) < 3 ? 3 : look.board + 1; paint(); sfx('flip'); await wait(look.board === 3 ? 900 : 1000); }
    }
    // a pot only one player is in (the chips nobody could call) is a refund, not a win: only contested pots name winners (user 12-29)
    const got = {}; O.pots.filter(p => !O.shown || p.who.length > 1).forEach(p => { const best = O.shown ? Math.max(...p.who.map(s => O.value[s])) : 0, w = O.shown ? p.who.filter(s => O.value[s] === best) : p.who; w.forEach(s => got[s] = (got[s] || 0) + p.amt / w.length); });
    const won = Object.keys(got).map(Number).sort((a, b) => got[b] - got[a]);
    look.win = won; look.bub = {};
    won.forEach(s => look.bub[s] = [O.shown ? CAT[O.value[s] >> 20] : 'Wins', 'call']);
    const net = s => O.won[s] - H.put[s] - (s === H.bbSeat ? H.ante : 0);
    const split = O.pots.some(p => (!O.shown || p.who.length > 1) && p.who.filter(s => !O.shown || O.value[s] === Math.max(...p.who.map(x => O.value[x]))).length > 1);
    msg(split ? 'Split pot' : (won[0] ? name(won[0]) + ' wins ' : 'You win ') + bb(Math.round(got[won[0]])) + 'bb' + (O.shown ? ' · ' + CAT[O.value[won[0]] >> 20] : ''));
    look.potTxt = ' '; paint(); look.potTxt = '';
    sfx(won.includes(0) ? 'good' : H.alive.includes(0) && !H.folded[0] ? 'bad' : 'mix');
    won.forEach(s => face(s, 'cheer')); H.alive.filter(s => s && !won.includes(s) && net(s) < 0 && !H.folded[s]).forEach(s => face(s, 'cry'));
    C.hands[C.hands.length - 1] = record(H);
    O.busted.forEach(s => { if (s) { banner(name(s).toUpperCase() + ' IS OUT'); face(s, 'sink'); } });
    save();
    const done = Cup.over(G) || G.seats[0].chips === 0;
    if (done) { el('Acts').innerHTML = `<div class="twRow"><button class="act go" data-end>${G.seats[0].chips ? 'Lift the cup' : 'See result'}</button></div>`; return; }
    el('Acts').innerHTML = `<div class="twRow"><button class="act go" data-next>Next hand</button></div>`;
    await wait(H.alive.includes(0) && !H.folded[0] ? 2600 : 1500);
    if (el('Acts').querySelector('[data-next]')) deal();
  }
  // the hand for review.js (The Tower's format): chips everywhere, cards of seats nobody saw are left out
  function record(H) {
    const O = H.over, seats = H.alive.map(s => ({ name: name(s), pos: H.pos[s], start: H.start[s], post: H.post[s] || 0, cards: s === 0 || (O.shown && !H.folded[s]) ? H.cards[s] : null })), at = s => H.alive.indexOf(s);
    return { n: H.no, me: at(0), bb: H.bb, seats, ante: H.ante, board: O.board, acts: H.log.map(a => ({ seat: at(a.seat), street: a.street, kind: a.kind, to: a.to, allIn: a.all })),
      net: H.alive.map(s => O.won[s] - H.put[s] - (s === H.bbSeat ? H.ante : 0)), shown: O.shown, made: H.alive.map(s => O.shown && !H.folded[s] ? CAT[O.value[s] >> 20] : null) };
  }
  function banner(t) { const b = document.createElement('div'); b.className = 'twBan'; b.textContent = t; box.appendChild(b); setTimeout(() => b.remove(), 1250); }

  // ---------- your move ----------
  let lim = null, to = 0, verb = '';
  function ask() {
    const H = G.hand, M = Cup.menu(G), L = M.L;
    look.board = [0, 3, 4, 5][H.street]; paint();
    let html = '';
    if (M.spot) {   // before the flop: the solver's own sizes, so the line stays inside the solved tree
      html = `<div class="twRow">${M.opts.map((o, i) => { const v = o.verb, sz = o.kind === 'call' ? L.toCall : o.kind === 'raise' ? o.to : 0;
        const all = o.kind === 'raise' ? o.to >= L.all : o.kind === 'call' && L.toCall >= G.seats[0].chips;
        const word = v === 'Limp' ? 'Call' : all ? 'All-in' : v; return `<button class="act ${o.kind === 'fold' ? 'fold' : o.kind === 'raise' ? 'raise' : 'call'}" data-o="${i}">${word}${sz ? ` <small>${bb(sz)}</small>` : ''}</button>`; }).join('')}</div>`;
      lim = null;
    } else {
      lim = L.min != null ? [L.min, L.all] : null; verb = H.street && !H.cur ? 'Bet' : 'Raise';
      if (lim) {
        const pot = H.alive.reduce((a, s) => a + H.put[s], 0) + H.dead + L.toCall, fix = x => Math.min(lim[1], Math.max(lim[0], Math.round(x)));
        const q = (H.street ? [['⅓ pot', fix(H.cur + pot / 3)], ['¾ pot', fix(H.cur + .75 * pot)], ['Pot', fix(H.cur + pot)]] : [['2.5x', fix(2.5 * H.cur)], ['3x', fix(3 * H.cur)], ['4x', fix(4 * H.cur)]]).filter(([, x]) => x < lim[1]);
        q.push(['All-in', lim[1]]);
        html = `<div class="twRow q">${q.map(([n, x]) => `<button data-to="${x}">${n}</button>`).join('')}</div>` +
          (lim[1] > lim[0] ? `<div class="twRow z"><button data-d="-1" aria-label="Smaller">−</button><input id="cpSize" type="range" min="0" max="1000" aria-label="Size"><button data-d="1" aria-label="Bigger">+</button></div>` : '');
      }
      html += `<div class="twRow">${L.toCall ? '<button class="act fold" data-k="fold">Fold</button>' : ''}<button class="act call" data-k="${L.toCall ? 'call' : 'check'}">${L.toCall ? `${L.toCall >= G.seats[0].chips ? 'All-in' : 'Call'} <small>${bb(L.toCall)}</small>` : 'Check'}</button>${lim ? '<button class="act raise" data-raise></button>' : ''}</div>`;
    }
    el('Acts').innerHTML = html; el('Acts').M = M;
    if (lim) size(H.street ? Math.round(H.cur + .5 * (H.alive.reduce((a, s) => a + H.put[s], 0) + H.dead)) : 3 * H.cur);
    msg('Your move'); sfx('turn');
  }
  function size(x, drag) {   // x = this street's total; the slider moves in even ratios, so small bets are as easy to hit as big ones
    const [lo, hi] = lim; to = Math.min(hi, Math.max(lo, Math.round(x)));
    const z = $('#cpSize'); if (z) { if (!drag) z.value = Math.round(1000 * Math.log(to / lo) / Math.log(hi / lo)); z.style.setProperty('--p', z.value / 10 + '%'); }
    box.querySelector('[data-raise]').innerHTML = `${to >= hi ? 'All-in' : verb} <small>${bb(to)}</small>`;
    box.querySelectorAll('#cpActs .q button').forEach(q => q.classList.toggle('on', +q.dataset.to === to));
  }
  el('Acts').oninput = e => { const [lo, hi] = lim, v = +e.target.value; size(v >= 1000 ? hi : lo * (hi / lo) ** (v / 1000), true); };
  el('Acts').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if ('next' in d) { sfx('tap'); return deal(); }
    if ('end' in d) { sfx('tap'); return finale(); }
    if (d.to) { sfx('tap'); return size(+d.to); }
    if (d.d) { sfx('tap'); return size(to + +d.d * G.hand.bb / 2); }
    const M = el('Acts').M; el('Acts').innerHTML = ''; msg(''); buzz(12);
    const o = d.o != null ? M.opts[+d.o] : 'raise' in d ? { kind: 'raise', to } : { kind: d.k };
    move(o).then(play);
  };

  // ---------- pages: start, end ----------
  function page(html) { box.classList.add('page'); el('Page').innerHTML = `<button class="icon back" id="cpOut">‹</button>` + html; $('#cpOut').onclick = leave; }
  function startPage() {
    run++; const r = C.rec;
    page(`<h1>FRUIT CUP</h1><div class="sub">You and five fruits. Blinds go up every ${Cup.EVERY} hands.<br>Last one standing lifts the cup.</div>
      <div class="cpRow">${FRUITS.slice(1).map(f => `<div style="background:${f.color}"><canvas width="200" height="200"></canvas>${nick(f.name)}</div>`).join('')}</div>
      <div class="cpBox"><h3>How it works</h3><ul><li>Everyone starts with <b>40bb</b>, BB ante.</li><li>Lose all your chips and you are out.</li><li>About <b>15 minutes</b> a game.</li><li>After the game: finishing order and every hand to replay.</li></ul></div>
      <div class="cpBox"><h3>Your record</h3><table><tr><td>Cups played</td><td><b>${r.played}</b></td></tr><tr><td>Cups won</td><td><b>${r.won}</b></td></tr><tr><td>Best finish</td><td><b>${r.best ? ORD[r.best] : '-'}</b></td></tr></table></div>
      ${C.g ? '<button class="cpGo" id="cpCont">Continue</button><button class="cpGo cpAlt" id="cpNew">New cup</button>' : '<button class="cpGo" id="cpNew">Play</button>'}`);
    const cvs = [...el('Page').querySelectorAll('.cpRow canvas')], mini = Promise.all(FRUITS.slice(1).map((f, i) => makeRive(cvs[i], f.name)));
    startPage.mini = mini;
    $('#cpNew').onclick = () => { sfx('tap'); begin(null); };
    if ($('#cpCont')) $('#cpCont').onclick = () => { sfx('tap'); begin(C.g); };
    load().catch(() => {});
  }
  function begin(saved) {
    const id = ++run; box.classList.remove('page'); startPage.mini && startPage.mini.then(r => r.forEach(v => v && v.cleanup())); startPage.mini = null;
    seatsUp(); msg('Shuffling…'); el('Acts').innerHTML = ''; el('Hand').innerHTML = ''; el('Hand').dataset.k = ''; el('Board').innerHTML = ''; el('Board').dataset.k = '';
    load().then(() => {
      if (id !== run) return; msg('');
      if (saved) { G = saved; G.data = load.data; }
      else { G = Cup.newGame(FRUITS.map(f => f.name)); G.data = load.data; C.hands = []; C.rec.played++; }
      if (!G.hand || G.hand.over) {
        if (G.hand && G.hand.over && (Cup.over(G) || !G.seats[0].chips)) return finale();
        return deal();
      }
      look = { bub: {}, board: [0, 3, 4, 5][G.hand.street] }; play();
    }).catch(() => { if (id !== run) return; msg('Could not load. Check your connection.'); el('Acts').innerHTML = '<div class="twRow"><button class="act go" id="cpRetry">Try again</button></div>'; $('#cpRetry').onclick = e => { e.stopPropagation(); begin(saved); }; });
  }
  // you are out (or won): the fruits left play on at once so every place is known
  function finale() {
    run++;
    let guard = 0;
    while (!Cup.over(G) && guard++ < 3000) { Cup.startHand(G); while (!G.hand.over) Cup.act(G, Cup.think(G, ai, Math.random, FRUITS[G.hand.turn].call)); }
    const me = G.seats[0].place, win = me === 1;
    if (win) C.rec.won++; if (!C.rec.best || me < C.rec.best) C.rec.best = me;
    const order = G.seats.map((s, i) => [s.place, i]).sort((a, b) => a[0] - b[0]);
    const mine = C.hands.filter(Boolean);
    C.last = mine; C.g = null; G.data = null; save();
    page(`<h1 style="margin-top:50px">${win ? '🏆 YOU WON!' : 'YOU FINISHED ' + ORD[me].toUpperCase()}</h1><div class="sub">${win ? 'The cup is yours' : 'Out'} after ${mine.length} hands.</div>
      <div class="cpBox"><h3>Final order</h3><table>${order.map(([p, i]) => `<tr${i ? '' : ' class="me"'}><td><span class="mk">${p}</span>${name(i)}</td><td>${p === 1 ? 'winner' : ''}</td></tr>`).join('')}</table></div>
      ${mine.length && window.BC_REVIEW ? `<button class="cpGo cpAlt" id="cpRev">Hand review · ${mine.length} hands</button>` : ''}
      <button class="cpGo" id="cpAgain">Play again</button>`);
    confetti('#cpPage', win ? 30 : 0); jingle(win);
    $('#cpAgain').onclick = () => { sfx('tap'); begin(null); };
    if ($('#cpRev')) $('#cpRev').onclick = () => review(mine);
  }
  // review.js (shared with The Tower) draws over the screen under the top bar; the end page comes back when it closes
  function review(hands) {
    sfx('tap'); box.classList.remove('page');
    BC_REVIEW.open(box, { title: 'Fruit Cup', note: 'Your hands, in order', count: hands.length, hand: i => hands[i], close: () => box.classList.add('page') });
  }
  function leave() {
    if (window.BC_REVIEW && box.classList.contains('rvOn') && BC_REVIEW.back()) return;
    if (box.classList.contains('page') && !el('Page').querySelector('#cpNew')) return startPage();
    if (!box.classList.contains('page')) { save(); return startPage(); }
    run++; go('home');
  }
  function open() {
    $$('.screen').forEach(s => s.classList.toggle('hidden', s !== box)); current = 'cup';
    C = Object.assign({ rec: { played: 0, won: 0, best: 0 }, hands: [], g: null }, store.get().cup || {});
    paintMute(); (window.Cup ? Promise.resolve() : loadJS('lib/cup.js')).then(startPage);
  }
  const paintMute = () => { el('Mute').textContent = opt('sfx') || opt('music') ? '🔊' : '🔇'; };
  el('Back').onclick = leave;
  el('Mute').onclick = () => { $('#mute').onclick(); paintMute(); };
  new MutationObserver(() => {
    const h = box.classList.contains('hidden');
    if (bgR) h ? bgR.pause() : bgR.play();
    rivs && rivs.then(r => r.forEach(v => v && (h ? v.pause() : v.play())));
    if (h) run++;
  }).observe(box, { attributes: true, attributeFilter: ['class'] });
  window.BC_CUP = { open, get game() { return G; } };
})();
