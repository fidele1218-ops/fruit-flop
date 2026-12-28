// Hand review: plays a finished hand back street by street, for The Tower (2 seats) and the Fruit Cup (6 seats). No grading. Loaded when first needed.
// hand = { n, me, bb, seats: [{ name, pos, start, post, cards: [c, c] or null = not shown }], ante, board: the cards that came, acts, net: [chips won or lost
//   per seat], shown, made: [hand name per seat or null] }
// act = { seat, street: 0-3, kind: fold | check | call | raise, to: chips in on this street after it, allIn, tip: a small grey line under it }
// card = rank * 4 + suit, ranks 0 = 2 ... 12 = A, suits ♣ ♦ ♥ ♠. All amounts in chips; bb turns them into big blinds.
// BC_REVIEW.open(screen, { title, note, count, hand: i => hand, at, close }): `at` opens one hand at once, without it the list of all hands comes first.
// BC_REVIEW.back() closes one level; false = nothing was open (for the screen's own back button).
'use strict';
(() => {
  const STREET = ['Preflop', 'Flop', 'Turn', 'River'], RANK = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const E = document.createElement('div'); E.className = 'hrv';
  let R = null;   // what is open: the options plus at (-1 = the list), one (opened on a single hand), y (list scroll), seen (hands already built)
  const hand = i => R.seen[i] || (R.seen[i] = R.hand(i));
  const num = x => String(Math.round(x * 10) / 10);
  const esc = s => String(s).replace(/[&<]/g, c => c === '&' ? '&amp;' : '&lt;');
  const cards = c => `<span class="rvC">${c ? c.map(x => `<span class="bcard${(x & 3) === 1 || (x & 3) === 2 ? ' r' : ''}"><b>${RANK[x >> 2]}</b><i>${'♣♦♥♠'[x & 3]}</i></span>`).join('') : '<span class="bcard back"></span>'.repeat(2)}</span>`;
  const gain = (x, bb) => `<b class="${x > 0 ? 'up' : x < 0 ? 'dn' : ''}">${x > 0 ? '+' : ''}${num(x / bb)}bb</b>`;
  const who = (h, s) => s === h.me ? 'You' : esc(h.seats[s].name);

  function list() {
    const two = hand(0).seats.length === 2;
    return `<h2>${esc(R.title)}</h2>${R.note ? `<p>${esc(R.note)}</p>` : ''}<div class="rvL">` + Array.from({ length: R.count }, (_, i) => {
      const h = hand(i); return `<button data-h="${i}"><small>${h.n}</small>${cards(h.seats[h.me].cards)}<em>${two ? 'vs' : h.seats[h.me].pos}</em>${two ? cards(h.seats[1 - h.me].cards) : ''}${gain(h.net[h.me], h.bb)}</button>`;
    }).join('') + '</div>';
  }
  function one() {
    const h = hand(R.at), bb = x => num(x / h.bb), inn = h.seats.map(s => s.post || 0), last = h.acts.length ? h.acts[h.acts.length - 1].street : 0;
    const seat = (s, i) => `<div class="${i === h.me ? 'me' : ''}"><small>${who(h, i)} · ${s.pos}</small>${cards(s.cards)}<small>${h.made && h.made[i] ? h.made[i] : bb(s.start) + 'bb'}</small>${gain(h.net[i], h.bb)}</div>`;
    let pot = h.ante || 0, html = '';
    for (let s = 0; s < 4; s++) {
      const come = s ? h.board.slice(s === 1 ? 0 : s + 1, s + 2) : []; if (s && !come.length) break;
      const acts = h.acts.filter(a => a.street === s), start = s ? pot : pot + inn.reduce((x, y) => x + y, 0), rows = []; let top = Math.max(...inn);
      for (const a of acts) {
        const prev = rows[rows.length - 1], word = a.kind === 'raise' ? (a.allIn ? 'All-in ' : top ? 'Raise to ' : 'Bet ') + bb(a.to) : a.kind === 'call' ? 'Call' + (a.allIn ? ' all-in' : '') : a.kind === 'fold' ? 'Fold' : 'Check';
        inn[a.seat] = Math.max(inn[a.seat], a.to || 0); top = Math.max(top, inn[a.seat]);
        if (prev && prev.word === word && a.kind !== 'raise' && a.seat !== h.me && !prev.me && !a.tip) prev.name += ', ' + who(h, a.seat);   // neighbours doing the same share one line
        else rows.push({ name: who(h, a.seat), me: a.seat === h.me, word, cls: a.allIn && a.kind === 'raise' ? 'jam' : a.kind, tip: a.tip });
      }
      html += `<section><header><b>${STREET[s]}</b>${come.length ? cards(come) : ''}<small>Pot ${bb(start)}bb</small></header>${rows.map(r => `<div class="rvA${r.me ? ' me' : ''}"><b>${r.name}</b><span class="${r.cls}">${r.word}</span></div>${r.tip ? `<p class="rvT">${esc(r.tip)}</p>` : ''}`).join('')}</section>`;
      pot = pot + inn.reduce((x, y) => x + y, 0); inn.fill(0);
    }
    const nav = (d, t, on) => `<button class="pill" data-h="${d}"${on ? '' : ' disabled'}>${t}</button>`;
    return `<h2>Hand ${h.n} ${gain(h.net[h.me], h.bb)}</h2><div class="rvS n${h.seats.length}">${h.seats.map((s, i) => [s, i]).sort((a, b) => (b[1] === h.me) - (a[1] === h.me)).map(([s, i]) => seat(s, i)).join('')}</div>${html}` +
      `<div class="rvN">${nav(R.at - 1, '‹ Hand', R.at > 0)}${nav(-1, 'All hands', true)}${nav(R.at + 1, 'Hand ›', R.at < R.count - 1)}</div>`;
  }
  function draw() { E.innerHTML = R.at < 0 ? list() : one(); E.scrollTop = R.at < 0 ? R.y : 0; }
  E.onclick = e => { const b = e.target.closest('[data-h]'); if (!b) return; sfx('tap'); if (R.at < 0) R.y = E.scrollTop; R.at = +b.dataset.h; if (R.at < 0) R.one = false; draw(); };
  window.BC_REVIEW = {
    open(box, o) { R = Object.assign({ at: -1, y: 0, seen: [] }, o); R.one = R.at >= 0; box.appendChild(E); box.classList.add('rvOn'); draw(); },
    back() {
      if (!R) return false;
      if (R.at >= 0 && !R.one) { R.at = -1; draw(); return true; }
      const r = R; R = null; E.parentNode.classList.remove('rvOn'); E.remove(); E.innerHTML = ''; r.close && r.close(); return true;
    },
  };
})();
