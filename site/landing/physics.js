// mugitu/physics, prototipo. Sigue el diseño (5.16): círculos y cajas orientadas que giran,
// choques por ejes separados (SAT) con hasta dos puntos de contacto, impulsos acumulados con warm starting,
// rejilla espacial, subpasos contra el efecto túnel, sueño, links, sensores, puntero.
// ponytail: prototipo para validar comportamiento, no el módulo final (sin caché de transform ni flush en lote).
(() => {
const { engine, spring } = mugitu;
const list = (t, root = document) => t == null ? [] : typeof t === 'string' ? [...root.querySelectorAll(t)]
  : Array.isArray(t) || t instanceof NodeList ? [...t] : [t];
const val = (v, i, n, t) => typeof v === 'function' ? v(i, t, n) : v;
const setPath = (o, p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((a, c) => a[c], o)[last] = v; };
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const DT = 1 / 120, CELL = 64, ITER = 8, BETA = 0.2, SLOP = 0.5, WORLDS = new WeakMap();
let uid = 0;

// ---- geometría de choque: devuelve { nx, ny, pts: [{ x, y, pen, id }] } con la normal de A a B ----
const circleBox = (C, X) => {   // normal de la caja hacia el círculo, punto en la superficie de la caja
  const c = Math.cos(X.angle), s = Math.sin(X.angle), dx = C.x - X.x, dy = C.y - X.y, hw = X.w / 2, hh = X.h / 2;
  const lx = dx * c + dy * s, ly = -dx * s + dy * c;
  let qx = clamp(lx, -hw, hw), qy = clamp(ly, -hh, hh), nlx, nly, pen;
  if (qx === lx && qy === ly) { const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly);   // centro dentro de la caja
    if (ox < oy) { nlx = Math.sign(lx) || 1; nly = 0; pen = ox + C.r; qx = nlx * hw; } else { nlx = 0; nly = Math.sign(ly) || 1; pen = oy + C.r; qy = nly * hh; } }
  else { const ex = lx - qx, ey = ly - qy, d = Math.hypot(ex, ey); pen = C.r - d; if (pen <= 0) return null; nlx = ex / d; nly = ey / d; }
  return { nx: nlx * c - nly * s, ny: nlx * s + nly * c, x: X.x + qx * c - qy * s, y: X.y + qx * s + qy * c, pen }; };
const clip = (pts, nx, ny, off) => {   // deja la parte del segmento con n·p <= off
  const [a, b] = pts, da = a.x * nx + a.y * ny - off, db = b.x * nx + b.y * ny - off, out = [];
  if (da <= 0) out.push(a); if (db <= 0) out.push(b);
  if (da * db < 0) { const t = da / (da - db); out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), id: da > 0 ? a.id : b.id }); }
  return out; };
const boxBox = (A, B) => {
  const ca = Math.cos(A.angle), sa = Math.sin(A.angle), cb = Math.cos(B.angle), sb = Math.sin(B.angle);
  const AX = [[ca, sa], [-sa, ca]], BX = [[cb, sb], [-sb, cb]], EA = [A.w / 2, A.h / 2], EB = [B.w / 2, B.h / 2], dx = B.x - A.x, dy = B.y - A.y;
  const rad = (ax, e, u) => e[0] * Math.abs(ax[0][0] * u[0] + ax[0][1] * u[1]) + e[1] * Math.abs(ax[1][0] * u[0] + ax[1][1] * u[1]);
  let best = null;
  for (let k = 0; k < 4; k++) { const u = k < 2 ? AX[k] : BX[k - 2], dist = dx * u[0] + dy * u[1], pen = rad(AX, EA, u) + rad(BX, EB, u) - Math.abs(dist);
    if (pen <= 0) return null;
    if (!best || (k < 2 ? pen < best.pen : pen < best.pen * 0.95 - 0.01)) best = { pen, k, s: Math.sign(dist) || 1, u }; }   // prefiere las caras de A: contactos estables
  const nx = best.u[0] * best.s, ny = best.u[1] * best.s, refA = best.k < 2;
  const ref = refA ? A : B, inc = refA ? B : A, RX = refA ? AX : BX, RE = refA ? EA : EB, IX = refA ? BX : AX, IE = refA ? EB : EA;
  const i = best.k % 2, rnx = refA ? nx : -nx, rny = refA ? ny : -ny;
  const rcx = ref.x + rnx * RE[i], rcy = ref.y + rny * RE[i], stx = RX[1 - i][0], sty = RX[1 - i][1], h = RE[1 - i];
  const d0 = IX[0][0] * rnx + IX[0][1] * rny, d1 = IX[1][0] * rnx + IX[1][1] * rny, j = Math.abs(d0) > Math.abs(d1) ? 0 : 1, sg = -Math.sign(j ? d1 : d0) || 1;
  const icx = inc.x + IX[j][0] * sg * IE[j], icy = inc.y + IX[j][1] * sg * IE[j], tx = IX[1 - j][0] * IE[1 - j], ty = IX[1 - j][1] * IE[1 - j];
  const base = ((best.k * 2 + (best.s > 0)) * 4 + j * 2 + (sg > 0)) * 2;
  let seg = [{ x: icx + tx, y: icy + ty, id: base }, { x: icx - tx, y: icy - ty, id: base + 1 }];
  seg = clip(seg, stx, sty, stx * rcx + sty * rcy + h); if (seg.length < 2) return null;
  seg = clip(seg, -stx, -sty, -(stx * rcx + sty * rcy) + h); if (seg.length < 2) return null;
  const pts = [];
  for (const p of seg) { const sep = (p.x - rcx) * rnx + (p.y - rcy) * rny; if (sep < 0) pts.push({ x: p.x, y: p.y, pen: -sep, id: p.id }); }
  return pts.length ? { nx, ny, pts } : null; };
const manifold = (A, B) => {
  if (A.r && B.r) { const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), pen = A.r + B.r - d; if (pen <= 0) return null;
    const nx = d ? dx / d : 0, ny = d ? dy / d : 1; return { nx, ny, pts: [{ x: A.x + nx * (A.r - pen / 2), y: A.y + ny * (A.r - pen / 2), pen, id: 0 }] }; }
  if (A.r || B.r) { const m = A.r ? circleBox(A, B) : circleBox(B, A); if (!m) return null; const f = A.r ? -1 : 1;
    return { nx: m.nx * f, ny: m.ny * f, pts: [{ x: m.x, y: m.y, pen: m.pen, id: 0 }] }; }
  return boxBox(A, B); };

function physics(o = {}) {
  const stage = list(o.stage)[0], on = o.on || {}, ac = new AbortController(), signal = ac.signal;
  const map = { x: 'x', y: 'y', rotate: 'rotation', ...o.map };
  const W = { gravity: { x: 0, y: 2200, ...o.gravity }, timeScale: 1, air: o.air ?? 0.004, bounce: o.bounce ?? 0.3,
    friction: o.friction ?? 0.4, substeps: o.substeps !== false, rotate: o.rotate !== false, bodies: [], debug: !!o.debug,
    stats: { sub: 1, pairs: 0, awake: 0, ms: 0 } };
  const bodies = W.bodies, links = [], sensors = [];
  const iter = o.iter ?? ITER, beta = o.beta ?? BETA, slop = o.slop ?? SLOP, warm = o.warm ?? 1;
  let walls = [], running = true, thin = 14, lastG = '', resting = false, cache = new Map();
  const sr = () => stage.getBoundingClientRect();
  const measure = el => { const r = el.getBoundingClientRect(), s = sr();
    return { x: r.left - s.left + r.width / 2, y: r.top - s.top + r.height / 2, w: r.width, h: r.height }; };
  const make = b => { b.id = ++uid; b.vx ||= 0; b.vy ||= 0; b.av ||= 0; b.angle ||= 0; b.e ??= W.bounce; b.f ??= W.friction; b.still = 0; b.sleep = false;
    if (b.r) b.w = b.h = b.r * 2;
    const fixed = b.static || b.sensor, m = Math.max(1, (b.r ? Math.PI * b.r * b.r : b.w * b.h) / 2000) * (b.density || 1);
    b.spin = !fixed && W.rotate && b.rotate !== false;   // gira de verdad; si no, el ángulo es solo visual
    b.im = fixed ? 0 : 1 / m; b.iI = b.spin ? 12 / (m * (b.r ? 6 * b.r * b.r : b.w * b.w + b.h * b.h)) : 0;
    bodies.push(b); return b; };
  const fixThin = () => { thin = 14; for (const b of bodies) if (!b.sensor && !walls.includes(b)) thin = Math.min(thin, b.w, b.h); };

  // ---- puntero: agarrar por el punto pulsado (un muelle hacia el puntero, así cuelga y gira) y empujar ----
  const hold = (b, px, py, id, el) => { W.wake(); const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = px - b.x, dy = py - b.y;
    b.held = { lx: b.spin ? dx * c + dy * s : dx, ly: b.spin ? -dx * s + dy * c : dy, tx: px, ty: py }; el?.setPointerCapture(id); };
  const move = (b, px, py) => { if (b.held) { b.held.tx = px; b.held.ty = py; } };
  const drop = b => { b.held = null; };
  const local = e => { const s = sr(); return [e.clientX - s.left, e.clientY - s.top]; };
  const grab = b => { const el = b.el; el.style.touchAction = 'none';
    el.addEventListener('pointerdown', e => { if (!bodies.includes(b)) return; e.preventDefault(); hold(b, ...local(e), e.pointerId, el); }, { signal });
    el.addEventListener('pointermove', e => move(b, ...local(e)), { signal });
    ['pointerup', 'pointercancel'].forEach(t => el.addEventListener(t, () => drop(b), { signal })); };
  const hit = (b, px, py) => { if (b.r) return Math.hypot(b.x - px, b.y - py) < b.r;
    const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = px - b.x, dy = py - b.y; return Math.abs(dx * c + dy * s) < b.w / 2 && Math.abs(-dx * s + dy * c) < b.h / 2; };
  if (o.pointer?.push || o.pointer?.grab) {
    let held = null;
    stage.addEventListener('pointerdown', e => { if (!o.pointer.grab) return; const [px, py] = local(e);
      held = bodies.find(b => b.obj && !b.static && !b.sensor && hit(b, px, py)); if (held) { e.preventDefault(); hold(held, px, py, e.pointerId, stage); } }, { signal });
    stage.addEventListener('pointermove', e => { const [px, py] = local(e); if (held) return move(held, px, py);
      const R = o.pointer.push; if (!R) return;
      for (const b of bodies) { if (b.static || b.sensor) continue; const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy);
        if (d < R && d > 0) { b.vx += dx / d * 260; b.vy += dy / d * 260; b.sleep = false; b.still = 0; } } }, { signal });
    ['pointerup', 'pointercancel'].forEach(t => stage.addEventListener(t, () => { if (held) drop(held); held = null; }, { signal }));
  }
  W.hold = (t, px, py) => find(t).forEach(b => hold(b, px, py)); W.move = (t, px, py) => find(t).forEach(b => move(b, px, py)); W.release = t => find(t).forEach(drop);

  // ---- de elemento u objeto a cuerpo ----
  const fromEl = (el, x = {}) => {
    const had = bodies.find(b => b.el === el); if (had) { had.sleep = false; return had; }
    if (el._home) { el._home.kill(); el._home = null; }
    if (!x.static && !x.sensor) { mugitu.kill(el); el.style.transform = ''; }
    const m = measure(el), shape = x.shape || el.dataset.shape || o.shape, inset = o.inset || 0, d = el.dataset;
    const round = shape ? shape === 'circle' : Math.abs(m.w - m.h) < 2 && parseFloat(getComputedStyle(el).borderTopLeftRadius) >= m.w / 2 - 1;   // una píldora choca como caja
    const b = make({ el, ...m, w: m.w - 2 * inset, h: m.h - 2 * inset, ox: m.x, oy: m.y, r: round ? m.w / 2 - inset : 0,
      e: d.bounce ? +d.bounce : undefined, f: d.friction ? +d.friction : undefined, rotate: d.rotate === 'false' ? false : undefined, ...x });
    el.classList.add(b.static ? 'is-static' : b.sensor ? 'is-sensor' : 'is-body');
    if (!b.static && !b.sensor && o.pointer?.grab !== false) grab(b);
    return b; };
  const fromObj = (obj, x = {}) => { const r = typeof obj.radius === 'number' ? obj.radius : 0;
    return make({ obj, x: obj.x, y: obj.y, angle: obj.angle || 0, r, w: obj.width ?? r * 2, h: obj.height ?? r * 2, density: obj.density, ...x }); };
  const find = t => list(t, stage).flatMap(e => bodies.filter(b => b.el === e || b.obj === e || (e instanceof Element && b.el && e !== b.el && e.contains(b.el))));
  const buildWalls = () => { walls.forEach(b => bodies.splice(bodies.indexOf(b), 1)); const s = sr(), T = 600, w = s.width, h = s.height;
    walls = [[w / 2, h + T / 2, w + 2 * T, T], [w / 2, -T / 2, w + 2 * T, T], [-T / 2, h / 2, T, h + 2 * T], [w + T / 2, h / 2, T, h + 2 * T]]
      .map(([x, y, ww, hh]) => make({ x, y, w: ww, h: hh, r: 0, static: true })); };

  W.add = (t, x) => { const r = list(t, stage).map(e => e instanceof Element ? fromEl(e, x) : fromObj(e, x)); fixThin(); return r; };
  W.drop = W.add;
  W.statics = t => W.add(t, { static: true });
  W.sensor = (t, x = {}) => list(t, stage).forEach(el => sensors.push({ b: fromEl(el, { sensor: true }), n: 0, change: x.on?.change }));
  W.remove = t => { find(t).forEach(b => bodies.splice(bodies.indexOf(b), 1)); W.wake(); };
  W.push = (t, v = {}) => find(t).forEach((b, i, a) => { b.vx += val(v.x || 0, i, a.length, b.el || b.obj); b.vy += val(v.y || 0, i, a.length, b.el || b.obj);
    if (v.spin) b.av += val(v.spin, i, a.length, b.el || b.obj); b.sleep = false; b.still = 0; });
  W.wake = () => { for (const b of bodies) { b.sleep = false; b.still = 0; } };
  // home: la física suelta el cuerpo y un tween con spring lo devuelve a su sitio del layout
  W.home = (t, x = {}) => { const ease = x.easing || spring({ stiffness: 170, damping: 15 });
    find(t).forEach((b, i) => { bodies.splice(bodies.indexOf(b), 1); const el = b.el; if (!el) return; el.classList.remove('is-body', 'zz');
      const a = Math.atan2(Math.sin(b.angle), Math.cos(b.angle)), p = { x: b.x - b.ox, y: b.y - b.oy, a };
      el._home = mugitu.tweenTo(p, { x: 0, y: 0, a: 0, easing: ease, delay: i * (x.lag ?? 0.015), onUpdate: () => el.style.transform = `translate(${p.x}px,${p.y}px) rotate(${p.a}rad)` });
      el._home.then(() => { el.style.transform = ''; el._home = null; }); });
    W.wake(); };
  W.link = (a, b, x = {}) => { const g = v => Array.isArray(v) ? { x: v[0], y: v[1], vx: 0, vy: 0, im: 0 } : bodies.find(q => q.el === v || q.obj === v) || v;
    const L = { a: g(a), b: g(b), length: 100, stiffness: 60, damping: 4, ...x }; L.a.awake = L.b.awake = true; links.push(L); return L; };
  W.unlink = L => { const i = links.indexOf(L); if (i >= 0) links.splice(i, 1); L.a.awake = L.b.awake = false; };
  W.refresh = () => { for (const b of bodies) if ((b.static || b.sensor) && b.el) Object.assign(b, measure(b.el)); buildWalls(); fixThin(); W.wake(); };
  W.play = () => running = true; W.pause = () => running = false;
  W.kill = () => { off(); ac.abort(); if (stage) WORLDS.delete(stage); };

  // ---- pares candidatos: rejilla para móviles contra móviles, lista corta para los fijos ----
  const ext = b => { if (b.r || !b.angle) { b.ex = b.w / 2; b.ey = b.h / 2; return; }
    const c = Math.abs(Math.cos(b.angle)), s = Math.abs(Math.sin(b.angle)); b.ex = b.w / 2 * c + b.h / 2 * s; b.ey = b.w / 2 * s + b.h / 2 * c; };
  const near = (A, B) => Math.abs(A.x - B.x) < A.ex + B.ex + 2 && Math.abs(A.y - B.y) < A.ey + B.ey + 2;
  const pairsOf = (dyn, fixed) => {
    const grid = new Map(), seen = new Set(), out = [];
    for (const b of dyn) {
      const x0 = Math.floor((b.x - b.ex) / CELL), x1 = Math.floor((b.x + b.ex) / CELL), y0 = Math.floor((b.y - b.ey) / CELL), y1 = Math.floor((b.y + b.ey) / CELL);
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const k = cx * 100003 + cy; let cell = grid.get(k); if (!cell) grid.set(k, cell = []);
        for (const a of cell) { if (a.sleep && b.sleep) continue; if (a.group && a.group === b.group) continue;
          const id = a.id * 1e6 + b.id; if (seen.has(id) || !near(a, b)) continue; seen.add(id); out.push([a, b]); }
        cell.push(b); } }
    for (const b of dyn) for (const s of fixed) if ((!b.sleep || s.sensor) && near(b, s)) out.push([s, b]);
    return out; };

  // impulso P en el punto (rx, ry) relativo a cada centro: A lo recibe con signo menos
  const apply = (A, B, ia, ja, ib, jb, rax, ray, rbx, rby, px, py) => {
    A.vx -= px * ia; A.vy -= py * ia; A.av -= ja * (rax * py - ray * px);
    B.vx += px * ib; B.vy += py * ib; B.av += jb * (rbx * py - rby * px); };

  const step = (dt, dyn, fixed) => {
    for (const b of bodies) ext(b);
    // 1. contactos con las posiciones de inicio del paso
    for (const s of sensors) s.now = 0;
    const pairs = pairsOf(dyn, fixed), M = [], next = new Map(); W.stats.pairs = pairs.length;
    for (const [A, B] of pairs) {
      const m = manifold(A, B); if (!m) continue;
      if (A.sensor || B.sensor) { const s = sensors.find(q => q.b === (A.sensor ? A : B)); if (s) s.now++; continue; }
      const { nx, ny } = m, tx = -ny, ty = nx, pk = A.id + ':' + B.id, touching = cache.has(pk);
      const rel = p => { const rax = p.x - A.x, ray = p.y - A.y, rbx = p.x - B.x, rby = p.y - B.y;
        return [rax, ray, rbx, rby, (B.vx - B.av * rby - A.vx + A.av * ray) * nx + (B.vy + B.av * rbx - A.vy - A.av * rax) * ny]; };
      const vn0 = rel(m.pts[0])[4];
      if (vn0 < -40) { if (A.sleep) A.sleep = false, A.still = 0; if (B.sleep) B.sleep = false, B.still = 0; }   // un golpe despierta al que dormía
      const ia = A.sleep ? 0 : A.im, ja = A.sleep ? 0 : A.iI, ib = B.sleep ? 0 : B.im, jb = B.sleep ? 0 : B.iI;
      if (!ia && !ib) continue;
      next.set(pk, 0);
      if (!touching && -vn0 > 500) on.hit?.({ speed: -vn0, a: A.el || A.obj, b: B.el || B.obj });
      const e = Math.max(A.e, B.e), mf = { A, B, ia, ja, ib, jb, nx, ny, tx, ty, mu: Math.sqrt(A.f * B.f), pts: [] };
      for (const p of m.pts) {
        const [rax, ray, rbx, rby, vn] = rel(p), rna = rax * ny - ray * nx, rnb = rbx * ny - rby * nx, rta = rax * ty - ray * tx, rtb = rbx * ty - rby * tx;
        const key = pk + ':' + p.id, old = cache.get(key);
        mf.pts.push({ rax, ray, rbx, rby, rna, rnb, key, kn: ia + ib + ja * rna * rna + jb * rnb * rnb, mt: 1 / (ia + ib + ja * rta * rta + jb * rtb * rtb),
          bias: Math.max(beta / dt * Math.max(0, p.pen - slop), !touching && vn < -90 ? -e * vn : 0),   // rebota solo al empezar a tocarse
          Pn: old ? old.Pn * warm : 0, Pt: old ? old.Pt * warm : 0 }); }
      if (mf.pts.length === 2) { const [c1, c2] = mf.pts, k12 = ia + ib + ja * c1.rna * c2.rna + jb * c1.rnb * c2.rnb, det = c1.kn * c2.kn - k12 * k12;
        if (c1.kn * c1.kn < 1000 * det) mf.block = { k12, det }; }   // dos apoyos a la vez: la caja no se mece
      M.push(mf); }
    const imp = (f, c, px, py) => apply(f.A, f.B, f.ia, f.ja, f.ib, f.jb, c.rax, c.ray, c.rbx, c.rby, px, py);
    const vnAt = (f, c) => (f.B.vx - f.B.av * c.rby - f.A.vx + f.A.av * c.ray) * f.nx + (f.B.vy + f.B.av * c.rbx - f.A.vy - f.A.av * c.rax) * f.ny;
    const vtAt = (f, c) => (f.B.vx - f.B.av * c.rby - f.A.vx + f.A.av * c.ray) * f.tx + (f.B.vy + f.B.av * c.rbx - f.A.vy - f.A.av * c.rax) * f.ty;
    for (const f of M) for (const c of f.pts) if (c.Pn || c.Pt) imp(f, c, f.nx * c.Pn + f.tx * c.Pt, f.ny * c.Pn + f.ty * c.Pt);   // warm starting
    // 2. fuerzas: gravedad, aire, muelles, el puntero
    const k = Math.pow(1 - W.air, dt * 60), g = W.gravity;
    for (const b of dyn) { if (b.sleep) continue; b.vx = (b.vx + g.x * dt) * k; b.vy = (b.vy + g.y * dt) * k; b.av *= k;
      if (b.held) { const c = Math.cos(b.angle), s = Math.sin(b.angle), rx = b.held.lx * c - b.held.ly * s, ry = b.held.lx * s + b.held.ly * c;
        const ex = b.held.tx - b.x - rx, ey = b.held.ty - b.y - ry, vx = b.vx - b.av * ry, vy = b.vy + b.av * rx;
        const dvx = ex / dt * 0.25 - vx, dvy = ey / dt * 0.25 - vy;   // muelle crítico hacia el puntero, en el punto agarrado
        const K11 = b.im + b.iI * ry * ry, K12 = -b.iI * rx * ry, K22 = b.im + b.iI * rx * rx, det = K11 * K22 - K12 * K12 || 1;
        const px = (K22 * dvx - K12 * dvy) / det, py = (K11 * dvy - K12 * dvx) / det;
        b.vx += px * b.im; b.vy += py * b.im; b.av += b.iI * (rx * py - ry * px); b.av *= 0.92; } }
    for (const L of links) { if (L.rigid) continue; const { a, b } = L, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      const f = (L.stiffness * (d - L.length) + L.damping * ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny)) * dt;
      const wa = a.im ? 1 : 0, wb = b.im ? 1 : 0, sh = (wa + wb) || 1;
      a.vx += nx * f * wa / sh * 2; a.vy += ny * f * wa / sh * 2; b.vx -= nx * f * wb / sh * 2; b.vy -= ny * f * wb / sh * 2; }
    // 3. impulsos secuenciales acumulados: fricción y luego normal (los dos apoyos de una caja a la vez)
    for (let it = 0; it < iter; it++) {
      for (const Lk of links) { if (!Lk.rigid) continue; const { a, b } = Lk, wa = a.im ? 1 : 0, wb = b.im ? 1 : 0, sh = wa + wb; if (!sh) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, cc = (d - Lk.length) / sh;
        a.x += nx * cc * wa; a.y += ny * cc * wa; b.x -= nx * cc * wb; b.y -= ny * cc * wb;
        const rv = ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny) / sh;
        a.vx += nx * rv * wa; a.vy += ny * rv * wa; b.vx -= nx * rv * wb; b.vy -= ny * rv * wb; }
      for (const f of M) {
        for (const c of f.pts) { const lim = f.mu * c.Pn, P0 = c.Pt; c.Pt = clamp(P0 - c.mt * vtAt(f, c), -lim, lim); const d = c.Pt - P0; imp(f, c, f.tx * d, f.ty * d); }
        if (f.block) {   // solver de bloque 2×2 (como Box2D): prueba los cuatro casos de complementariedad
          const [c1, c2] = f.pts, { k12, det } = f.block, a1 = c1.Pn, a2 = c2.Pn;
          const b1 = vnAt(f, c1) - c1.bias - (c1.kn * a1 + k12 * a2), b2 = vnAt(f, c2) - c2.bias - (k12 * a1 + c2.kn * a2);
          let x1 = -(c2.kn * b1 - k12 * b2) / det, x2 = -(c1.kn * b2 - k12 * b1) / det;
          if (!(x1 >= 0 && x2 >= 0)) { x1 = -b1 / c1.kn; x2 = 0;
            if (!(x1 >= 0 && k12 * x1 + b2 >= 0)) { x1 = 0; x2 = -b2 / c2.kn;
              if (!(x2 >= 0 && k12 * x2 + b1 >= 0)) { x1 = 0; x2 = 0; if (!(b1 >= 0 && b2 >= 0)) continue; } } }
          const d1 = x1 - a1, d2 = x2 - a2; c1.Pn = x1; c2.Pn = x2;
          imp(f, c1, f.nx * d1, f.ny * d1); imp(f, c2, f.nx * d2, f.ny * d2);
        } else for (const c of f.pts) { const P0 = c.Pn; c.Pn = Math.max(0, P0 + (-vnAt(f, c) + c.bias) / c.kn); const d = c.Pn - P0; imp(f, c, f.nx * d, f.ny * d); } } }
    for (const f of M) for (const c of f.pts) next.set(c.key, { Pn: c.Pn, Pt: c.Pt });
    cache = next;
    // 4. posiciones
    for (const b of dyn) if (!b.sleep) { b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.spin) b.angle += b.av * dt;
      else if (b.r) b.angle += b.vx * dt / b.r;                                                  // ruedan a la vista
      else b.tilt = (b.tilt || 0) + (clamp(b.vx / 1800, -0.35, 0.35) - (b.tilt || 0)) * 0.08; }   // ponytail: sin giro, las cajas solo se inclinan a la vista
    for (const s of sensors) if (s.now !== s.n) { s.n = s.now; s.change?.(s.n); }
    // dormir: quieto 0,4 s y sin nadie que lo sujete
    for (const b of dyn) { if (b.sleep || b.held || b.awake) continue;
      if (Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.av) * Math.max(b.w, b.h) / 2 < 18) { if ((b.still += dt) > 0.4) { b.sleep = true; b.vx = b.vy = b.av = 0; } } else b.still = 0; } };

  const render = dyn => { for (const b of dyn) { const a = b.angle + (b.tilt || 0);
    if (b.el) { b.el.style.transform = `translate(${b.x - b.ox}px,${b.y - b.oy}px) rotate(${a}rad)`; if (b._z !== b.sleep) b.el.classList.toggle('zz', b._z = b.sleep); }
    else { setPath(b.obj, map.x, b.x); setPath(b.obj, map.y, b.y); if (map.rotate) setPath(b.obj, map.rotate, a); b.obj.sleeping = b.sleep; } } };

  let acc = 0;
  const off = engine.add(dt => { if (!running) return; const t0 = performance.now();
    const gk = W.gravity.x + ',' + W.gravity.y; if (gk !== lastG) { lastG = gk; W.wake(); }   // gravedad animada: despierta a todos
    const dyn = [], fixed = []; for (const b of bodies) (b.static || b.sensor ? fixed : dyn).push(b);
    acc = Math.min(acc + dt * W.timeScale, 1 / 20);
    while (acc >= DT) {
      let v = 0; for (const b of dyn) if (!b.sleep) v = Math.max(v, Math.abs(b.vx), Math.abs(b.vy));
      const sub = W.substeps ? Math.min(8, Math.max(1, Math.ceil(v * DT / (thin * 0.5)))) : 1;   // subpasos: nunca avanza más de media pared por paso
      for (let i = 0; i < sub; i++) step(DT / sub, dyn, fixed);
      W.stats.sub = sub; acc -= DT; }
    render(dyn);
    const awake = dyn.filter(b => !b.sleep).length; W.stats.awake = awake; W.stats.ms = performance.now() - t0;
    if (!awake && dyn.length && !resting) { resting = true; on.rest?.(); } else if (awake) resting = false; }, 'update');

  buildWalls();
  if (o.statics) W.statics(o.statics);
  if (o.bodies && !o.wait) W.add(o.bodies);
  addEventListener('resize', () => W.refresh(), { signal });
  if (stage) WORLDS.set(stage, W);
  return W;
}
physics.get = el => WORLDS.get(el);

// ---- launch: física hecha fórmula, como opción de tween. Se puede rebobinar porque la posición sale del tiempo ----
const fly = (v0, a, k, t) => k ? (v0 + a / k) / k * (1 - Math.exp(-k * t)) - a * t / k : v0 * t + a * t * t / 2;
const tweenTo0 = mugitu.tweenTo;
mugitu.tweenTo = (targets, o = {}) => {
  if (!o.launch) return tweenTo0(targets, o);
  const { launch: L, easing, onUpdate, ...rest } = o, els = list(targets), n = els.length, P = { t: 0 };
  const spec = els.map((el, i) => { const v = (x, d = 0) => val(x ?? d, i, n, el);
    const sp = v(L.speed), a = v(L.angle, -90) * Math.PI / 180, k = v(L.air);
    const per = p => L[p] && { v: v(L[p].speed), a: v(L[p].accel), k: v(L[p].air) };
    return { x: per('x') || { v: sp * Math.cos(a), a: 0, k }, y: per('y') || { v: sp * Math.sin(a), a: v(L.gravity), k }, r: per('rotate') || { v: 0, a: 0, k: 0 } }; });
  const T = rest.duration ?? 1;
  return tweenTo0(P, { ...rest, t: T, duration: T, easing: 'linear', onUpdate: tw => { const t = P.t;
    els.forEach((el, i) => { const s = spec[i]; el.style.transform = `translate(${fly(s.x.v, s.x.a, s.x.k, t)}px,${fly(s.y.v, s.y.a, s.y.k, t)}px) rotate(${fly(s.r.v, s.r.a, s.r.k, t)}deg)`; });
    onUpdate?.(tw); } });
};

// ---- auto: lee atributos data- y llama a la misma API ----
const parse = s => { const o = {}; (s || '').split(';').forEach(p => { const i = p.indexOf(':'); if (i < 0) return;
  const keys = p.slice(0, i).trim().split('.'), v = p.slice(i + 1).trim(); let t = o; keys.slice(0, -1).forEach(q => t = t[q] ||= {}); t[keys.at(-1)] = v === '' || isNaN(v) ? v : +v; }); return o; };
const auto = {
  scan(root = document) {
    return list('[data-world]', root).map(st => {
      if (WORLDS.has(st)) return WORLDS.get(st);
      const w = physics({ stage: st, ...parse(st.dataset.world) });
      w.statics(list('[data-static]', st));
      list('[data-sensor]', st).forEach(el => w.sensor(el, { on: { change: n => { el.dataset.count = n; el.classList.toggle('on', n > 0); } } }));
      const groups = [...list('[data-body]', st).map(el => [el, [el]]), ...list('[data-bodies]', st).map(h => [h, mugitu.split(h, h.dataset.bodies)[h.dataset.bodies]])];
      groups.forEach(([src, els]) => {
        const when = src.dataset.drop || 'load', go = () => w.drop(els);
        if (when === 'click') src.addEventListener('click', go, { once: true });
        else if (when === 'enter') { const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); go(); } }); io.observe(st); }
        else go(); });
      list('[data-link]', st).forEach(el => { const L = parse(el.dataset.link), [ax, ay] = String(L.anchor || '50% 0').split(' ').map(parseFloat), r = st.getBoundingClientRect();
        w.drop(el); w.link([ax / 100 * r.width, ay / 100 * r.height], el, L); });
      list('[data-home]', st).forEach(b => b.addEventListener('click', () => w.home(b.dataset.home)));
      list('[data-push]', st).forEach(b => b.addEventListener('click', () => { const P = parse(b.dataset.push); w.push(P.target, { x: () => (Math.random() - 0.5) * (P.x || 0) * 2, y: P.y || -1200 }); }));
      return w; });
  },
  revert(root = document) { list('[data-world]', root).forEach(st => WORLDS.get(st)?.kill()); }
};
Object.assign(mugitu, { physics, auto });
})();
