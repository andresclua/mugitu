// site.js: lo que comparten todas las páginas. La tinta y el cursor viven fuera de #pagefold y nunca se reinician;
// cada página es una función que arranca dentro de un scope de mugitu y se congela cuando Pagefold trae la siguiente.
(() => {
const { tweenTo, tweenFromTo, follow, spring, responsive, utils, engine, scope } = mugitu;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
mugitu.defaults({ easing: 'out3', duration: 0.8 });

// ---------- ratón: mueve la tinta (M) y el cursor ----------
const M = { x: 9, y: 9 };
// two speeds: light, and heavy while the home's library still carries every feature (U.heavy, chapters 1-3)
const pair = (t, p, d, dh) => [follow(t, p, { duration: d }), follow(t, p, { duration: dh, easing: 'inOut2' })];
const FX = pair(M, 'x', 0.6, 2.2), FY = pair(M, 'y', 0.6, 2.2), CX = pair('#cursor', 'x', 0.15, 0.5), CY = pair('#cursor', 'y', 0.15, 0.5);
addEventListener('pointermove', e => {
  const h = +((INK?.U?.heavy ?? 0) > 0.5);
  FX[h](utils.mapRange(0, innerWidth, -1, 1, e.clientX)); FY[h](utils.mapRange(0, innerHeight, 1, -1, e.clientY));
  CX[h](e.clientX); CY[h](e.clientY);
});

const PAGES = {
// ================= home =================
home(root, { signal, revealed }) {

  const { tweenTo, tweenFromTo, set, sequence, defaults, scrollZone, split, follow, alter, scrollTo, kill } = mugitu.within(root);
  const read = (el, k) => new DOMMatrix(getComputedStyle(el).transform)[k === 'x' ? 'e' : 'f'];  // ponytail: read() is v1, not in the prototype
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const fmt = n => n.toFixed(1);
  defaults({ easing: 'out3', duration: 0.8 });

  // ---------- botones: copiar, ir a, y pulsación con spring ----------
  $$('[data-copy]').forEach(b => b.addEventListener('click', async () => {
    const ok = b.querySelector('.ok');
    try { await navigator.clipboard.writeText(b.dataset.copy); ok.textContent = 'copied'; } catch { ok.textContent = 'copy it by hand'; }
    setTimeout(() => ok.textContent = '', 1600);
  }));
  // the nav's /#features on the home: glide there instead of reloading
  $$('a[href^="/#"]').forEach(a => { const t = $(a.getAttribute('href').slice(1)); t && a.addEventListener('click', e => { e.preventDefault(); scrollTo(t, { duration: 1.4, easing: 'inOut3' }); }); });
  $$('[data-to]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); const t = a.dataset.to; scrollTo(t === '0' ? 0 : t, { offset: 0, duration: 1.4, easing: 'inOut3' }); }));
  if (!still) $$('.btn, .probe button').forEach(b => {
    b.addEventListener('pointerdown', () => tweenTo(b, { scale: 0.93, duration: 0.12, easing: 'out2' }));
    const up = () => tweenTo(b, { scale: 1, easing: spring({ stiffness: 320, damping: 11 }) });
    b.addEventListener('pointerup', up); b.addEventListener('pointerleave', up);
  });

  // ---------- estado del fondo: objetos planos que mugitu anima ----------
  const U = { intro: still ? 1 : 0, fall: 0, core: 0, red: 0, s1: 0, s2: 0, s3: 0, s4: 0, burst: 0, kb: 0, hov: 0, heavy: still ? 0 : 1 };
  const M = { x: 9, y: 9 };
  const stage = () => U.s1 + U.s2 + U.s3 + U.s4;

  // ---------- render: el campo, el contador y el panel en vivo ----------
  const kb = $('#kb'), kbl = $('#kbl');
  const LV = [0, 1, 2, 3].map(i => [$('#lv' + i), $('#lb' + i)]);
  let lastKb = '', frameN = 0;
  engine.add(() => {
    const v = fmt(U.kb);
    if (v !== lastKb) { lastKb = v; kb.textContent = v; }
    if (++frameN % 4) return;
    [[U.fall, 1], [U.core, 1], [stage(), 4], [M.x > 2 ? 0 : M.x, 1, -1]].forEach(([val, max, min = 0], i) => {
      LV[i][0].style.transform = `scaleX(${utils.clamp(0, 1, (val - min) / (max - min))})`;
      LV[i][1].textContent = val.toFixed(2);
    });
  }, 'render');

  // ---------- titulares divididos en letras ----------
  const heads = new Map();
  $$('.split').forEach(h => {
    const sp = split(h, 'chars');
    sp.words.forEach(w => w.classList.add('w'));
    heads.set(h, sp);
  });
  const charsOf = sel => heads.get($(sel)).chars;
  const rise = (chars, extra = {}) => tweenFromTo(chars, { yPercent: [115, 0], rotate: [10, 0], lag: 0.018, duration: 0.7, easing: 'out4', ...extra });

  // ---------- entrada ----------
  const go = () => {
    if (still) return;
    revealed.then(() => tweenTo(U, { intro: 1, duration: 2.4, easing: 'out4' }));
    rise(charsOf('.s0 .big'), { delay: 0.25 });
    tweenFromTo('.s0 p', { y: [24, 0], autoAlpha: [0, 1], lag: 0.1, delay: 0.7 });
  };
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(go);

  // ---------- 'ink' and 'magenta' in the copy: hover (or tap) swells that colour in the ink ----------
  for (const w of $$('.iw')) {
    const to = v => tweenTo(U, { hov: v, duration: v ? 0.5 : 0.8, easing: 'out3' });
    w.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') to(+w.dataset.hov); });
    w.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') to(0); });
    // a tap has no hover: swell, hold, let go
    w.addEventListener('click', () => { if (!matchMedia('(hover: hover)').matches) sequence().tweenTo(U, { hov: +w.dataset.hov, duration: 0.4, easing: 'out3' }).tweenTo(U, { hov: 0, duration: 0.9 }, '+=0.9'); });
  }

  // ---------- la historia: fijada y pegada al scroll, sin snap (el scroll queda donde lo deja quien lee) ----------
  const diet = sequence({ scroll: { el: '.act1', from: { element: 'top', screen: 'top' }, to: '+=3600', pin: true, attached: true, friction: still ? 0 : 0.35 } })
    .label('peso', 0)
    .tweenTo('.s0', { autoAlpha: 0, y: -40, duration: 0.5 }, 0.5)
    .tweenFromTo('.s1', { autoAlpha: [0, 1], duration: 0.2 }, '<')
    .tweenFromTo(charsOf('.s1 .big'), { yPercent: [115, 0], lag: 0.02, duration: 0.5, easing: 'out3' }, '<')
    .tweenTo(U, { red: 1, duration: 0.8, easing: 'inOut2' }, '<')
    .label('nada')
    .tweenTo('.s1', { autoAlpha: 0, y: -40, duration: 0.5 }, '+=0.9')
    .tweenFromTo('.s2', { autoAlpha: [0, 1], duration: 0.2 }, '<')
    .tweenFromTo(charsOf('.s2 .big'), { yPercent: [115, 0], lag: 0.02, duration: 0.5, easing: 'out3' }, '<')
    .tweenTo(U, { fall: 1, duration: 3, easing: 'inOut2' }, '<')
    .tweenTo(U, { red: 0, duration: 1.2 }, '<+=1.8')
    .tweenTo('.s2', { autoAlpha: 0, y: -40, duration: 0.5 }, '-=0.3')
    .tweenFromTo('.s3', { autoAlpha: [0, 1], duration: 0.2 }, '<')
    .tweenFromTo(charsOf('.s3 .big'), { yPercent: [115, 0], lag: 0.02, duration: 0.5, easing: 'out3' }, '<')
    .tweenTo(U, { core: 1, duration: 1.1, easing: 'out3' }, '<')
    .tweenTo(U, { heavy: 0, duration: 0.6 }, '<')   // only what you call: the ink answers the mouse light again
    .tweenFromTo('.meter', { autoAlpha: [0, 1], duration: 0.3 }, '<')
    .tweenFromTo(U, { kb: [0, 14.5], duration: 1, easing: 'out3' }, '<')
    .label('nucleo')
    .tweenTo('.meter', { autoAlpha: 0.0001, duration: 0.4 }, '+=0.9');

  // ---------- marquesina gigante: responsive cambia el recorrido ----------
  responsive({
    '(min-width: 901px)': () => {
      tweenTo('.m1', { xPercent: -28, easing: 'linear', scroll: { el: '#marquee', from: { element: 'top', screen: 'bottom' }, to: { element: 'bottom', screen: 'top' }, attached: true } });
      tweenFromTo('.m2', { xPercent: [-28, 0], easing: 'linear', scroll: { el: '#marquee', from: { element: 'top', screen: 'bottom' }, to: { element: 'bottom', screen: 'top' }, attached: true } });
    },
    '(max-width: 900px)': () => {
      tweenTo('.m1', { xPercent: -55, easing: 'linear', scroll: { el: '#marquee', from: { element: 'top', screen: 'bottom' }, to: { element: 'bottom', screen: 'top' }, attached: true } });
      tweenFromTo('.m2', { xPercent: [-55, 0], easing: 'linear', scroll: { el: '#marquee', from: { element: 'top', screen: 'bottom' }, to: { element: 'bottom', screen: 'top' }, attached: true } });
    }
  });

  // ---------- el campo cambia de forma con cada capítulo ----------
  const morph = (key, el) => tweenTo(U, { [key]: 1, easing: 'inOut2', scroll: { el, from: { element: 'top', screen: 'bottom' }, to: { element: 'top', screen: 'top+=20%' }, attached: true, friction: 0.3 } });
  morph('s1', '#frame'); morph('s2', '#try'); morph('s3', '#open'); morph('s4', '#end');

  // ---------- titulares de capítulo: suben letra a letra al entrar ----------
  if (!still) $$('.chap .split').forEach(h => {
    const chars = heads.get(h).chars;
    set(chars, { yPercent: 115 });
    scrollZone({ el: h, from: { element: 'top', screen: 'bottom-=12%' }, once: true, on: { enter: () => rise(chars) } });
  });

  // ---------- nav sólida desde la marquesina hasta el final ----------

  // ---------- capítulo 2: many animations. Pinned; the ink sheds real particles and the frame stays on time ----------
  {
    const sec = $('#frame'), box = $('.fx-dots'), sws = $$('.fx-sw');
    const MAX = innerWidth < 600 ? 900 : 2000, FX = { n: 0 };
    const fmt = n => Math.round(n).toLocaleString('en');
    let seed = 11;
    const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    // each particle: a real element, born on the edge of the ink blob, drifting out, reborn when it leaves
    const P = Array.from({ length: still ? 0 : MAX }, () => ({ a: 0, s: 0, life: 0, ox: 0, oy: 0, rx: 0, ry: 0 }));
    box.innerHTML = P.map(() => `<i${rnd() < 0.22 ? ' class="y"' : ''} hidden></i>`).join('');
    const els = [...box.children], mx = new Float32Array(P.length), my = new Float32Array(P.length);
    // where the ink draws its chapter-1 blob (ink.js: shift .36 on wide screens, -.3 down on phones; radius .38 of uK)
    let W = innerWidth, H = innerHeight;
    const wide = () => W > 900;
    const C = () => wide() ? [W * 0.68, H * 0.5] : [W * 0.5, H * 0.65];
    const RB = () => 0.38 * (wide() ? 0.62 : Math.min(0.62, W / H * 0.95)) * H;
    addEventListener('resize', () => { W = innerWidth; H = innerHeight; }, { signal });
    const ptr = { x: -1e4, y: -1e4 };
    addEventListener('pointermove', e => { ptr.x = e.clientX; ptr.y = e.clientY; }, { signal });
    const spawn = (p, i) => {
      p.a = rnd() * 6.283; p.s = 0.25 + rnd() * rnd() * 1.6; p.life = 0; p.ox = p.oy = p.rx = p.ry = 0;
      const [cx, cy] = C(), r = RB() * (0.45 + 0.5 * rnd());   // born inside the ink, so they leave it instead of floating beside it
      els[i].style.left = cx + Math.cos(p.a) * r + 'px'; els[i].style.top = cy + Math.sin(p.a) * r * 0.8 + 'px';
    };
    // one particle: from where it measured (x, y) to its next spot
    const move = (el, i, x, y) => {
      const p = P[i]; p.life++;
      x += p.rx; y += p.ry;   // offsetLeft/Top are whole pixels: add back the fraction, or a slow particle never moves
      const [cx, cy] = C(), dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1;
      const vx = (dx - dy * 0.5) / d * p.s, vy = (dy + dx * 0.5) / d * p.s;   // outward, with a swirl
      const px = x - ptr.x, py = y - ptr.y, pd = px * px + py * py;
      if (pd < 9000) { const k = Math.sqrt(pd) || 1; p.ox += px / k * 3; p.oy += py / k * 3; }
      p.ox *= 0.92; p.oy *= 0.92;
      const nx = x + vx + p.ox, ny = y + vy + p.oy;
      if (nx < -10 || ny < -10 || nx > W + 10 || ny > H + 10 || p.life > 900) return spawn(p, i);
      const wx = Math.round(nx), wy = Math.round(ny); p.rx = nx - wx; p.ry = ny - wy;
      el.style.left = wx + 'px'; el.style.top = wy + 'px';
    };
    let n = 0, on = true, live = false;
    const count = () => {
      const want = Math.min(P.length, Math.round(FX.n));
      while (n < want) { els[n].hidden = false; spawn(P[n], n); n++; }
      while (n > want) els[--n].hidden = true;
    };
    // on: mugitu's phases, every read before any write. Off: the same work, read and write one by one
    // only while the section (its pin spacer) is on screen; leaving it turns the ordering back on, the rest of the page never stutters.
    // One rect per frame, read in the read phase like everything else
    const readAll = () => {
      const r = (sec.parentElement.classList.contains('pin-spacer') ? sec.parentElement : sec).getBoundingClientRect(), was = live;
      live = r.bottom > 0 && r.top < H;
      if (was && !live && !on) order(true);
      if (!was && live) lastT = 0;
      if (!live || !on) return;
      for (let i = 0; i < n; i++) { mx[i] = els[i].offsetLeft; my[i] = els[i].offsetTop; } };
    const writeAll = () => {
      if (!live) return; count();
      if (on) for (let i = 0; i < n; i++) move(els[i], i, mx[i], my[i]);
      else for (let i = 0; i < n; i++) { const el = els[i]; move(el, i, el.offsetLeft, el.offsetTop); }
    };
    // the numbers: real frame times while the section is on screen
    const F = $('#fxF'), times = []; let lastT = 0, k = 0;
    const meter = () => {
      if (!live) return;
      const t = performance.now(); if (lastT) { times.push(t - lastT); if (times.length > 30) times.shift(); } lastT = t;
      if (++k % 8) return;
      if (times.length) F.textContent = Math.min(60, Math.round(1000 / (times.reduce((a, b) => a + b, 0) / times.length)));
      const c = fmt(n); $('#fxC').textContent = $('#fxN').textContent = c; $('#fxR').textContent = c + ' reads';
      $('#fxY').textContent = on ? '1' : c; $('#fxL').textContent = on ? '1 layout' : c + ' layouts';
      $$('.fx-chip').forEach((el, i) => el.classList.toggle('lit', i === Math.floor(t / 500) % 3));
    };
    if (!still) { engine.add(readAll, 'read'); engine.add(writeAll); engine.add(meter, 'render'); }
    const order = v => {
      on = v; sec.classList.toggle('off', !on); times.length = 0;
      sws.forEach(b => b.setAttribute('aria-checked', on));
      tweenTo(U, { red: on ? 0 : 1, duration: 0.4 });   // ink.js tints the chapter-1 blob red with uRed
    };
    sws.forEach(b => b.addEventListener('click', () => order(!on)));
    const steps = ['.f0', '.f1', '.f2', '.f3'].map(s => $(s));
    if (!still) { set(charsOf('.f0 .big'), { yPercent: 115 }); scrollZone({ el: sec, from: { element: 'top', screen: 'bottom-=12%' }, once: true, on: { enter: () => rise(charsOf('.f0 .big')) } }); }
    const swap = (from, to, chars) => (sq, at) => sq
      .tweenTo(from, { autoAlpha: 0, y: -40, duration: 0.5 }, at)
      .tweenFromTo(to, { autoAlpha: [0, 1], y: [0, 0], duration: 0.2 }, '<')
      .tweenFromTo(chars || to.querySelector('.big'), chars ? { yPercent: [115, 0], lag: 0.02, duration: 0.5, easing: 'out3' } : { y: [60, 0], autoAlpha: [0, 1], duration: 0.5, easing: 'out3' }, '<');
    let sq = sequence({ scroll: { el: sec, from: { element: 'top', screen: 'top' }, to: '+=3200', pin: true, attached: true, friction: still ? 0 : 0.35 } });
    // the bar rises in as the story starts and leaves before the section scrolls away: the frame, then its numbers one by one
    const hudIn = $$('.fx-stat span, .fx-hud .fx-sw');
    sq = sq.tweenFromTo('.fx-hud', { y: [70, 0], autoAlpha: [0, 1], scale: [0.94, 1], duration: 0.5, easing: 'out3' }, 0)
      .tweenFromTo(hudIn, { y: [24, 0], autoAlpha: [0, 1], lag: 0.06, duration: 0.4, easing: 'out3' }, 0.1);
    sq = swap(steps[0], steps[1])(sq, 0.6);
    sq = sq.tweenTo(FX, { n: P.length, duration: 2, easing: 'inOut2' }, '<');
    sq = swap(steps[1], steps[2], charsOf('.f2 .big'))(sq, '+=0.4');
    sq = swap(steps[2], steps[3], charsOf('.f3 .big'))(sq, '+=1.4');
    sq = sq.tweenTo(FX, { n: P.length, duration: 1.2 });   // hold the last step so there is time to play with the switch
    sq.tweenTo([...hudIn].reverse(), { y: -18, autoAlpha: 0, lag: 0.05, duration: 0.35, easing: 'inOut3' })
      .tweenTo('.fx-hud', { y: 80, autoAlpha: 0, scale: 0.92, duration: 0.6, easing: 'inOut3' }, '-=0.2')
      .tweenTo('.f3', { autoAlpha: 0, y: -40, duration: 0.6, easing: 'inOut3' }, '<')
      .tweenTo('.fx-dots', { autoAlpha: 0, duration: 0.7, easing: 'inOut2' }, '<')
      .tweenTo(FX, { n: P.length, duration: 0.8 });   // empty tail: with the scroll's friction the bar is gone before the pin lets go
    FX.n = still ? 0 : 60;
    if (still) $('#fxN').textContent = fmt(MAX);   // nothing moves with reduced motion: the line still tells the size
  }

  // ---------- capítulo 3: banco de pruebas sobre el titular ----------
  {
    const H = $('#anyH'), sp = heads.get(H), ran = $('#ran'), name = $('#ranName');
    const P = {
      split: ['split', `const { chars } = split('#anyH', 'chars')
  tweenFromTo(chars, {
    yPercent: [-120, 0], rotate: [-12, 0],
    lag: 0.025, easing: 'out3'
  })`, () => tweenFromTo(sp.chars, { yPercent: [-120, 0], rotate: [-12, 0], lag: 0.025, duration: 0.6, easing: 'out3' })],
      spring: ['spring', `tweenFromTo('#anyH', {
    scale: [0.85, 1],
    easing: spring({ stiffness: 220, damping: 9 })
  })`, () => tweenFromTo(H, { scale: [0.85, 1], easing: spring({ stiffness: 220, damping: 9 }) })],
      alter: ['alter', `alter(words, () =>
    $('#anyH').classList.toggle('center'),
    { duration: 0.7, easing: 'inOut3', lag: 0.03 }
  )`, () => alter(sp.words, () => H.classList.toggle('center'), { duration: 0.7, easing: 'inOut3', lag: 0.03 })],
      color: ['CSS variable', `tweenTo('#anyH', {
    '--hue': utils.random(0, 360, 1),
    duration: 0.8
  })`, () => tweenTo(H, { '--hue': utils.random(0, 360, 1), duration: 0.8 })],
      burst: ['WebGL', `tweenFromTo(uniforms, {
    burst: [0, 4],
    duration: 1.6,
    easing: 'inOut2'
  })`, () => tweenFromTo(U, { burst: [0, 4], duration: 1.6, easing: 'inOut2', onComplete: () => U.burst = 0 })]
    };
    $$('.probe button').forEach(b => b.addEventListener('click', () => {
      const [label, code, run] = P[b.dataset.p];
      $$('.probe button').forEach(x => x.setAttribute('aria-pressed', x === b));
      name.textContent = label; ran.textContent = code;
      tweenFromTo(ran, { autoAlpha: [0, 1], x: [-10, 0], duration: 0.35 });
      run();
    }));
  }


  // ---------- what is inside: one drawing per product, looping softly (still with reduced motion) ----------
  if (!still) {
    const loop = { repeat: -1, yoyo: true, repeatDelay: 0.4 };
    tweenTo('.product[data-k=core] .dot', { x: 320, duration: 1.4, easing: 'inOut3', ...loop });
    tweenFromTo('.product[data-k=scroll] .bars i', { scaleX: [0.1, 1], lag: 0.15, duration: 0.9, easing: 'out3', ...loop });
    tweenFromTo('.product[data-k=text] .word span', { yPercent: [110, 0], lag: 0.06, duration: 0.6, easing: 'out3', ...loop, repeatDelay: 1 });
    { const p = $('.product[data-k=shapes] .line'), L = p.getTotalLength();
      tweenFromTo(p, { strokeDasharray: [L + ' ' + L, L + ' ' + L], strokeDashoffset: [L, 0], duration: 1.6, easing: 'inOut2', ...loop }); }
    tweenFromTo('.product[data-k=interaction] .puck2', { x: [-110, 110], rotate: [-30, 30], duration: 1.1, easing: 'out4', ...loop });
    tweenFromTo('.product[data-k=physics] .ball', { y: [0, 110], duration: 1.1, easing: 'outBounce', repeat: -1, repeatDelay: 0.8 });
  }

  // ---------- chapter 4: one import per idea, a pinned track that scrolls sideways ----------
  {
    const track = $('#track'), cards = $$('.fp'), n = cards.length;
    const dist = () => track.scrollWidth - innerWidth;
    // each card owns a paused animation; the horizontal progress scrubs the one in view
    const anims = {
      scroll: sequence({ paused: true }).tweenFromTo('.fp[data-k=scroll] .rows i', { scaleX: [0.08, 1], lag: 0.12, duration: 0.6, easing: 'out3' }),
      text: (() => { const W = 'Animate more.', el = $('#wr'), sc = $('#scr'), C = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*', o = { p: 0 };
        return tweenTo(o, { p: 1, duration: 1, easing: 'linear', paused: true, onUpdate: () => {
          el.textContent = W.slice(0, Math.round(o.p * W.length));
          const k = Math.round(o.p * 13); sc.textContent = 'DOWNLOAD LESS'.slice(0, k) + Array.from({ length: 13 - k }, () => C[utils.random(0, C.length - 1, 1)]).join('');
        } }); })(),
      svg: (() => { const p = $('#tr'), L = p.getTotalLength();
        return sequence({ paused: true })
          .tweenFromTo(p, { strokeDasharray: [L + ' ' + L, L + ' ' + L], strokeDashoffset: [L, 0], duration: 1, easing: 'inOut2' })
          .tweenTo('#mo', { d: 'M380 70 C 395 15, 480 20, 470 70 C 462 120, 392 126, 380 70', fill: '#fff447', duration: 1 }, 0); })(),
      // the token rides the dashed path itself: a point at each length, scaled like the svg (viewBox 600×260, preserveAspectRatio none)
      path: (() => { const v = $('#pvis'), p = v.querySelector('path'), tok = $('#tok'), L = p.getTotalLength(), o = { t: 0 };
        const put = () => { const q = p.getPointAtLength(o.t * L); tok.style.transform = `translate(${q.x * v.clientWidth / 600}px,${q.y * v.clientHeight / 260}px) scale(${0.6 + 0.6 * Math.sin(Math.PI * o.t)})`; };
        put(); addEventListener('resize', put);
        return tweenTo(o, { t: 1, duration: 1, easing: 'linear', paused: true, onUpdate: put }); })()
    };
    let alterState = false;
    const local = i => (p) => utils.clamp(0, 1, p * (n - 1) - i + 0.9);
    // the cards lean a little with the sideways speed, and follow brings them back upright when it stops
    const skews = cards.map(c => follow(c, 'skewX', { duration: 0.5 }));
    let lp = 0, lt = performance.now(), rest;
    const lean = s => {
      const t = performance.now(), v = (s.progress - lp) * dist() / Math.max(1, t - lt) * 1000;
      lp = s.progress; lt = t;
      if (still) return;
      const k = utils.clamp(-6, 6, v / -250);
      skews.forEach(f => f(k));
      clearTimeout(rest); rest = setTimeout(() => skews.forEach(f => f(0)), 120);
    };
    tweenTo(track, { x: () => -dist(), easing: 'linear', scroll: { el: '#features', from: { element: 'top', screen: 'top' }, to: () => '+=' + dist(), pin: true, attached: true, friction: still ? 0 : 0.4,
      on: { update: s => (lean(s), cards).forEach((c, i) => {
        const lp = local(i)(s.progress), a = anims[c.dataset.k];
        if (a) a.progress = lp;
        if (c.dataset.k === 'alter' && (lp > 0.5) !== alterState) { alterState = lp > 0.5; const g = $('#agrid'); alter('#agrid i', () => g.classList.toggle('list', alterState), { duration: 0.7, easing: 'inOut3', lag: 0.03 }); }
      }) } } });
    // drag + fling, sketched with follow: the real module is mugitu/drag
    { const pk = $('#puck'), fx = follow(pk, 'x', { duration: 0.08 }), fy = follow(pk, 'y', { duration: 0.08 }); let d = null, vx = 0, vy = 0;
      pk.addEventListener('pointerdown', e => { pk.setPointerCapture(e.pointerId); d = { x: e.clientX - read(pk, 'x'), y: e.clientY - read(pk, 'y'), lx: e.clientX, ly: e.clientY }; kill(pk); });
      pk.addEventListener('pointermove', e => { if (!d) return; vx = e.clientX - d.lx; vy = e.clientY - d.ly; d.lx = e.clientX; d.ly = e.clientY; fx(e.clientX - d.x); fy(e.clientY - d.y); });
      pk.addEventListener('pointerup', () => { if (!d) return; d = null; const b = $('#dvis'), mx = b.clientWidth / 2 - 46, my = b.clientHeight / 2 - 46;
        tweenTo(pk, { x: utils.clamp(-mx, mx, read(pk, 'x') + vx * 14), y: utils.clamp(-my, my, read(pk, 'y') + vy * 14), duration: 0.9, easing: 'out4' }); }); }
    // gesture, sketched with plain listeners: the real module is mugitu/gesture
    { const box = $('#gvis'), ar = $('#arrow'), log = $('#glog'); let sy = null;
      const show = (dir, how) => { tweenTo(ar, { rotate: { down: 0, up: 180, left: 90, right: -90 }[dir], duration: 0.4, easing: spring({ stiffness: 260, damping: 14 }) }); tweenFromTo(ar, { scale: [1.4, 1], duration: 0.4 }); log.textContent = `on.${dir}  ·  ${how}`; };
      box.addEventListener('wheel', e => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) show(e.deltaY > 0 ? 'down' : 'up', 'wheel'); else show(e.deltaX > 0 ? 'right' : 'left', 'wheel'); }, { passive: true });
      box.addEventListener('pointerdown', e => sy = [e.clientX, e.clientY]);
      addEventListener('pointerup', e => { if (!sy) return; const dx = e.clientX - sy[0], dy = e.clientY - sy[1]; sy = null; if (Math.hypot(dx, dy) < 20) return; show(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'), e.pointerType === 'touch' ? 'swipe' : 'drag'); }, { signal }); }
  }

  // ---------- chapter 5: the comparison, bars on scroll and sorted with alter ----------
  {
    const ROWS = [['anime.js', '5.0.0', 'animate + onScroll', 18.8], ['GSAP', '3.15.1', 'gsap.to + ScrollTrigger', 45.5], ['Motion', '15.0.1', 'animate + scroll', 32.2], ['mugitu', '0.1.0', 'tweenTo + scroll', 12.2]]; // scripts/compare.mjs, 2026-12-07
    const box = $('#cmp'), btn = $('#sort'), MAX = 50;
    box.insertAdjacentHTML('beforeend', ROWS.map(([n, v, imp, kb]) => `<div class="crow${n === 'mugitu' ? ' me' : ''}" role="row" data-kb="${kb}" data-n="${n}"><b role="cell">${n} <small class="mono">${v}</small></b><code role="cell">${imp}</code><span role="cell" class="cbar"><i style="width:${kb / MAX * 100}%"></i></span><span role="cell" class="kb">${kb.toFixed(1)}</span></div>`).join(''));
    const bars = $$('#cmp i');
    if (still) set(bars, { scaleX: 1 });
    else scrollZone({ el: '#cmp', from: { element: 'top', screen: 'bottom-=15%' }, once: true, on: { enter: () => tweenTo(bars, { scaleX: 1, duration: 1, lag: 0.12, easing: 'out3' }) } });
    let bySize = false;
    btn.addEventListener('click', () => {
      bySize = !bySize;
      const rows = $$('#cmp .crow:not(.head)');
      alter(rows, () => rows.sort((a, b) => bySize ? a.dataset.kb - b.dataset.kb : a.dataset.n.localeCompare(b.dataset.n)).forEach(r => box.appendChild(r)), { duration: 0.8, easing: 'inOut3', lag: 0.04 });
      btn.textContent = bySize ? 'Sort by name' : 'Sort by size';
    });
  }

  // ---------- lo que usa esta página: entra por lotes ----------
  {
    const USED = [
      ['tweenTo · tweenFrom · tweenFromTo', 'everything that moves'], ['sequence + label', 'the story'], ['scroll · attached · friction', 'every section'],
      ['pin', 'the story stays in place'], ['split', 'every headline, letter by letter'],
      ['lag', 'letters, cards and bars'], ['alter', 'sorting the comparison and the test headline'], ['spring', 'every button press'],
      ['follow', 'the cursor and the ink around it'], ['scrollZone · once', 'the headlines'], ['scrollZone.batch', 'these cards'],
      ['scrollTo', 'the nav links'], ['responsive', 'the marquee on mobile and desktop'], ['utils', 'mapRange, clamp, interpolate, random'],
      ['defaults', "easing 'out3' for the whole page"], ['engine.add', 'the WebGL render, in the render phase'], ['plain objects', 'the background uniforms']
    ];
    $('#made').innerHTML = USED.map(([c, t]) => `<div class="in"><code>${c}</code><span>${t}</span></div>`).join('');
    if (!still) {
      set('.in', { y: 40, autoAlpha: 0 });
      scrollZone.batch('.in', { from: { element: 'top', screen: 'bottom-=6%' }, once: true, on: { enter: els => tweenTo(els, { y: 0, autoAlpha: 1, lag: 0.07 }) } });
    }
  }

  return { U, stage };

},

// ================= features/scroll =================
scroll(root, { signal, revealed }) {

  const { tweenTo, tweenFromTo, set, sequence, defaults, scrollZone, split, follow } = mugitu.within(root);
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  defaults({ easing: 'out3', duration: 0.8 });

  // la tinta: el mismo campo de la home, aquí en carriles y anillo
  const U = { intro: still ? 1 : 0, fall: 0, core: 0, red: 0, s1: 0, s2: 0, s3: 0, s4: 0, burst: 0 };

  // titulares por letras
  const heads = new Map();
  $$('.split').forEach(h => { const sp = split(h, 'chars'); sp.words.forEach(w => w.classList.add('w')); heads.set(h, sp); });
  const rise = (chars, extra = {}) => tweenFromTo(chars, { yPercent: [115, 0], rotate: [10, 0], lag: 0.018, duration: 0.7, easing: 'out4', ...extra });

  if (!still) {
    revealed.then(() => tweenTo(U, { intro: 1, duration: 2.4, easing: 'out4' }));
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => rise(heads.get($('.hero .split')).chars, { delay: 0.2 }));
  }
  if (!still) $$('.sec:not(.hero) .split, .side .split').forEach(h => { const c = heads.get(h).chars; set(c, { yPercent: 115 }); scrollZone({ el: h, from: { element: 'top', screen: 'bottom-=12%' }, once: true, on: { enter: () => rise(c) } }); });

  // la barra y el porcentaje: un tween atado al documento entero
  const pct = $('#pct');
  tweenTo('#prog', { scaleX: 1, easing: 'linear', scroll: { el: $('main'), from: { element: 'top', screen: 'top' }, to: { element: 'bottom', screen: 'bottom' }, attached: true, on: { update: s => pct && (pct.textContent = Math.round(s.progress * 100) + '%') } } });

  // el fondo cambia de forma por secciones
  const shape = (k, el) => tweenTo(U, { [k]: 1, easing: 'inOut2', scroll: { el, from: { element: 'top', screen: 'bottom' }, to: { element: 'top', screen: 'top+=20%' }, attached: true, friction: 0.3 } });
  shape('s1', '#attached'); shape('s2', '#side'); shape('s3', '#batch'); shape('s4', '.end');

  // 01 · attached + friction
  const rowScroll = f => ({ el: '#attached', from: { element: 'top', screen: 'bottom' }, to: { element: 'bottom', screen: 'top' }, attached: true, friction: still ? 0 : f });
  tweenFromTo('.r1', { xPercent: [0, -30], easing: 'linear', scroll: rowScroll(0) });
  tweenFromTo('.r2', { xPercent: [-30, 0], easing: 'linear', scroll: rowScroll(1.2) });
  tweenFromTo('.r3', { xPercent: [0, -30], easing: 'linear', scroll: rowScroll(0.3) });

  // 02 · pin + sequence + snap
  {
    const caps = $$('.cap'), cards = $$('.stack i'), dots = $$('#pin .dots i');
    set(cards, { y: 60, rotate: i => [-8, 6, -3][i], autoAlpha: 0 });
    set(cards[0], { y: 0, autoAlpha: 1 });
    set(caps[0], { autoAlpha: 1 });
    sequence({ scroll: { el: '#pin', from: { element: 'top', screen: 'top' }, to: '+=2400', pin: true, attached: true, friction: still ? 0 : 0.35,
        on: { update: s => dots.forEach((d, i) => d.classList.toggle('on', s.progress >= [0, .4, .8][i] - 0.01)) } } })
      .label('one', 0)
      .tweenTo(cards[0], { rotate: -14, x: -40, scale: 0.92, duration: 0.6 }, 0.4)
      .tweenTo(cards[1], { y: 0, autoAlpha: 1, duration: 0.6 }, '<')
      .tweenTo(caps[0], { autoAlpha: 0, y: -30, duration: 0.4 }, '<')
      .tweenFromTo(caps[1], { autoAlpha: [0, 1], y: [30, 0], duration: 0.4 }, '<+=0.2')
      .tweenTo(U, { core: 1, duration: 0.6 }, '<')
      .label('two')
      .tweenTo(cards[1], { rotate: 12, x: 40, scale: 0.92, duration: 0.6 }, '+=0.3')
      .tweenTo(cards[2], { y: 0, autoAlpha: 1, rotate: 0, duration: 0.6 }, '<')
      .tweenTo(caps[1], { autoAlpha: 0, y: -30, duration: 0.4 }, '<')
      .tweenFromTo(caps[2], { autoAlpha: [0, 1], y: [30, 0], duration: 0.4 }, '<+=0.2')
      .tweenTo(U, { core: 0, burst: 0.4, duration: 0.6 }, '<')
      .label('three')
      .tweenTo(U, { burst: 0, duration: 0.3 }, '+=0.3');
  }

  // 03 · sideways: pin + x, y dentro de cada panel la palabra va al revés
  {
    const tr = $('#htrack'), words = $$('.hp b'), panels = $$('.hp');
    const dist = () => tr.scrollWidth - innerWidth;
    tweenTo(tr, { x: () => -dist(), easing: 'linear', scroll: { el: '#side', from: { element: 'top', screen: 'top' }, to: () => '+=' + dist(), pin: true, attached: true, friction: still ? 0 : 0.5,
      on: { update: () => panels.forEach((p, i) => { const r = p.getBoundingClientRect(), k = (r.left + r.width / 2) / innerWidth - 0.5; words[i].style.transform = `translateX(${-k * 30}%)`; }) } } });
  }

  // 04 · velocity: on.update lee la velocidad, follow devuelve el sesgo a cero
  {
    const skew = follow('.vel b', 'skewX', { duration: 0.5 }), vv = $('#vv');
    let ly = scrollY, lt = performance.now(), v = 0;
    engine.add(() => { const t = performance.now(), dt = Math.max(1, t - lt); v = v * 0.7 + ((scrollY - ly) / dt * 1000) * 0.3; ly = scrollY; lt = t; }, 'read');
    scrollZone({ el: '#velocity', from: { element: 'top', screen: 'bottom' }, to: { element: 'bottom', screen: 'top' }, on: { update: () => { if (!still) skew(utils.clamp(-20, 20, v / -60)); vv.textContent = Math.round(v); } } });
    addEventListener('scroll', () => setTimeout(() => skew(0), 120), { passive: true, signal });
  }

  // 05 · zonas sin animación
  scrollZone({ el: '#zone', from: { element: 'top', screen: 'center' }, to: { element: 'bottom', screen: 'center' }, toggleClass: { targets: root, className: 'light' } });

  // 06 · lotes
  $('#tiles').innerHTML = '<i></i>'.repeat(24);
  if (!still) { set('#tiles i', { y: 50, scale: 0.6, autoAlpha: 0 }); scrollZone.batch('#tiles i', { from: { element: 'top', screen: 'bottom-=8%' }, once: true, on: { enter: els => tweenTo(els, { y: 0, scale: 1, autoAlpha: 1, lag: 0.06, easing: 'out4' }) } }); }

  return { U, stage: () => U.s1 + U.s2 + U.s3 + U.s4, cfg: { SX: [.3, .1, .3, 0, .3] } };

}
};

// ---------- bocetos de mugitu/drag y mugitu/gesture ----------
// ponytail: el prototipo no trae estos módulos; esto imita su forma de opciones (axis, within, stretch, fling, snap, on.*)
// con lo mínimo para enseñar las páginas. La versión real resuelve rotaciones, edgeScroll, clic-vs-arrastre, etc.
const sketchDrag = (el, o = {}) => {
  const { axis = 'xy', within, stretch = 0, fling = true, snap = {}, release, on = {}, signal } = o;
  const X = axis.includes('x'), Y = axis.includes('y'), sort = (a, b) => [Math.min(a, b), Math.max(a, b)];
  const d = { el, x: 0, y: 0, vx: 0, vy: 0, box: null, dragging: false };
  const box = () => { if (!within) return { x: [-1e9, 1e9], y: [-1e9, 1e9] };
    const w = within.getBoundingClientRect(), r = el.getBoundingClientRect();
    return { x: sort(w.left - r.left + d.x, w.right - r.right + d.x), y: sort(w.top - r.top + d.y, w.bottom - r.bottom + d.y) }; };
  const rub = (v, [a, z]) => v < a ? a - (a - v) * stretch : v > z ? z + (v - z) * stretch : v;
  const clamp = (v, [a, z]) => Math.min(z, Math.max(a, v));
  const render = () => el.style.transform = `translate(${d.x}px,${d.y}px)`;
  let st = null, last, tw = null;
  const glide = (tx, ty, ease, dur) => { tw?.kill(); tw = mugitu.tweenTo(d, { x: tx, y: ty, duration: dur, easing: ease, onUpdate: () => { render(); on.drag?.(d); } }); tw.then(() => on.rest?.(d)); };
  d.to = x => { d.box = box(); glide(clamp(x, d.box.x), d.y, 'out3', 0.4); };
  el.style.touchAction = X && Y ? 'none' : X ? 'pan-y' : 'pan-x';
  el.addEventListener('pointerdown', e => { tw?.kill(); d.box = box(); el.setPointerCapture(e.pointerId); st = [e.clientX - d.x, e.clientY - d.y]; last = [e.clientX, e.clientY, performance.now()]; d.vx = d.vy = 0; d.dragging = true; on.press?.(d); }, { signal });
  el.addEventListener('pointermove', e => { if (!st) return;
    const t = performance.now(), dt = Math.max(8, t - last[2]) / 1000;
    d.vx = d.vx * 0.3 + (e.clientX - last[0]) / dt * 0.7; d.vy = d.vy * 0.3 + (e.clientY - last[1]) / dt * 0.7; last = [e.clientX, e.clientY, t];
    if (X) d.x = rub(e.clientX - st[0], d.box.x);
    if (Y) d.y = rub(e.clientY - st[1], d.box.y);
    render(); on.drag?.(d); }, { signal });
  const up = () => { if (!st) return; st = null; d.dragging = false;
    if (performance.now() - last[2] > 80) d.vx = d.vy = 0;  // se paró antes de soltar: no hay lanzamiento
    let tx = d.x + (fling ? d.vx * 0.35 : 0), ty = d.y + (fling ? d.vy * 0.35 : 0);
    tx = clamp(snap.x ? snap.x(tx) : tx, d.box.x); ty = clamp(snap.y ? snap.y(ty) : ty, d.box.y);
    const r = on.release?.(d, tx, ty); if (r) [tx, ty] = r;
    glide(tx, ty, release || 'out4', fling ? 1 : 0.6); };
  el.addEventListener('pointerup', up, { signal }); el.addEventListener('pointercancel', up, { signal });
  render();
  return d;
};
const sketchGesture = (target, o = {}) => {
  const { threshold = 10, prevent = false, filter = () => true, restDelay = 0.25, hover = false, on = {}, signal } = o;
  const g = { dx: 0, dy: 0, vx: 0, vy: 0, dragging: false };
  let ax = 0, ay = 0, restT = 0, lastT = 0, prev = null;
  const feed = (dx, dy, how) => {
    const t = performance.now();
    if (lastT) { const dt = Math.max(8, t - lastT) / 1000; g.vx = g.vx * 0.4 + dx / dt * 0.6; g.vy = g.vy * 0.4 + dy / dt * 0.6; }
    lastT = t; g.dx = dx; g.dy = dy; ax += dx; ay += dy;
    on.change?.(g, how); on.move?.(g, how);
    if (Math.max(Math.abs(ax), Math.abs(ay)) >= threshold) { (Math.abs(ax) > Math.abs(ay) ? (ax > 0 ? on.right : on.left) : (ay > 0 ? on.down : on.up))?.(g, how); ax = ay = 0; }
    clearTimeout(restT); restT = setTimeout(() => { g.vx = g.vy = 0; ax = ay = 0; lastT = 0; on.rest?.(g); }, restDelay * 1000);
  };
  target.addEventListener('wheel', e => { if (!filter(e)) return; if (prevent) e.preventDefault(); feed(e.deltaX, e.deltaY, 'wheel'); }, { passive: !prevent, signal });
  target.addEventListener('pointerdown', e => { if (!filter(e)) return; g.dragging = true; prev = [e.clientX, e.clientY]; target.setPointerCapture(e.pointerId); on.press?.(g); }, { signal });
  target.addEventListener('pointermove', e => {
    const p = [e.clientX, e.clientY];
    if ((g.dragging || hover) && prev) feed(p[0] - prev[0], p[1] - prev[1], e.pointerType === 'touch' ? 'swipe' : g.dragging ? 'drag' : 'pointer');
    prev = p; }, { signal });
  const up = () => { if (!g.dragging) return; g.dragging = false; prev = null; on.release?.(g); };
  target.addEventListener('pointerup', up, { signal }); target.addEventListener('pointercancel', up, { signal });
  target.addEventListener('pointerleave', () => { if (!g.dragging) prev = null; }, { signal });
  return g;
};

// lo que comparten las páginas de feature: titulares, barra de progreso, entrada de la tinta y cambio de forma por sección
const featureBase = (root, V, U, revealed) => {
  const { tweenTo, tweenFromTo, set, scrollZone, split } = V;
  const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const heads = new Map();
  $$('.split').forEach(h => { const sp = split(h, 'chars'); sp.words.forEach(w => w.classList.add('w')); heads.set(h, sp); });
  const rise = (chars, extra = {}) => tweenFromTo(chars, { yPercent: [115, 0], rotate: [10, 0], lag: 0.018, duration: 0.7, easing: 'out4', ...extra });
  if (!still) {
    revealed.then(() => tweenTo(U, { intro: 1, duration: 2.4, easing: 'out4' }));
    rise(heads.get($('.hero .split')).chars, { delay: 0.2 });
    $$('.sec:not(.hero) .split').forEach(h => { const c = heads.get(h).chars; set(c, { yPercent: 115 }); scrollZone({ el: h, from: { element: 'top', screen: 'bottom-=12%' }, once: true, on: { enter: () => rise(c) } }); });
  }
  const pct = $('#pct');
  tweenTo($('#prog'), { scaleX: 1, easing: 'linear', scroll: { el: $('main'), from: { element: 'top', screen: 'top' }, to: { element: 'bottom', screen: 'bottom' }, attached: true, on: { update: s => pct && (pct.textContent = Math.round(s.progress * 100) + '%') } } });
  const shape = (k, el) => tweenTo(U, { [k]: 1, easing: 'inOut2', scroll: { el, from: { element: 'top', screen: 'bottom' }, to: { element: 'top', screen: 'top+=20%' }, attached: true, friction: 0.3 } });
  return { $, $$, shape, heads };
};
const newU = () => ({ lit: 0, intro: still ? 1 : 0, fall: 0, core: 0, red: 0, s1: 0, s2: 0, s3: 0, s4: 0, burst: 0 });
const stageOf = U => () => U.s1 + U.s2 + U.s3 + U.s4;

// ================= features/drag =================
PAGES.drag = (root, { signal, revealed }) => {
  const V = mugitu.within(root), { tweenFromTo } = V, U = newU();
  const { $, $$, shape } = featureBase(root, V, U, revealed);
  shape('s1', $('#axis')); shape('s2', $('#fling')); shape('s3', $('#drop')); shape('s4', $('.end'));

  // portada: la bola se lanza y la tinta acusa el golpe
  sketchDrag($('#ball'), { within: $('#arena'), signal, on: { release: d => {
    const v = Math.hypot(d.vx, d.vy);
    if (v > 400 && !still) tweenFromTo(U, { burst: [Math.min(1, v / 3500), 0], duration: 1.2, easing: 'out3' });
  } } });

  // 01 · un eje y un carril: el valor mueve la tinta
  { const knob = $('#knob'), fill = $('#fill'), val = $('#val');
    const show = d => { const p = d.box ? (d.x - d.box.x[0]) / ((d.box.x[1] - d.box.x[0]) || 1) : 0, n = Math.round(p * 100);
      U.core = p; fill.style.transform = `scaleX(${p})`; val.textContent = n; knob.setAttribute('aria-valuenow', n); };
    const k = sketchDrag(knob, { axis: 'x', within: $('#track'), fling: false, signal, on: { drag: show } });
    knob.addEventListener('keydown', e => { const s = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!s) return; e.preventDefault(); k.to(k.x + s * $('#track').clientWidth / 20); }, { signal }); }

  // 02 · lanzar y caer en una tarjeta
  { const rail = $('#rail'), step = () => rail.children[1].offsetLeft - rail.children[0].offsetLeft;
    sketchDrag(rail, { axis: 'x', within: $('#win'), signal, snap: { x: v => Math.round(v / step()) * step() } }); }

  // 03 · pasarse del borde y volver con un muelle
  sketchDrag($('#blob'), { within: $('#frame'), stretch: 0.35, fling: false, release: spring({ stiffness: 260, damping: 12 }), signal });

  // 04 · soltar dentro de la zona
  { const zone = $('#zone'), inz = $('#inz'), placed = new Set();
    // ponytail: boceto de overlaps(a, b, '50%')
    const over = (a, b) => { const r = a.getBoundingClientRect(), z = b.getBoundingClientRect();
      return Math.max(0, Math.min(r.right, z.right) - Math.max(r.left, z.left)) * Math.max(0, Math.min(r.bottom, z.bottom) - Math.max(r.top, z.top)) >= r.width * r.height * 0.5; };
    $$('.chip').forEach(c => sketchDrag(c, { fling: false, release: 'out3', signal, on: {
      drag: d => d.dragging && zone.classList.toggle('hot', over(c, zone)),
      release: d => {
        zone.classList.remove('hot');
        const inside = over(c, zone); inside ? placed.add(c) : placed.delete(c); inz.textContent = placed.size;
        if (!inside) return [0, 0];
        const r = c.getBoundingClientRect(), z = zone.getBoundingClientRect(), i = [...placed].indexOf(c);
        return [d.x + z.left + z.width / 2 + (i - 1) * Math.min(124, z.width / 3.3) - (r.left + r.width / 2), d.y + z.top + z.height / 2 - (r.top + r.height / 2)];
      } } })); }

  return { U, stage: stageOf(U) };
};

// ================= features/gesture =================
PAGES.gesture = (root, { signal, revealed }) => {
  const V = mugitu.within(root), { tweenTo, tweenFromTo, set } = V, U = newU();
  const { $, $$, shape } = featureBase(root, V, U, revealed);
  shape('s1', $('#dirs')); shape('s2', $('#speed')); shape('s3', $('#slides')); shape('s4', $('.end'));

  // 01 · cuatro direcciones, venga de donde venga
  { const ar = $('#arrow'), log = $('#dlog'), n = { up: 0, down: 0, left: 0, right: 0 };
    const show = dir => (g, how) => { n[dir]++;
      tweenTo(ar, { rotate: { down: 0, up: 180, left: 90, right: -90 }[dir], duration: 0.45, easing: spring({ stiffness: 260, damping: 14 }) });
      tweenFromTo(ar, { scale: [1.35, 1], duration: 0.4 });
      log.innerHTML = `on.<b>${dir}</b> · ${how} &nbsp; ↑${n.up} ↓${n.down} ←${n.left} →${n.right}`; };
    sketchGesture($('#dpad'), { prevent: true, threshold: 40, signal, on: { up: show('up'), down: show('down'), left: show('left'), right: show('right') } }); }

  // 02 · la velocidad dibuja la flecha; en reposo vuelve con un muelle
  { const vec = $('#vec'), bx = $('#bx'), by = $('#by'), nx = $('#nx'), ny = $('#ny'), A = { vx: 0, vy: 0 }; let tw;
    const draw = () => { vec.style.width = Math.min(Math.hypot(A.vx, A.vy) / 10, 300) + 'px'; vec.style.transform = `rotate(${Math.atan2(A.vy, A.vx)}rad)`;
      bx.style.transform = `scaleX(${Math.min(1, Math.abs(A.vx) / 4000)})`; by.style.transform = `scaleX(${Math.min(1, Math.abs(A.vy) / 4000)})`;
      nx.textContent = Math.round(A.vx); ny.textContent = Math.round(A.vy); };
    sketchGesture($('#vpad'), { hover: true, restDelay: 0.12, signal, on: {
      move: g => { tw?.kill(); A.vx = g.vx; A.vy = g.vy; draw(); },
      rest: () => { tw = tweenTo(A, { vx: 0, vy: 0, easing: spring({ stiffness: 180, damping: 9 }), onUpdate: draw }); } } }); }

  // 03 · diapositivas sin barra de scroll
  { const deck = $('#deck'), sl = $$('#deck .sl'), pips = $$('#pips i'); let i = 0, busy = false;
    set(sl.slice(1), { yPercent: 100 });
    const go = s => { const j = i + s; if (busy || j < 0 || j >= sl.length) return; busy = true;
      const tw = s > 0 ? tweenFromTo(sl[j], { yPercent: [100, 0], duration: 0.8, easing: 'inOut3' }) : tweenTo(sl[i], { yPercent: 100, duration: 0.8, easing: 'inOut3' });
      i = j; pips.forEach((p, k) => p.classList.toggle('on', k === i)); tw.then(() => busy = false); };
    const edge = e => e.type === 'wheel' && ((i === 0 && e.deltaY < 0) || (i === sl.length - 1 && e.deltaY > 0));
    // la rueda baja = siguiente; el dedo hacia arriba = siguiente
    sketchGesture(deck, { prevent: true, threshold: 40, filter: e => !edge(e), signal, on: {
      down: (g, how) => go(how === 'wheel' ? 1 : -1), up: (g, how) => go(how === 'wheel' ? -1 : 1) } }); }

  // 04 · girar y asentarse
  { const nd = $('#needle'), deg = $('#deg'), A = { a: 0 }; let tw;
    const draw = () => { nd.style.transform = `rotate(${A.a}deg)`; deg.textContent = Math.round(((A.a % 360) + 360) % 360) + '°'; };
    sketchGesture($('#dial'), { prevent: true, threshold: 1e9, restDelay: 0.2, signal, on: {
      change: g => { tw?.kill(); A.a += (g.dx + g.dy) * 0.5; draw(); },
      rest: () => { tw = tweenTo(A, { a: utils.snap(45, A.a), easing: spring({ stiffness: 240, damping: 11 }), onUpdate: draw }); } } }); }

  return { U, stage: stageOf(U) };
};

// ---------- mugitu/physics (physics.js): un mundo por sección, que muere con la página ----------
const pageWorld = o => { const w = mugitu.physics(o); o.signal?.addEventListener('abort', () => w.kill()); return w; };

// ================= features/physics =================
PAGES.physics = (root, { signal, revealed }) => {
  const V = mugitu.within(root), { tweenTo, tweenFromTo, sequence, scrollZone } = V, U = newU();
  const { $, $$, shape, heads } = featureBase(root, V, U, revealed);
  shape('s1', $('#html')); shape('s2', $('#seq')); shape('s3', $('#canvas')); shape('s4', $('.end'));
  const hit = ({ speed: v }) => !still && v > 900 && tweenFromTo(U, { burst: [Math.min(0.6, v / 6000), 0], duration: 0.8, easing: 'out3' });
  $$('.dbg').forEach(b => b.addEventListener('click', () => { const on = root.classList.toggle('debug'); $$('.dbg').forEach(x => x.setAttribute('aria-pressed', on)); }, { signal }));

  // portada: las letras del titular caen al suelo de la sección
  { const hw = pageWorld({ stage: $('#hero'), signal, bounce: 0.35, on: { hit } });
    const chars = heads.get($('#hero .split')).chars;
    hw.statics('#hero .lead, #hero .tools button');  // el párrafo y los botones son repisas: las letras caen encima
    const drop = () => { $$('#hero .w').forEach(w => w.style.overflow = 'visible'); hw.drop(chars); chars.forEach(c => { const b = hw.bodies.find(q => q.el === c); b.vx = utils.random(-420, 420); b.vy = utils.random(-700, -100); }); };
    $('#drop').addEventListener('click', drop, { signal });
    $('#rebuild').addEventListener('click', () => hw.home(chars), { signal });
    revealed.then(() => setTimeout(() => signal.aborted || drop(), still ? 0 : 1900)); }

  // 01 · el HTML es la escena
  { const st = $('#play'), cupN = $('#cupN');
    let pw = null;
    const start = () => { pw?.kill(); pw = pageWorld({ stage: st, signal, on: { hit } });
      pw.statics('.shelf'); pw.sensor('#cup', { on: { change: n => { cupN.textContent = n; $('#cup').classList.toggle('on', n > 0); } } }); pw.add('.ball, .crate'); };
    scrollZone({ el: st, from: { element: 'top', screen: 'bottom-=20%' }, once: true, on: { enter: start } });
    $('#again').addEventListener('click', () => { st.querySelectorAll('.ball, .crate').forEach(e => e.style.transform = ''); start(); }, { signal });
    $('#shelves').addEventListener('click', () => { st.classList.toggle('alt'); pw?.refresh(); }, { signal }); }

  // 02 · launch: una fórmula, así que se ata al scroll y se rebobina
  { const ls = $$('#fly span'), G = 1400, T = 1.35;
    const L = ls.map(() => { const v = utils.random(900, 1300), a = utils.random(-120, -60) * Math.PI / 180; return { vx: v * Math.cos(a), vy: v * Math.sin(a), spin: utils.random(-540, 540) }; });
    const P = { t: 0 };
    tweenTo(P, { t: 1, easing: 'linear', scroll: { el: '#launch', from: { element: 'top', screen: 'bottom-=20%' }, to: { element: 'bottom', screen: 'top+=40%' }, attached: true },
      onUpdate: () => ls.forEach((s, i) => { const t = P.t * T, l = L[i]; s.style.transform = `translate(${l.vx * t}px,${l.vy * t + G * t * t / 2}px) rotate(${l.spin * P.t}deg)`; }) }); }

  // 03 · una timeline mete las cartas; en un punto pasan a la física; la gravedad es una propiedad más del timeline
  { const cards = $$('#cards .card'), pstate = $('#pstate'), gy = $('#gy');
    const sw = pageWorld({ stage: $('#seq'), signal, gravity: { x: 0, y: 2200 }, bounce: 0.3, on: { hit } });
    let dropped = false;
    sequence({ scroll: { el: '#seq', from: { element: 'top', screen: 'top' }, to: '+=2600', pin: true, attached: true,
        on: { update: s => { const past = s.progress > 0.42;
          if (past !== dropped) { dropped = past; if (past) { sw.drop(cards); cards.forEach(c => { const b = sw.bodies.find(q => q.el === c); b.vy = -400; b.vx = utils.random(-200, 200); }); } else sw.home(cards); pstate.textContent = past ? 'on' : 'off'; }
          gy.textContent = Math.round(sw.gravity.y); } } } })
      .tweenFromTo(cards, { y: [-700, 0], rotate: [-30, 0], lag: 0.08, duration: 0.5, easing: 'out3' })
      .tweenTo({}, { duration: 0.3 })
      .tweenFromTo(sw.gravity, { y: [2200, -2200], duration: 0.6, easing: 'inOut2' }, '+=0.4')
      .tweenTo({}, { duration: 0.4 }); }

  // 04 · una cadena de lámpara: tirar más allá de su largo y soltar cambia la luz (tema claro/oscuro) con un tween
  { const st = $('#hangs'), svg = $('#wires'), handle = $('.hang'), title = $('#lampT');
    const cw = pageWorld({ stage: st, signal, bounce: 0.2, air: 0.012 });
    const top = [st.getBoundingClientRect().width / 2, 0], N = 8, L = 26, slack = N * L + 50;
    const knots = Array.from({ length: N }, (_, i) => { const k = document.createElement('div'); k.className = 'knot'; k.style.left = (top[0] - 9) + 'px'; k.style.top = (L * (i + 1) - 9) + 'px'; st.append(k); return k; });
    handle.style.left = (top[0] - 70) + 'px'; handle.style.top = (slack - 50) + 'px';
    cw.add(knots, { group: 'chain' }); cw.add(handle, { group: 'chain', rotate: false });   // el tirador cuelga derecho
    const Ls = knots.map((k, i) => cw.link(i ? knots[i - 1] : top, k, { length: L, rigid: true }));
    Ls.push(cw.link(knots.at(-1), handle, { length: 50, stiffness: 140, damping: 6 }));
    let lit = false;
    const hb = cw.bodies.find(b => b.el === handle);
    handle.addEventListener('pointerup', () => {
      if (Math.hypot(hb.x - top[0], hb.y - top[1]) < slack + 60) return;
      lit = !lit; handle.textContent = lit ? 'lights on' : 'pull me'; title.textContent = lit ? 'Let there be light.' : 'Pull the chain.';
      tweenTo(root, { '--lit': +lit, duration: 0.9, easing: 'inOut2' });
      tweenTo(U, { lit: +lit, duration: 0.9, easing: 'inOut2' });
      if (!still) tweenFromTo(U, { burst: [0.5, 0], duration: 0.9, easing: 'out3' }); }, { signal });
    engine.add(() => { svg.innerHTML = Ls.map(l => `<line x1="${l.a.x}" y1="${l.a.y}" x2="${l.b.x}" y2="${l.b.y}" stroke="currentColor" stroke-opacity=".45" stroke-width="2"/>`).join(''); }, 'render'); }

  // 05 · canvas: los cuerpos son objetos y los dibuja la página
  { const cv = $('#cv'), ctx = cv.getContext('2d'), st = $('#cvs'), C = ['#fff447', '#e02bd1', '#f4f1e6'];
    let cw = null, balls = [];
    const fit = () => { const r = st.getBoundingClientRect(), d = Math.min(2, devicePixelRatio); cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); };
    fit(); addEventListener('resize', fit, { signal });
    scrollZone({ el: st, from: { element: 'top', screen: 'bottom-=15%' }, once: true, on: { enter: () => {
      const r = st.getBoundingClientRect();
      balls = Array.from({ length: 180 }, (_, i) => ({ x: utils.random(20, r.width - 20), y: utils.random(20, r.height * 0.6), radius: utils.random(6, 14), c: C[i % 3] }));
      cw = pageWorld({ stage: st, signal, bounce: 0.5, pointer: { push: 90 } }); cw.add(balls); } } });
    engine.add(() => { if (!balls.length) return; const r = st.getBoundingClientRect(); ctx.clearRect(0, 0, r.width, r.height); const dbg = root.classList.contains('debug');
      for (const b of balls) { ctx.beginPath(); ctx.arc(b.x, b.y, b.radius, 0, 7); ctx.fillStyle = b.c; ctx.fill(); if (dbg) { ctx.strokeStyle = '#7dff8a'; ctx.setLineDash([3, 3]); ctx.stroke(); } } }, 'render'); }

  return { U, stage: stageOf(U) };
};

// ---------- montar una página: su scope de mugitu, sus listeners y lo que le da a la tinta ----------
const mount = (root, revealed) => {
  const ac = new AbortController();
  let ink;
  const sc = scope(() => { ink = PAGES[root.dataset.page](root, { signal: ac.signal, revealed }); });
  ink = { cfg: {}, ...ink, word: root.dataset.word };
  // congelar, no revertir: la página vieja se queda quieta tal cual mientras la nueva la tapa
  // ponytail: responsive no tiene kill, así que se revierte (la marquesina vuelve a 0 si estaba a la vista)
  // y toda zona de scroll de la página (las de sequence({ scroll }) nacen fuera del scope y seguían moviendo el scroll)
  const freeze = () => { ac.abort(); sc.items.forEach(i => i.kill ? i.kill() : !i.chars && i.revert());
    mugitu.scrollZone.all().forEach(z => root.contains(z.el) && z.kill()); };
  return { root, ink, freeze };
};

// ---------- la tinta: un solo WebGL; lee los uniformes de la página activa a través de INK ----------
let page = mount(document.querySelector('#pagefold'), window.mugituRevealed || Promise.resolve()), INK = page.ink, draw = () => {};
const t0 = performance.now();
engine.add(() => draw(still ? 0 : (performance.now() - t0) / 1000), 'render');
(document.fonts ? document.fonts.ready : Promise.resolve()).then(() => {
  draw = startInk(document.querySelector('#gl'), new Proxy({}, { get: (_, k) => INK.U[k] ?? 0 }), M, () => INK.stage(),
    new Proxy({}, { get: (_, k) => k === 'word' ? INK.word : INK.cfg[k] }));
});

// ---------- Pagefold + Overlap: las dos páginas a la vez ----------
if (window.Pagefold && window.PagefoldOverlap && location.protocol !== 'file:') {
  const pf = new Pagefold({ containers: ['#pagefold'], animateHistoryBrowsing: true, plugins: [new PagefoldOverlap()] });
  let reveal = () => {};
  pf.hooks.replace('content:scroll', () => true);  // el scroll lo llevamos nosotros, al insertar
  // analítica: la primera página la cuenta gtag al cargar; cada cambio de página sin recarga manda su page_view
  let from = location.href;
  pf.hooks.on('page:view', (v, { url, title }) => {
    window.gtag?.('event', 'page_view', { page_title: title, page_location: location.href, page_referrer: from });
    from = location.href;
  });
  pf.hooks.on('content:insert', (v, { containers }) => {
  window.mugituMark?.run(900)  // el logo de la cabecera se mueve con la transición
    const { next, previous } = containers[0];
    // la vieja: quieta y fija donde estaba (sin transform, para que sus pins fixed no salten)
    page.freeze();
    Object.assign(previous.style, { position: 'fixed', top: -scrollY + 'px', left: 0, right: 0, pointerEvents: 'none' });
    scrollTo(0, 0);
    // la nueva: arranca ya, tapada por su fondo y fuera de la pantalla, abajo
    next.classList.add('pf-in');
    if (!still) next.style.transform = `translateY(${innerHeight}px)`;
    page = mount(next, new Promise(r => reveal = r));
    const t = v.to.hash && next.querySelector(v.to.hash);
    if (t) scrollTo(0, t.getBoundingClientRect().top + scrollY);
  });
  pf.hooks.replace('animation:in:await', async () => {
    const next = page.root, prev = document.querySelector('#pagefold.is-previous-container');
    const swap = () => { INK = page.ink; draw.setWord?.(INK.word); };
    const done = () => { next.classList.remove('pf-in'); next.style.removeProperty('--pfa'); reveal(); };
    if (still) { swap(); done(); return; }
    // pila: la vieja se encoge a una tarjeta del tamaño de la pantalla y la nueva sube por encima, a la vez
    const top = -parseFloat(prev?.style.top || 0), bot = (prev?.offsetHeight || 0) - top - innerHeight, o = { r: 0, b: 0 };
    const dim = Object.assign(document.createElement('div'), { className: 'pf-dim' });
    document.body.append(dim);
    const card = () => { if (prev) prev.style.clipPath = `inset(${top}px 0 ${bot}px 0 round ${o.r}px)`; };
    const lip = () => next.style.clipPath = `inset(0 round ${o.b}px ${o.b}px 0 0)`;
    if (prev) Object.assign(prev.style, { zIndex: 2, transformOrigin: `50% ${top + innerHeight / 2}px` });
    next.style.zIndex = 3; o.b = 18; lip();
    await Promise.all([
      prev && tweenFromTo(prev, { scale: [1, 0.9], opacity: [1, 0.45], backgroundColor: ['rgba(13,12,10,0)', 'rgba(13,12,10,1)'], duration: 0.8, easing: 'out3' }),
      tweenTo(o, { r: 18, duration: 0.8, easing: 'out3', onUpdate: card }),
      tweenFromTo(dim, { opacity: [0, 1], duration: 0.5, easing: 'out2' }),
      tweenFromTo(next, { y: [innerHeight, 0], duration: 0.9, delay: 0.15, easing: 'inOut4' }),
      tweenTo(o, { b: 0, duration: 0.4, delay: 0.65, easing: 'inOut2', onUpdate: lip }),
    ]);
    dim.remove();
    if (prev) prev.style.visibility = 'hidden';  // si no, asoma por debajo cuando el fondo de la nueva se va
    for (const k of ['transform', 'clipPath', 'zIndex']) next.style[k] = '';
    reveal();  // el hero arranca en cuanto la página ha llegado, no tapado por la transición
    // la página nueva tapa toda la pantalla: cambiar la tinta aquí no se ve; luego el fondo se va y aparece ya cambiada
    swap();
    tweenFromTo(INK.U, { burst: [0.8, 0], duration: 1.2, easing: 'out3' });
    await tweenFromTo(next, { '--pfa': [1, 0], duration: 0.8, easing: 'inOut2' });
    done();
  });
}
})();
