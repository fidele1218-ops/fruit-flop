// title screen: the fruits play a looping hand of hold'em behind a PLAY button. Self-contained (own markup, own CSS); shown once per launch over the street.
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches, stage = document.getElementById('stage');
  const css = document.createElement('style');
  css.textContent = `#title0{position:absolute;inset:0;z-index:60;background:#23402F;overflow:hidden;transition:opacity .35s,transform .35s}#title0.bye{opacity:0;transform:scale(1.06);pointer-events:none}
#title0>*{transition:opacity .3s}#title0.wait>*{opacity:0}#title0.wait .tlPlay{pointer-events:none}#title0 canvas{position:absolute;pointer-events:none}#title0 .tlBg{inset:0;width:390px;height:844px}
#title0 .tlLogo{position:absolute;left:0;right:0;top:74px;text-align:center;font-weight:800;line-height:.86;z-index:8}
#title0 .tlLogo b{display:inline-block;font-size:74px;letter-spacing:-2px;color:var(--c);-webkit-text-stroke:9px #1B1A17;paint-order:stroke fill;animation:tlBob 2.6s ease-in-out infinite;animation-delay:var(--d)}
@keyframes tlBob{0%,100%{transform:translateY(0) rotate(var(--r))}50%{transform:translateY(-6px) rotate(calc(var(--r)*-1))}}
#title0 .tlTable{position:absolute;left:8px;top:418px;width:374px;height:236px;border-radius:50%;background:#B98A5A;border:4px solid #1B1A17;box-shadow:0 14px 0 #7A5232,0 18px 0 #1B1A17;z-index:3}
#title0 .tlTable::before{content:'';position:absolute;inset:13px;border-radius:50%;background:#CFE6CF;border:3px solid #1B1A17}#title0 .tlTable::after{content:'';position:absolute;inset:36px;border-radius:50%;border:2px dashed #9FC49F}
#title0 .tlC{position:absolute;left:0;top:0;width:27px;height:38px;border-radius:5px;border:2px solid #1B1A17;background:repeating-linear-gradient(45deg,#FF5A36 0 4px,#FF7A5C 4px 8px);z-index:4;display:flex;align-items:center;justify-content:center;font:800 17px 'Space Grotesk',sans-serif;transition:transform .42s cubic-bezier(.2,.8,.3,1),opacity .3s}
#title0 .tlC.up{background:#FFFDF8;width:36px;height:50px;font-size:20px}
#title0 .tlChip{position:absolute;left:0;top:0;width:20px;height:13px;border-radius:50%;border:2px solid #1B1A17;box-shadow:0 3px 0 #1B1A17;z-index:5;transition:transform .5s cubic-bezier(.3,.9,.4,1),opacity .3s}
#title0 .tlPlay{position:absolute;left:60px;right:60px;bottom:calc(46px + env(safe-area-inset-bottom));height:82px;z-index:9;border-radius:26px;border:4px solid #1B1A17;background:#FF5A36;color:#FFFDF8;font:800 38px 'Space Grotesk',sans-serif;letter-spacing:2px;box-shadow:5px 5px 0 #1B1A17;animation:tlPulse 1.8s ease-in-out infinite}
#title0 .tlPlay:active{transform:translate(3px,3px);box-shadow:2px 2px 0 #1B1A17;animation:none}@keyframes tlPulse{50%{transform:scale(1.035)}}
@media (prefers-reduced-motion: reduce){#title0 *{animation:none!important;transition:none!important}}`;
  document.head.appendChild(css);

  // seat: artboard, canvas box [x, y, size], z (under or over the table), where its cards and bets sit
  const SEATS = {
    Theo: { ab: 'Theo', b: [38, 282, 160], z: 2, c: [116, 448], d: [132, 490] },
    Dealer: { ab: 'F_Dealer', b: [122, 250, 146], z: 1 },
    Dex: { ab: 'Dex', b: [192, 282, 160], z: 2, c: [250, 448], d: [240, 490] },
    Jun: { ab: 'Jun', b: [-36, 342, 176], z: 2, c: [58, 508], d: [98, 528] },
    Rosa: { ab: 'Rosa', b: [250, 342, 176], z: 2, c: [306, 508], d: [276, 528] },
    Mika: { ab: 'Mika', b: [4, 512, 186], z: 6, c: [104, 566], d: [142, 552] },
    Hero: { ab: 'F_Hero', b: [200, 516, 182], z: 6, c: [262, 566], d: [232, 552] }
  };
  const ORDER = ['Theo', 'Dex', 'Rosa', 'Hero', 'Mika', 'Jun'], CH = ['#E5484D', '#3D7BFF', '#FFC93C'];
  const FLOPS = [['A♥', '9♦', '4♣'], ['K♠', 'Q♥', '7♥'], ['J♦', 'T♣', '2♦'], ['8♥', '8♠', '3♦']];
  const el = document.createElement('section'); el.id = 'title0'; el.className = 'wait';
  const word = (w, cs, k) => [...w].map((ch, i) => `<b style="--c:${cs[i % cs.length]};--d:${-(i + k) * 0.23}s;--r:${i % 2 ? 3 : -3}deg">${ch}</b>`).join('');
  el.innerHTML = `<canvas class="tlBg"></canvas><div class="tlLogo">${word('FRUIT', ['#FF5A36', '#FBC02D', '#B48AE8', '#8FD16A', '#FFB08A'], 0)}<br>${word('FLOP', ['#FFFDF8'], 5)}</div><div class="tlTable"></div><button class="tlPlay">PLAY</button>`;
  stage.appendChild(el);

  let on = true, bits = [], timers = [], hand = 0; const RV = {}, all = [];
  const at = (ms, f) => timers.push(setTimeout(() => on && f(), ms)), act = (n, t) => RV[n] && fire(RV[n], t);
  const put = (e, x, y, r) => { e.style.transform = `translate(${x}px,${y}px) rotate(${r || 0}deg)`; };
  const bit = (cls, x, y) => { const e = document.createElement('div'); e.className = cls; put(e, x, y); el.appendChild(e); bits.push(e); e.offsetWidth; return e; };
  const gone = e => { e.style.opacity = 0; };

  const size = (cv, b) => { cv.style.cssText = `left:${b[0]}px;top:${b[1]}px;width:${b[2]}px;height:${b[2]}px`; };
  riveReady.then(() => {
    if (!on || !riveBuf || !window.rive) return;
    rive.RuntimeLoader.setWasmUrl('lib/rive.wasm'); const bg = el.querySelector('.tlBg');
    let x = null; const r = { cleanup() { x && x.cleanup(); }, pause() { x && x.pause && x.pause(); }, play() { x && x.play && x.play(); } };   // stands in until the background is made
    makeBg(bg, 'CasinoBG', new rive.Layout({ fit: rive.Fit.Cover, alignment: rive.Alignment.TopCenter })).then(v => { if (!v) return; if (!on) return v.cleanup(); x = v; if (document.hidden && x.pause) x.pause(); });
    all.push(r);
  });
  Promise.all(Object.entries(SEATS).map(([n, s]) => {
    const cv = document.createElement('canvas'); size(cv, s.b); cv.style.zIndex = s.z; el.appendChild(cv);
    return makeRive(cv, s.ab, 'State Machine 1', true).then(r => { if (r) { RV[n] = r; all.push(r); if (!on) r.cleanup(); } });
  })).then(() => { el.classList.remove('wait'); if (on && !still) play(); });
  setTimeout(() => el.classList.remove('wait'), 6000);   // never hold the button back for long on a slow phone

  // one hand: deal, three stay in, flop, a bet, showdown. The players rotate every hand.
  function play() {
    bits.forEach(e => e.remove()); bits = []; timers = []; Object.keys(SEATS).forEach(n => act(n, 'reset'));
    const o = ORDER.map((_, i) => ORDER[(i + hand * 2) % 6]), [a, f1, b, f2, f3, c] = o, win = [c, a, b][hand % 3], cards = {}, pot = [], X = 195, Y = 440; let t = 350;
    at(t, () => act('Dealer', 'raise'));
    for (let k = 0; k < 2; k++) o.forEach((n, i) => at(t + (k * 6 + i) * 95, () => { const e = bit('tlC', X - 13, Y - 20); put(e, SEATS[n].c[0] + k * 12 - 10, SEATS[n].c[1] - 18, k ? 8 : -6); (cards[n] = cards[n] || []).push(e); }));
    const out = new Set(), mid = n => SEATS[n].b[0] + SEATS[n].b[2] / 2, watch = n => o.forEach(m => m !== n && !out.has(m) && act(m, mid(m) < mid(n) ? 'lookR' : 'lookL'));   // the ones still in glance at whoever moves
    const bet = (n, k) => { watch(n); act(n, 'raise'); for (let i = 0; i < k; i++) at(140 + i * 70, () => { const s = SEATS[n], e = bit('tlChip', s.c[0], s.c[1]); e.style.background = CH[(i + hand) % 3]; put(e, s.d[0] - 10, s.d[1] - i * 5); pot.push(e); }); };
    const fold = n => { out.add(n); act(n, 'fold'); (cards[n] || []).forEach(e => { put(e, X - 13, Y - 14, 90); gone(e); }); };
    const pull = () => pot.forEach((e, i) => put(e, 172 + (i % 3) * 17, 584 - Math.floor(i / 3) * 5 - 14));
    t += 1500; at(t, () => act(a, 'think')); at(t += 900, () => bet(a, 3)); at(t += 800, () => fold(f1));
    at(t += 600, () => act(b, hand % 2 ? 'tap' : 'think')); at(t += 900, () => bet(b, 3)); at(t += 750, () => fold(f2)); at(t += 450, () => fold(f3)); at(t += 450, () => bet(c, 3));
    at(t += 1000, () => { pull(); act('Dealer', 'reset'); at(60, () => act('Dealer', 'raise')); });
    at(t + 1150, () => { act(a, hand % 2 ? 'wow' : 'smug'); act(c, hand % 2 ? 'nervous' : 'wow'); at(260, () => act(b, 'lean')); });   // the flop lands, and the third one leans in for a look
    FLOPS[hand % 4].forEach((s, i) => at(t + 450 + i * 190, () => { const e = bit('tlC up', X - 18, Y - 30); e.textContent = s.replace('T', '10'); e.style.color = /[♥♦]/.test(s) ? '#E5304C' : '#1B1A17'; put(e, 136 + i * 41, 500, (i - 1) * 3); }));
    at(t += 1900, () => act(b, 'think')); at(t += 800, () => bet(c, 5)); at(t += 900, () => fold(win === b ? a : b)); at(t += 600, () => bet(win === c ? (win === b ? a : a) : win, 5)); at(t + 500, () => o.forEach(n => !out.has(n) && act(n, n === win ? (hand % 2 ? 'wink' : 'smug') : hand % 2 ? 'sus' : 'nervous')));
    at(t += 1100, () => { pull(); o.forEach(n => n === win ? act(n, 'correct') : act(n, out.has(n) && n !== a && n !== b && n !== c ? 'wow' : hand % 3 ? 'wrong' : 'shrug')); act('Dealer', 'correct'); });
    at(t += 500, () => pot.forEach((e, i) => { const s = SEATS[win]; put(e, s.c[0] - 14 + (i % 3) * 14, s.c[1] + 8 - Math.floor(i / 3) * 4); }));
    at(t + 900, () => act('Dealer', 'sig'));   // the dealer shuffles for the next hand
    at(t += 2100, () => bits.forEach(gone)); at(t += 500, () => { hand++; play(); });
  }
  function close() { if (!on) return; on = false; timers.forEach(clearTimeout); el.classList.add('bye'); setTimeout(() => { all.forEach(r => { try { r.cleanup(); } catch (e) {} }); el.remove(); css.remove(); }, 380); }
  el.querySelector('.tlPlay').onclick = () => { sfx('tap'); close(); };
  // paused while the app is in the background
  document.addEventListener('visibilitychange', () => { if (on) all.forEach(r => { try { document.hidden ? r.pause() : r.play(); } catch (e) {} }); });
  window.BC_TITLE = { close, get on() { return on; } };
})();
