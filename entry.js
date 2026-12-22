// table entry scenes: the watermelon dealer opens every table in its own room, with its own entrance, prop, guests and line.
// Replaces playCut() from app.js (same contract: returns a promise that resolves when the scene is over). First visit 2.6s, later 1.5s; taps do not skip it (user 12-22).
(() => {
  const css = document.createElement('style');
  css.textContent = `#ent{position:absolute;inset:0;z-index:70;overflow:hidden;background:#1B1A17;transition:opacity .25s}#ent.bye{opacity:0}#ent canvas{position:absolute}#ent .eBg{left:0;top:0;width:390px;height:844px}
#ent.wait>*{visibility:hidden}#ent.wait *{animation:none!important}#ent .eBg{transform-origin:195px var(--e);transform:translateY(calc(var(--y) - var(--e))) scale(var(--z))}#ent.wait .eBg{transform:none}#ent .eP{position:absolute;left:0;top:0;width:390px;height:var(--y);overflow:hidden;z-index:2}#ent .eT{position:absolute;inset:0;transform:translateY(-120px);z-index:5}
#ent.dark .eBg{filter:brightness(.45)}#ent.dark::before{content:'';position:absolute;left:45px;top:-40px;width:300px;height:760px;z-index:1;background:linear-gradient(#FFE9A855,#FFE9A808);clip-path:polygon(44% 0,56% 0,100% 100%,0 100%);animation:eFlick .9s steps(2) 1}
@keyframes eFlick{0%,35%{opacity:0}20%,50%{opacity:1}60%{opacity:.2}}
#ent .eSign{position:absolute;left:50%;top:52px;transform:translateX(-50%);z-index:6;padding:10px 22px 12px;border:4px solid #1B1A17;border-radius:20px;background:var(--felt);color:#1B1A17;text-align:center;font-weight:800;white-space:nowrap;box-shadow:5px 5px 0 #1B1A17;animation:eSign .5s cubic-bezier(.3,1.5,.5,1) both}#ent .eSign b{display:block;font-size:32px;line-height:1.1}#ent .eSign span{font-size:15px;opacity:.75}#ent.dkF .eSign{color:#FFE9A8}
@keyframes eSign{from{transform:translate(-50%,-220px) rotate(-8deg)}}
#ent .eD{left:50px;top:calc(var(--y) - 232px);width:290px;height:290px}#ent .eG{z-index:3}
#ent .roll{animation:eRoll .75s cubic-bezier(.2,.8,.4,1) both}@keyframes eRoll{from{transform:translateX(-380px) rotate(-540deg)}}#ent .rollR{animation:eRollR .75s cubic-bezier(.2,.8,.4,1) both}@keyframes eRollR{from{transform:translateX(380px) rotate(540deg)}}
#ent .rise{animation:eRise .55s cubic-bezier(.3,1.5,.5,1) both}@keyframes eRise{from{transform:translateY(330px)}}#ent .drop{animation:eDrop .7s cubic-bezier(.4,0,.6,1) both}@keyframes eDrop{0%{transform:translateY(-640px)}62%{transform:translateY(0) scale(1.14,.8)}82%{transform:translateY(-34px)}}
#ent .pop{animation:ePop .5s cubic-bezier(.3,1.6,.5,1) both}@keyframes ePop{from{transform:scale(0)}}#ent .gL{animation:eGL .5s var(--a,.5s) cubic-bezier(.3,1.3,.5,1) both}@keyframes eGL{from{transform:translateX(-200px)}}#ent .gR{animation:eGR .5s var(--a,.5s) cubic-bezier(.3,1.3,.5,1) both}@keyframes eGR{from{transform:translateX(200px)}}
#ent .eSay{position:absolute;left:50%;top:calc(var(--y) - 272px);transform:translateX(-50%);z-index:7;padding:8px 18px;border:3px solid #1B1A17;border-radius:18px;background:#FFFDF8;color:#1B1A17;font:700 25px 'Caveat',cursive;white-space:nowrap;animation:eSay .3s .8s cubic-bezier(.3,1.5,.5,1) both}#ent .eSay::after{content:'';position:absolute;left:50%;bottom:-12px;width:16px;height:16px;margin-left:-8px;background:inherit;border:solid #1B1A17;border-width:0 3px 3px 0;transform:rotate(45deg)}@keyframes eSay{from{transform:translateX(-50%) scale(0)}}
#ent .p{position:absolute;z-index:5}#ent .chip{width:46px;height:26px;border-radius:50%;border:3px solid #1B1A17;box-shadow:0 5px 0 #1B1A17;animation:eChip .3s var(--a) cubic-bezier(.4,0,.7,1) both}@keyframes eChip{from{transform:translateY(-420px);opacity:0}}
#ent .jam{animation:eJam .45s 1s cubic-bezier(.3,1.4,.5,1) both}@keyframes eJam{from{transform:translateY(-70px) scale(.7)}}
#ent .cd{width:62px;height:86px;border-radius:10px;border:3px solid #1B1A17;background:#FFFDF8;box-shadow:3px 3px 0 #1B1A17;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:29px;animation:eCard .4s var(--a) ease-out both}@keyframes eCard{from{transform:translate(var(--x,0),-190px) rotate(-200deg) scale(.4);opacity:0}to{transform:rotate(var(--r,0deg))}}#ent .cd.bk{background:repeating-linear-gradient(45deg,#FF5A36 0 6px,#FF7A5C 6px 12px)}
#ent .clock{left:50%;bottom:54px;transform:translateX(-50%);width:226px;padding:8px 0;border:4px solid #1B1A17;border-radius:16px;background:#1B1A17;color:#FFE08A;text-align:center;font-weight:800;font-size:34px;font-variant-numeric:tabular-nums;animation:eClk .35s .7s both}#ent .clock i{display:block;font-style:normal;font-size:13px;color:#FFFDF8;letter-spacing:.1em}@keyframes eClk{from{opacity:0}}
#ent .bb{border-radius:50%;border:3px solid #FFFDF8;background:rgba(255,255,255,.22);animation:eBb 2s var(--a) ease-in infinite}@keyframes eBb{from{transform:translateY(120px) scale(.5);opacity:0}25%{opacity:1}90%{transform:translateY(-330px);opacity:1}to{transform:translateY(-350px) scale(1.5);opacity:0}}
#ent .conf{width:11px;height:16px;border:2px solid #1B1A17;animation:eConf 1.6s var(--a) linear infinite}@keyframes eConf{from{transform:translateY(-60px)}to{transform:translateY(900px) rotate(720deg)}}#ent .cup{left:140px;bottom:34px;width:110px;animation:ePop .5s .7s cubic-bezier(.3,1.6,.5,1) both}
@media (prefers-reduced-motion: reduce){#ent *{animation-duration:.01s!important;animation-delay:0s!important}}`;
  document.head.appendChild(css);

  const L = 'gL', R = 'gR', CC = ['#E5484D', '#3D7BFF', '#FFC93C', '#8FD16A'];
  // prop helpers: html strings on the desk
  const tower = (x, n, a, c) => Array.from({ length: n }, (_, i) => `<div class="p chip" style="left:${x}px;bottom:${46 + i * 9}px;background:${CC[(i + c) % 4]};--a:${(a + i * 0.05).toFixed(2)}s"></div>`).join('');
  const chips = bb => { const n = Math.max(2, Math.round(bb / 5)), k = Math.ceil(n / 7); let h = ''; for (let t = 0; t < k; t++) h += tower(195 - k * 26 + t * 52 + 3, Math.min(7, n - t * 7), .75 + t * .12, t); return h; };   // the pile is as deep as the stacks: 100bb = 20 chips, 20bb = 4
  const cards = (cs, w = 70) => cs.map((c, i) => `<div class="p cd ${c ? '' : 'bk'}" style="left:${195 - cs.length * w / 2 + i * w + (w - 62) / 2}px;bottom:48px;color:${/[♥♦]/.test(c) ? '#E5304C' : '#1B1A17'};--a:${.75 + i * .16}s;--x:${(1 - i) * 60}px;--r:${(i - (cs.length - 1) / 2) * 5}deg${c.length > 2 ? ';font-size:23px;letter-spacing:-.05em' : ''}">${c}</div>`).join('');
  const clock = (lv, bl) => `<div class="p clock"><i>LEVEL ${lv}</i>${bl}</div>`;
  const cup = `<svg class="p cup" viewBox="0 0 110 120"><g stroke="#1B1A17" stroke-width="5" stroke-linejoin="round"><path d="M26,24 C4,20 6,58 34,60 M84,24 C106,20 104,58 76,60" fill="none"/><path d="M24,10 H86 C86,52 76,74 55,76 C34,74 24,52 24,10Z" fill="#FFC93C"/><path d="M48,76 H62 V94 H48Z M32,94 H78 V112 H32Z" fill="#E8A41E"/></g></svg>`;
  const conf = Array.from({ length: 16 }, (_, i) => `<div class="p conf" style="left:${(i * 53) % 380}px;top:0;background:${CC[i % 4]};--a:${(.3 + (i * .37) % 1.5).toFixed(2)}s"></div>`).join('');
  const bubbles = Array.from({ length: 9 }, (_, i) => { const s = 30 + (i * 17) % 44; return `<div class="p bb" style="left:${(i * 71) % 350}px;bottom:${60 + (i * 31) % 90}px;width:${s}px;height:${s}px;--a:${(i * .19).toFixed(2)}s"></div>`; }).join('');
  // table: room artboard (hue turns the shared room into a different one), dealer entrance and mood, guests [name, side, y, size], prop, line
  const S = {
    starter: { d: 'roll', m: ['wave', 'nod'], g: [['F_Hero', R, 420, 170, ['wow', 'wave']]], p: cards(['A♠', '', '7♦']), say: 'Welcome! Open or fold?' },
    cash: { d: 'roll', g: [['Theo', R, 410, 180, ['smug', 'laugh']]], p: chips(100), say: 'Deep stacks tonight.' },
    short: { d: 'rollR', g: [['Dex', L, 410, 180, ['lean', 'nod']]], p: chips(60), say: 'Sixty blinds each.' },
    c40: { d: 'rise', g: [['Mika', R, 400, 180, ['bow', 'smug']]], p: chips(40), say: 'Pick your spots.' },
    c20: { d: 'drop', m: 'wow', g: [['Rosa', L, 410, 180, ['nervous', 'laugh']]], p: chips(20), say: 'Short and sharp.' },
    alley: { d: 'pop', dark: 1, g: [['Theo', L, 400, 170, ['lookR', 'lean']], ['Mika', R, 400, 170, ['lookL', 'sink']]], p: cards(['', '', '', '']), say: 'Keep your voice down…' },
    f100: { d: 'pop', hue: 0, g: [['Dex', R, 410, 175, ['jump', 'nod']]], p: cards(['A♥', '9♦', '4♣'], 78), say: 'Here comes the flop!' },
    f60: { d: 'rise', hue: 70, g: [['Jun', L, 400, 185, ['wave', 'nod']]], p: cards(['K♠', 'Q♥', '7♥'], 78), say: 'Hit it or miss it?' },
    f40: { d: 'rollR', hue: 150, g: [['Rosa', R, 410, 180, ['lean', 'laugh']]], p: cards(['J♦', '10♣', '2♦'], 78), say: 'Read the board.' },
    f20: { d: 'drop', hue: 230, g: [['Theo', L, 410, 175, ['wow', 'slam']]], p: cards(['8♥', '8♠', '3♦'], 78), say: 'Paired. Careful!' },
    t100: { d: 'rise', g: [['Jun', L, 400, 185, 'yawn']], p: clock(1, '50 / 100'), say: 'Shuffle up and deal!' },
    tourney: { d: 'roll', g: [['Rosa', R, 410, 180, ['wow', 'laugh']]], p: clock(8, '400 / 800'), say: 'Blinds are up!' },
    tmid: { d: 'rollR', g: [['Dex', L, 410, 180, ['nod', 'shrug']]], p: clock(12, '1K / 2K'), say: 'Halfway there.' },
    t15: { d: 'drop', m: 'wow', g: [['Mika', R, 400, 180, ['tap', 'nervous']]], p: clock(16, '3K / 6K'), say: 'The clock is ticking.' },
    tpush: { d: 'drop', m: ['wow', 'nervous'], g: [['Theo', L, 410, 180, ['slam', 'smug']]], p: `<div class="p jam" style="inset:0">${chips(50)}</div>`, say: 'All-in or nothing!' },
    tmain: { d: 'rise', m: ['wave', 'correct'], g: [['Theo', L, 300, 140, ['wave', 'cheer']], ['Rosa', R, 300, 140, ['laugh', 'cheer']], ['Jun', L, 440, 165, 'correct'], ['Dex', R, 440, 165, ['wave', 'jump']]], p: cup + conf, say: 'The Main Event!' },
    bubble: { d: 'pop', hue: 300, m: ['nervous', 'wrong'], g: [['Mika', L, 410, 175, ['nervous', 'shake']], ['Dex', R, 410, 175, ['nervous', 'sink']]], p: bubbles, say: 'One from the money…' },
    ftable: { d: 'rise', hue: 40, m: ['wave', 'correct'], g: [['Jun', L, 410, 175, ['correct', 'wave']], ['Rosa', R, 410, 175, ['wave', 'cheer']]], p: cup, say: 'Final six. Good luck!' }
  };
  // the dealer does not say the same thing every visit: after the first time one of these may come instead
  const ALT = { starter: ['Back again? Lovely!', 'Seat\'s still warm.'], cash: ['Big stacks, big choices.', 'Mind the pineapple.'], short: ['Sixty deep. Stay sharp.', 'Blu did the maths.'],
    c40: ['Forty blinds. Tighten up.', 'Grapey is waiting.'], c20: ['Twenty blinds. No fluff.', 'Blink and it\'s over.'], alley: ['You saw nothing…', 'Back door. Quietly.'],
    f100: ['Three cards coming!', 'Deep and tricky.'], f60: ['Who owns this board?', 'Avo slept through it.'], f40: ['Bet small or check?', 'Mind the texture.'], f20: ['Short stacks, big flops.', 'Trips are rare. Mostly.'],
    t100: ['Cards in the air!', 'Level one. Easy does it.'], tourney: ['Antes are in.', 'Steal a little.'], tmid: ['Stacks are shrinking.', 'Pick on the blinds.'], t15: ['Fifteen blinds. Move!', 'Tick, tock.'],
    tpush: ['Shove or fold.', 'No limping here.'], tmain: ['The big one again!', 'Lights, cards, action!'], bubble: ['Nobody breathe…', 'Short stacks sweat.'], ftable: ['Six left. Every chip counts.', 'Mind the pay jumps.'] };
  const ROOMS = { starter: 'starter', cash: 'cash100', short: 'cash60', c40: 'cash40', c20: 'cash20', alley: 'alley', t100: 't100', tourney: 'tourney', tmid: 'tmid', t15: 't15', tpush: 'tpush', tmain: 'tmain' };

  window.playCut = T => riveReady.then(() => new Promise(done => {
    const s = S[T.id]; if (!s || !riveBuf || !window.rive) return done();
    const seen = store.get().ents || {}, ms = seen[T.id] ? 1500 : 2600, el = document.createElement('section'), all = [], opts = seen[T.id] && ALT[T.id] ? [s.say].concat(ALT[T.id]) : [s.say], line = opts[Math.floor(Math.random() * opts.length)]; let over = false, tm = 0;
    el.id = 'ent'; el.className = 'wait' + (s.dark ? ' dark' : '') + (/^#[0-3]/.test(T.felt) ? ' dkF' : ''); const own = ROOMS[T.id];
    el.style.cssText = `--felt:${T.felt};` + (own ? '--e:345px;--y:500px;--z:1.6' : '--e:234px;--y:440px;--z:1.9');   // e: far edge of the table in the room art, y: where it sits here, z: zoom
    el.innerHTML = `<canvas class="eBg" style="${s.hue ? `filter:hue-rotate(${s.hue}deg)` : ''}"></canvas><div class="eSign"><b>${T.name}</b><span>${T.sub.split(' · ')[0]}</span></div><div class="eSay">${line}</div><div class="eP"></div><div class="eT">${s.p}</div>`;
    const end = () => { if (over) return; over = true; clearTimeout(tm); store.set({ ents: Object.assign(store.get().ents || {}, { [T.id]: 1 }) }); el.classList.add('bye'); done(); setTimeout(() => { all.forEach(r => { try { r.cleanup(); } catch (e) {} }); el.remove(); }, 260); };
    const add = (ab, cls, box, trig, at, host = el) => { const c = document.createElement('canvas'); c.className = cls; if (box) c.style.cssText = box; host.appendChild(c);
      return makeRive(c, ab, 'State Machine 1', true).then(r => { if (!r) return; all.push(r); if (over) return r.cleanup(); stand(r); if (trig) [].concat(trig).forEach((t, i) => setTimeout(() => over || fire(r, t), at + i * 850)); if (ab === 'F_Dealer') setTimeout(() => over || fire(r, 'talk2'), at + 250); }); };   // a second mood is a second beat (seen on the longer first visit)
    document.getElementById('stage').appendChild(el); tm = setTimeout(end, 4500);   // safety net
    const bg = el.querySelector('.eBg');
    Promise.all([makeBg(bg, own ? 'N_BG_' + own : 'TableBG').then(r => r && (all.push(r), over && r.cleanup())), add('F_Dealer', 'eD ' + s.d, '', s.m || ['sig', 'raise'], 800, el.querySelector('.eP')),
      ...s.g.map(([n, side, y, w, t], i) => add(n, 'eG ' + side, `${side === L ? 'left' : 'right'}:-22px;top:${y}px;width:${w}px;height:${w}px;--a:${.45 + i * .1}s`, ['walk'].concat(t || 'think'), 150))   // they walk in (the slide ends at about 1 s), then play
    ]).then(() => { if (over) return; el.classList.remove('wait'); clearTimeout(tm); tm = setTimeout(end, ms); setTimeout(() => over || sfx('tap'), 800); });   // everything starts together once the characters are in
  }));
})();
