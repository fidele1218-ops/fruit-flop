// Fruit Flop village: seven buildings (The Tower and Fruit Cup are coming soon) shaped like fruit, each with its regulars behind the window (Rive F_*).
// story.js drives it: BC_VILLAGE.tick(cam, dark) every street frame, pause() when the street is hidden. One translated DOM layer, so scrolling is cheap.
(() => {
  const K = '#1B1A17', W = 390, box = document.createElement('div'); box.id = 'village'; box.setAttribute('aria-hidden', 'true');
  const css = document.createElement('style');
  css.textContent = `#village{position:absolute;inset:0;overflow:hidden;pointer-events:none;--win:#BFD9E8;--glow:0}#village.dark{--win:#FFDC8C;--glow:1}#village .tr{position:absolute;left:0;top:0;height:844px;will-change:transform}
#village .pl{position:absolute;top:0;width:390px;height:844px}#village svg{position:absolute;inset:0;width:390px;height:844px;overflow:visible}#village .wl{transition:filter .6s}#village.dark .wl{filter:brightness(.8) saturate(.92)}#village .lt{fill:var(--win);transition:fill .6s}#village .cone{opacity:var(--glow)}
#village text{font-family:'Space Grotesk',system-ui;font-weight:800;text-anchor:middle}#village .nC{fill:#CFF8FF;filter:drop-shadow(0 0 6px #7CF0FF) drop-shadow(0 0 12px #7CF0FF)}#village .lf{transition:transform .32s cubic-bezier(.4,0,.6,1)}#village .gt.open .lf{transform:scaleX(.14)}#village .nG{fill:#D8FFE2;filter:drop-shadow(0 0 5px #3DDC84) drop-shadow(0 0 10px #3DDC84)}#village .nY{fill:#FFF3C4;filter:drop-shadow(0 0 5px #FFB020) drop-shadow(0 0 10px #FFB020)}#village .nR{fill:#FFE08A;filter:drop-shadow(0 0 7px #FF5A36) drop-shadow(0 0 14px #FF5A36)}
#village .wn{position:absolute;box-sizing:border-box;overflow:hidden;border:4px solid ${K};background:var(--win);transition:background .6s}#village .wn canvas{position:absolute}#village .blb{animation:vB 1.2s steps(1) infinite}#village .blb.o{animation-delay:-.6s}@keyframes vB{50%{opacity:.35}}
@media (prefers-reduced-motion:reduce){#village .blb{animation:none}}`;
  document.head.appendChild(css);

  const p = (d, f, w = 3.5) => `<path d="${d}" fill="${f}" stroke="${K}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
  const r = (x, y, w, h, f, rx = 0, sw = 3.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}" stroke="${K}" stroke-width="${sw}"/>`;
  const c = (x, y, q, f, sw = 3.5) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}" stroke="${K}" stroke-width="${sw}"/>`;
  const t = (s, x, y, z, f = K, cl = '') => `<text x="${x}" y="${y}" font-size="${z}" ${cl ? `class="${cl}"` : `fill="${f}"`}>${s}</text>`;
  const seeds = (l, f, a = 4, b = 7) => l.map(([x, y, g = 0]) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}" transform="rotate(${g} ${x} ${y})"/>`).join('');
  const sg = h => '\u0001' + h + '\u0001';   // signs stay bright at night: lifted out of the dimmed wall group
  // street furniture: a little fruit tree on the left, a lamp on the right
  const tree = f => r(12, 612, 30, 28, '#B5653A', 3) + p('M27,612 V580', 'none', 5) + c(27, 562, 25, '#5BAE5B') + [[17, 556], [34, 550], [30, 572]].map(([x, y]) => c(x, y, 5.5, f, 2.5)).join('');
  const lamp = `<path class="cone" d="M374,462 L332,640 H420 Z" fill="#FFE08A" fill-opacity=".2"/>` + p('M376,640 V456', 'none', 5) + `<path class="lt" d="M362,448 H390 L385,464 H367 Z" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>`;
  const door = (x, w, y, f, arch = 1) => p(arch ? `M${x},640 V${y + w / 2} A${w / 2},${w / 2} 0 0 1 ${x + w},${y + w / 2} V640 Z` : `M${x},640 V${y} H${x + w} V640 Z`, f);

  // a casino doorway: brass arch, double door in the room's colour, lit fanlight, brass handles
  const gate = (x, f, d, k) => p(`M${x - 50},640 V584 A50,50 0 0 1 ${x + 50},584 V640 Z`, '#E0A93A') + p(`M${x - 41},640 V584 A41,41 0 0 1 ${x + 41},584 V640 Z`, f, 3) +
    `<path class="lt" d="M${x - 32},584 A32,32 0 0 1 ${x + 32},584 Z" stroke="${K}" stroke-width="3" stroke-linejoin="round"/>` + p(`M${x},552 V584 M${x - 22},561 L${x},584 L${x + 22},561`, 'none', 2.5) +
    `<rect x="${x - 41}" y="584" width="82" height="56" fill="#FFE9A8"/><g class="gt" data-k="${k}">` +   // behind the leaves: the lit doorway
    `<g class="lf" style="transform-origin:${x - 41}px 612px">` + r(x - 41, 584, 41, 56, f, 0, 3) + r(x - 33, 592, 26, 40, d, 5, 2.5) + c(x - 5, 614, 3.2, '#FFE08A', 2) + '</g>' +
    `<g class="lf" style="transform-origin:${x + 41}px 612px">` + r(x, 584, 41, 56, f, 0, 3) + r(x + 7, 592, 26, 40, d, 5, 2.5) + c(x + 5, 614, 3.2, '#FFE08A', 2) + '</g></g>' + p(`M${x - 41},584 H${x + 41}`, 'none', 3);

  const ART = {
    // Academy: half a watermelon for a roof
    academy: r(52, 318, 286, 322, '#F6E9C8') + p('M24,322 A171,171 0 0 1 366,322 Z', '#3F8F4B') + p('M42,322 A153,153 0 0 1 348,322 Z', '#DDF2C4', 0) + p('M52,322 A143,143 0 0 1 338,322 Z', '#F4525A', 3) +
      seeds([[120, 262, -35], [160, 226, -14], [195, 262], [230, 226, 14], [270, 262, 35], [92, 296, -50], [298, 296, 50], [195, 200]], '#2B1A1F') + sg(r(86, 300, 218, 48, '#FFFDF8', 10) + t('ACADEMY', 195, 335, 31)) +
      `<rect class="lt" x="68" y="382" width="34" height="62" rx="17" stroke="${K}" stroke-width="3.5"/><rect class="lt" x="288" y="382" width="34" height="62" rx="17" stroke="${K}" stroke-width="3.5"/>` + door(156, 78, 526, '#4FA45C') + c(221, 596, 3.5, '#FFE08A', 2),
    // Casino (key 'gym' in story.js): a pineapple, leaves and all
    gym: '<g transform="translate(0 16)">' + ['M195,236 Q150,190 108,176 Q120,214 150,240 Z', 'M195,236 Q240,190 282,176 Q270,214 240,240 Z', 'M195,236 Q160,180 146,138 Q184,168 200,236 Z', 'M195,236 Q230,180 244,138 Q206,168 190,236 Z', 'M172,238 Q176,176 195,126 Q214,176 218,238 Z'].map(d => p(d, '#5BAE5B')).join('') + '</g>' +
      r(44, 234, 302, 406, '#FBC02D', 34) + `<rect x="44" y="234" width="302" height="406" rx="34" fill="url(#vPine)"/>` + sg(r(70, 256, 250, 80, K, 14) + [...Array(12)].map((_, i) => `<g class="blb ${i % 2 ? 'o' : ''}"><circle cx="${85 + i * 20}" cy="266" r="3.4" fill="#FFE08A"/><circle cx="${85 + i * 20}" cy="326" r="3.4" fill="#FFE08A"/></g>`).join('') +
      t('CASINO', 195, 314, 50, '', 'nR') +
      r(52, 498, 106, 30, K, 10, 3) + `<circle cx="70" cy="513" r="7" fill="#3DDC84" stroke="#FFFDF8" stroke-width="2" stroke-dasharray="3 2.5"/>` + t('CASH', 112, 520, 19, '', 'nG') +
      r(232, 498, 106, 30, K, 10, 3) + `<path d="M243,505 h12 v5 a6,6 0 0 1 -12,0 Z M247,516 h4 v4 h-4 Z M244,520 h10" fill="#FFD04A" stroke="#FFD04A" stroke-width="1.5" stroke-linejoin="round"/>` + t('TOURNEY', 296, 519, 15.5, '', 'nY')) + gate(105, '#2F8F5B', '#1F6B42', 'cash') + gate(285, '#C8323A', '#96212B', 'tourney') +
      c(195, 522, 17, '#E0A93A') + c(195, 522, 11.5, '#FFFDF8', 2.5) + t('♠', 195, 529, 18) +   // a brass medallion between the two doors
      `<path d="M50,641 H340 L318,700 H72 Z" fill="#E5304C"/><path d="M62,641 L82,700 M328,641 L308,700" fill="none" stroke="#FFD04A" stroke-width="3"/>`,
    // The Bar: a bunch of grapes
    bar: r(50, 300, 290, 340, '#8A5BC7') + [[72, 296], [121, 296], [170, 296], [219, 296], [268, 296], [317, 296], [97, 256], [146, 256], [195, 256], [244, 256], [293, 256], [122, 216], [171, 216], [220, 216], [269, 216]].reverse().map(([x, y]) => c(x, y, 28, '#A678DE') + `<path d="M${x - 14},${y - 8} q4,-9 13,-10" fill="none" stroke="#D9C2F5" stroke-width="4" stroke-linecap="round"/>`).join('') +
      p('M195,190 V160', 'none', 9) + p('M195,172 Q236,132 276,158 Q244,196 195,172 Z', '#5BAE5B') + sg(r(78, 276, 234, 64, '#2B1A3A', 14) + t('THE BAR', 195, 323, 42, '', 'nC')) + door(158, 74, 532, '#4A2A72') + c(220, 598, 3.5, '#FFE08A', 2) +
      p('M286,634 V592 H318 V634 Z', '#FFC93C') + p('M318,600 Q336,600 334,612 Q333,624 318,624', 'none') + p('M282,594 Q280,580 294,582 Q302,572 310,582 Q324,580 322,594 Z', '#FFFDF8'),
    // Gallery (key 'museum'): a strawberry dome on white columns
    museum: p('M78,304 C78,214 130,178 195,178 C260,178 312,214 312,304 Z', '#F2464B') + seeds([[110, 270, 10], [140, 234, 8], [148, 284, 5], [195, 256], [242, 284, -5], [250, 234, -8], [280, 270, -10]], '#FFE3A0', 3.5, 6) +
      p('M195,186 Q160,220 128,206 Q140,176 176,172 Q184,150 195,146 Q206,150 214,172 Q250,176 262,206 Q230,220 195,186 Z', '#5BAE5B') + r(48, 340, 294, 262, '#F7F3EA') + sg(r(34, 300, 322, 46, '#FFFDF8', 4) + t('GALLERY', 195, 334, 31)) +
      [58, 98, 268, 308].map(x => r(x + 3, 358, 18, 232, '#FFFDF8', 0, 3) + r(x - 2, 350, 28, 11, '#FFFDF8', 2, 3) + r(x - 2, 588, 28, 11, '#FFFDF8', 2, 3)).join('') + p('M160,602 V522 H230 V602 Z', '#C8323A') + p('M195,522 V602', 'none', 3) + r(36, 600, 318, 21, '#E9E3D4') + r(22, 620, 346, 21, '#DDD6C4'),
    // Range Lab: a blueberry observatory with a live-looking range on the wall
    lab: c(195, 284, 122, '#5872DA') + `<path d="M104,250 Q124,192 176,180" fill="none" stroke="#93A6F2" stroke-width="10" stroke-linecap="round"/>` + p('M195,150 L208,172 L234,166 L226,190 L244,208 L216,212 L195,230 L174,212 L146,208 L164,190 L156,166 L182,172 Z', '#3B51AE') + c(195, 190, 12, '#24337A') +
      r(52, 306, 286, 334, '#33475C') + sg(r(40, 292, 310, 58, '#1B2733', 12) + t('RANGE LAB', 195, 333, 38, '', 'nC') + r(66, 372, 122, 122, '#FFFDF8', 6) +
      [...Array(169)].map((_, n) => { const y = Math.floor(n / 13), x = n % 13, v = (y + x * .7) / 13, on = y <= x ? v < 1.1 : v < .75; return `<rect x="${(71 + x * 8.7).toFixed(1)}" y="${(377 + y * 8.7).toFixed(1)}" width="7.4" height="7.4" fill="${!on ? '#C9CFD6' : v < .45 ? '#FF5A36' : v < .8 ? '#3D7BFF' : '#A8A397'}"/>`; }).join('')) + p('M158,640 V528 H232 V640 Z', '#BFF1FF') + p('M195,528 V640', 'none', 3),
    // The Tower (coming soon, user 12-22): a tall stone tower with a grape-purple spire; the fruits will wait on each floor (Fruit Duel)
    tower: p('M118,640 V196 H272 V640 Z', '#CBBFA8') + [232, 288, 344, 400, 456, 512, 568].map((y, i) => p(`M118,${y} H272` + [0, 1, 2].map(k => ` M${148 + k * 46 + (i % 2) * 23},${y} V${y + 56}`).join(''), 'none', 2.5)).join('') +
      [118, 152, 186, 220, 254].map(x => r(x, 176, 18, 22, '#CBBFA8', 2, 3)).join('') + p('M108,178 L195,122 L282,178 Z', '#7A5BC7') + p('M195,122 V140', 'none', 3) + c(195, 120, 7, '#FFD04A', 3) +
      `<rect class="lt" x="172" y="214" width="46" height="58" rx="23" stroke="${K}" stroke-width="3.5"/>` + `<rect class="lt" x="134" y="420" width="30" height="44" rx="15" stroke="${K}" stroke-width="3"/><rect class="lt" x="226" y="420" width="30" height="44" rx="15" stroke="${K}" stroke-width="3"/>` +
      door(165, 60, 566, '#6B4A2E') + c(214, 606, 3.5, '#FFE08A', 2) + sg(r(92, 312, 206, 52, '#2B1A3A', 12) + t('THE TOWER', 195, 349, 33, '', 'nC') + r(112, 494, 166, 38, '#FF5A36', 9) + t('COMING SOON', 195, 520, 20, '#FFFDF8')),
    // Fruit Cup (coming soon, user 12-22): a stadium under half an orange, a trophy on top
    cup: p('M24,640 V392 H366 V640 Z', '#F3E6CC') + [62, 124, 248, 310].map(x => p(`M${x - 2},560 V482 A20,20 0 0 1 ${x + 38},482 V560 Z`, '#E7D3AE', 3) + `<rect class="lt" x="${x + 6}" y="488" width="24" height="30" rx="12" stroke="${K}" stroke-width="2.5"/>`).join('') +
      p('M24,394 A171,171 0 0 1 366,394 Z', '#FF9A3C') + p('M44,394 A151,151 0 0 1 346,394 Z', '#FFC56B', 3) + [-80, -55, -30, 0, 30, 55, 80].map(a => { const q = (a - 90) * Math.PI / 180; return p(`M195,394 L${(195 + 148 * Math.cos(q)).toFixed(1)},${(394 + 148 * Math.sin(q)).toFixed(1)}`, 'none', 2.5); }).join('') +
      p('M170,226 H220 Q220,262 195,268 Q170,262 170,226 Z', '#FFD04A') + p('M170,234 Q150,236 156,252 Q162,262 174,256 M220,234 Q240,236 234,252 Q228,262 216,256', 'none', 3) + p('M190,268 H200 V282 H190 Z M178,282 H212 V292 H178 Z', '#E0A93A', 3) +
      sg(r(70, 404, 250, 56, '#1B1A17', 12) + t('FRUIT CUP', 195, 444, 38, '', 'nY') + r(112, 476, 166, 38, '#FF5A36', 9) + t('COMING SOON', 195, 502, 20, '#FFFDF8')) +
      door(160, 70, 560, '#2F8F5B') + c(222, 604, 3.5, '#FFE08A', 2) + `<path d="M24,641 H366 L346,700 H44 Z" fill="#2F8F5B"/>`
  };
  // who is home: [artboard, window x, y, w, h, corner radius, frame colour, [[fruit, left, top, size]...]]
  const HOME = [
    ['academy', '#F4525A', [118, 366, 154, 134, 18], [['F_Dealer', -4, -8, 156]]],
    ['gym', '#FBC02D', [118, 354, 154, 134, 18], [['Theo', -10, -22, 172]]],
    ['bar', '#A678DE', [66, 360, 258, 142, 14], [['Mika', -8, -8, 166], ['Jun', 102, -14, 166]]],
    ['museum', '#F2464B', [132, 356, 126, 146, 4], [['Rosa', -26, -14, 170]], 'border:9px solid #E0A93A;outline:3.5px solid #1B1A17;box-shadow:inset 0 0 0 3.5px #1B1A17'],
    ['lab', '#5872DA', [202, 372, 122, 122, 12], [['Dex', -20, -14, 154]]],
    ['tower', '#7A5BC7', [0, 0, 0, 0, 0], [], 'display:none'],   // coming soon: nobody home yet
    ['cup', '#FF9A3C', [0, 0, 0, 0, 0], [], 'display:none']
  ];
  box.innerHTML = `<svg width="0" height="0" style="width:0;height:0"><defs><pattern id="vPine" width="43" height="43" patternUnits="userSpaceOnUse" patternTransform="translate(22 18)"><path d="M0,0 L43,43 M43,0 L0,43" stroke="#E39A1C" stroke-width="3"/></pattern></defs></svg><div class="tr">` + HOME.map(([id, f, [x, y, w, h, q], , st = ''], i) =>
    `<div class="pl" style="left:${i * W}px"><svg viewBox="0 0 390 844"><g class="wl">${ART[id].replace(/\u0001[^\u0001]*\u0001/g, "")}${tree(f)}</g>${(ART[id].match(/\u0001[^\u0001]*\u0001/g) || []).join("").replace(/\u0001/g, "")}${lamp}</svg><div class="wn" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;border-radius:${q}px;${st}"></div></div>`).join('') + '</div>';
  document.getElementById('street').after(box);
  const tr = box.querySelector('.tr'), wins = box.querySelectorAll('.wn'), L = HOME.map(() => ({ on: false, r: null })); let at = -1, lastCam = null, lastDark = null;
  function show(i, on) {   // fruits are built the first time their building comes into view and stop drawing when it leaves
    const s = L[i]; if (s.on === on) return; s.on = on;
    if (!s.r) { if (on) s.r = HOME[i][3].map(([n, x, y, z]) => { const cv = document.createElement('canvas'); cv.style.cssText = `left:${x}px;top:${y}px;width:${z}px;height:${z}px`; wins[i].appendChild(cv);
      return makeRive(cv, n, 'State Machine 1', true).then(q => { if (q) stand(q); if (q && !s.on) q.pause(); return q; }); }); return; }
    s.r.forEach(q => q.then(v => v && (s.on ? v.play() : v.pause())));
  }
  // life at home: every few seconds whoever is in view does something of their own
  const LIFE = { academy: [['nod', 'sig', 'lookL', 'wink', 'bow', 'smug']], gym: [['slam', 'sig', 'smug', 'cheer', 'raise', 'lookR']], bar: [['lookR', 'sus', 'sig', 'nod', 'laugh', 'shrug'], ['lookL', 'laugh', 'tap', 'sig', 'nod']], museum: [['wow', 'sig', 'lookL', 'wink', 'lean', 'smug']], lab: [['think', 'sig', 'lean', 'nod', 'tilt', 'shrug']], tower: [], cup: [] };
  let beat = 0;
  setInterval(() => { const s = L[at]; if (!s || !s.on || !s.r || document.hidden) return; beat++;
    const n = s.r.length; if (!n) return; const j = beat % n, m = LIFE[HOME[at][0]][j]; s.r[j].then(v => v && s.on && fire(v, lastDark && beat % 3 === 0 ? (beat % 2 ? 'yawn' : 'doze') : m[Math.floor(beat / n) % m.length])); }, 4300);   // after dark they get sleepy
  window.BC_VILLAGE = {
    tick(cam, dark) {
      if (cam !== lastCam) { lastCam = cam; tr.style.transform = `translate3d(${-cam}px,0,0)`; }
      if (dark !== lastDark) { lastDark = dark; box.classList.toggle('dark', dark); }
      HOME.forEach((_, i) => show(i, Math.abs(i * W - cam) < W - 2));
      const k = Math.round(cam / W); if (Math.abs(k * W - cam) < 6 && k !== at && L[k]) { at = k; (L[k].r || []).forEach(q => q.then(v => v && at === k && fire(v, 'wave'))); }   // they wave when you arrive
    },
    pause() { HOME.forEach((_, i) => show(i, false)); },
    gate(k) { const g = box.querySelector(`.gt[data-k="${k}"]`); if (!g) return; g.classList.add('open'); setTimeout(() => g.classList.remove('open'), 2200); }   // a casino door swings open, and shuts again behind you
  };
})();
