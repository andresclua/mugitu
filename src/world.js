// mugitu/physics: the world. The layout is the world: an element is its body, its collision shape comes from its size and
// CSS, it starts where the layout puts it, and the world writes its x, y and rotate through the same transform cache as
// the tweens. Circles and oriented boxes that turn; contacts by separating axes with up to two points, accumulated
// impulses with warm starting, a spatial grid, substeps against tunnelling, sleep. Fixed step of 1/120 s in the engine's
// update phase; the writes go out in its flush
import { engine, track } from './engine.js'
import { setter, read, killers } from './control.js'
import { toArray } from './targets.js'
import { REG, tweenTo } from './tween.js'
import { spring } from './easing.js'

const DT = 1 / 120, CELL = 64, ITER = 6, BETA = 0.2, SLOP = 0.5, DEG = 180 / Math.PI
const worlds = new Set(), byStage = new WeakMap()
const clamp = (v, a, b) => v < a ? a : v > b ? b : v
const val = (v, i, n, t) => typeof v === 'function' ? v(i, t, n) : v
const setPath = (o, p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((a, c) => a[c], o)[last] = v }
const getPath = (o, p) => p.split('.').reduce((a, c) => a && a[c], o)

// ---- collision geometry, with no garbage: manifold(A, B) fills MF (the normal from A to B, up to two points) and says
// whether they touch ----
const MF = { nx: 0, ny: 0, n: 0, p: [{ x: 0, y: 0, pen: 0, id: 0 }, { x: 0, y: 0, pen: 0, id: 0 }] }
const one = (nx, ny, x, y, pen) => { const q = MF.p[0]; MF.nx = nx; MF.ny = ny; MF.n = 1; q.x = x; q.y = y; q.pen = pen; q.id = 0; return true }
const circleBox = (C, X, f) => { // the normal from the box to the circle (times f), the point on the box's surface
  const c = Math.cos(X.angle), s = Math.sin(X.angle), dx = C.x - X.x, dy = C.y - X.y, hw = X.w / 2, hh = X.h / 2
  const lx = dx * c + dy * s, ly = -dx * s + dy * c
  let qx = clamp(lx, -hw, hw), qy = clamp(ly, -hh, hh), nlx, nly, pen
  if (qx === lx && qy === ly) { // the center inside the box
    const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly)
    if (ox < oy) { nlx = Math.sign(lx) || 1; nly = 0; pen = ox + C.r; qx = nlx * hw } else { nlx = 0; nly = Math.sign(ly) || 1; pen = oy + C.r; qy = nly * hh }
  } else { const ex = lx - qx, ey = ly - qy, d = Math.hypot(ex, ey); pen = C.r - d; if (pen <= 0) return false; nlx = ex / d; nly = ey / d }
  return one((nlx * c - nly * s) * f, (nlx * s + nly * c) * f, X.x + qx * c - qy * s, X.y + qx * s + qy * c, pen)
}
// the incident segment [ax, ay, aid, bx, by, bid], clipped to n·p <= off in place; false when under two points stay
const S = [0, 0, 0, 0, 0, 0]
const clipS = (nx, ny, off) => {
  const da = S[0] * nx + S[1] * ny - off, db = S[3] * nx + S[4] * ny - off
  if (da * db < 0) {
    const t = da / (da - db), x = S[0] + t * (S[3] - S[0]), y = S[1] + t * (S[4] - S[1]), j = da > 0 ? 0 : 3 // the outside end moves in
    S[j] = x; S[j + 1] = y
  } else if (da > 0 || db > 0) return false
  return true
}
const boxBox = (A, B) => {
  const ca = Math.cos(A.angle), sa = Math.sin(A.angle), cb = Math.cos(B.angle), sb = Math.sin(B.angle)
  const ea0 = A.w / 2, ea1 = A.h / 2, eb0 = B.w / 2, eb1 = B.h / 2, dx = B.x - A.x, dy = B.y - A.y
  let bp = 0, bk = -1, bs = 1, ux = 0, uy = 0
  for (let k = 0; k < 4; k++) { // the axes: A's x, A's y, B's x, B's y
    const vx = k === 0 ? ca : k === 1 ? -sa : k === 2 ? cb : -sb, vy = k === 0 ? sa : k === 1 ? ca : k === 2 ? sb : cb
    const dist = dx * vx + dy * vy
    const pen = ea0 * Math.abs(ca * vx + sa * vy) + ea1 * Math.abs(-sa * vx + ca * vy) + eb0 * Math.abs(cb * vx + sb * vy) + eb1 * Math.abs(-sb * vx + cb * vy) - Math.abs(dist)
    if (pen <= 0) return false
    if (bk < 0 || (k < 2 ? pen < bp : pen < bp * 0.95 - 0.01)) { bp = pen; bk = k; bs = Math.sign(dist) || 1; ux = vx; uy = vy } // A's faces first: steady contacts
  }
  // the reference face (the one with the normal) and the incident face of the other box
  const nx = ux * bs, ny = uy * bs, refA = bk < 2, R = refA ? A : B, I = refA ? B : A, i = bk % 2, rnx = refA ? nx : -nx, rny = refA ? ny : -ny
  const rc = refA ? ca : cb, rs = refA ? sa : sb, ic = refA ? cb : ca, is = refA ? sb : sa
  const re = i ? (refA ? ea1 : eb1) : (refA ? ea0 : eb0), h = i ? (refA ? ea0 : eb0) : (refA ? ea1 : eb1)
  const ie0 = refA ? eb0 : ea0, ie1 = refA ? eb1 : ea1
  const rcx = R.x + rnx * re, rcy = R.y + rny * re, stx = i ? rc : -rs, sty = i ? rs : rc // the side axis of the reference face
  const d0 = ic * rnx + is * rny, d1 = -is * rnx + ic * rny, j = Math.abs(d0) > Math.abs(d1) ? 0 : 1, sg = -Math.sign(j ? d1 : d0) || 1
  const jx = j ? -is : ic, jy = j ? ic : is, ie = j ? ie1 : ie0, te = j ? ie0 : ie1, tx = (j ? ic : -is) * te, ty = (j ? is : ic) * te
  const icx = I.x + jx * sg * ie, icy = I.y + jy * sg * ie, base = ((bk * 2 + (bs > 0)) * 4 + j * 2 + (sg > 0)) * 2
  S[0] = icx + tx; S[1] = icy + ty; S[2] = base; S[3] = icx - tx; S[4] = icy - ty; S[5] = base + 1
  const so = stx * rcx + sty * rcy
  if (!clipS(stx, sty, so + h) || !clipS(-stx, -sty, -so + h)) return false
  MF.nx = nx; MF.ny = ny; MF.n = 0
  for (let q = 0; q < 6; q += 3) {
    const sep = (S[q] - rcx) * rnx + (S[q + 1] - rcy) * rny
    if (sep < 0) { const o = MF.p[MF.n++]; o.x = S[q]; o.y = S[q + 1]; o.pen = -sep; o.id = S[q + 2] }
  }
  return MF.n > 0
}
const manifold = (A, B) => {
  if (A.r && B.r) {
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), pen = A.r + B.r - d
    if (pen <= 0) return false
    const nx = d ? dx / d : 0, ny = d ? dy / d : 1
    return one(nx, ny, A.x + nx * (A.r - pen / 2), A.y + ny * (A.r - pen / 2), pen)
  }
  if (A.r || B.r) return A.r ? circleBox(A, B, -1) : circleBox(B, A, 1)
  return boxBox(A, B)
}

// a contact's relative velocity along (ux, uy), and an impulse P at it (A takes it with a minus sign)
const relV = (f, c, ux, uy) => (f.B.vx - f.B.av * c.rby - f.A.vx + f.A.av * c.ray) * ux + (f.B.vy + f.B.av * c.rbx - f.A.vy - f.A.av * c.rax) * uy
const imp = (f, c, px, py) => {
  const A = f.A, B = f.B
  A.vx -= px * f.ia; A.vy -= py * f.ia; A.av -= f.ja * (c.rax * py - c.ray * px)
  B.vx += px * f.ib; B.vy += py * f.ib; B.av += f.jb * (c.rbx * py - c.rby * px)
}

export function physics(o = {}) {
  const stage = typeof o.stage === 'object' && !o.stage.nodeType ? null : toArray(o.stage)[0], size = stage ? null : o.stage || { width: innerWidth, height: innerHeight }
  const on = o.on || {}, ac = new AbortController(), signal = ac.signal, map = { x: 'x', y: 'y', rotate: 'rotation', ...o.map }, scale = o.scale || 1
  const W = {
    gravity: { x: 0, y: 2200, ...o.gravity }, timeScale: 1, air: o.air ?? 0.004, bounce: o.bounce ?? 0.3, friction: o.friction ?? 0.4,
    substeps: o.substeps !== false, rotate: o.rotate !== false, bodies: [], stats: { sub: 1, pairs: 0, awake: 0 }, on, stage
  }
  const bodies = W.bodies, links = [], sensors = []
  let uid = 0 // ponytail: ids per world, numeric contact keys hold while a world makes < 100 000 bodies
  let walls = [], running = true, thin = 14, gx = NaN, gy = NaN, resting = false, acc = 0, tick = 0
  const arb = new Map(), M = [], dyn = [], fixed = []
  const sr = () => stage ? stage.getBoundingClientRect() : o.stage ? { left: 0, top: 0, width: size.width, height: size.height } : { left: -scrollX, top: -scrollY, width: innerWidth, height: innerHeight } // the window: page coordinates
  const root = stage || document
  // an element's center in stage coordinates, and its layout origin (the center without its current translation)
  const measure = el => {
    const r = el.getBoundingClientRect(), s = sr(), x = r.left - s.left + r.width / 2, y = r.top - s.top + r.height / 2
    const turned = +read(el, 'rotate') && el.offsetWidth != null // its own box, not the box around it turned (ponytail: scale not counted)
    return { x, y, w: turned ? el.offsetWidth : r.width, h: turned ? el.offsetHeight : r.height, ox: x - (+read(el, 'x') || 0), oy: y - (+read(el, 'y') || 0) }
  }
  // every body has every field, in one order: one hidden class, so the solver's reads stay fast
  const make = x => {
    const b = { id: ++uid, x: x.x, y: x.y, w: x.w, h: x.h, r: x.r || 0, angle: x.angle || 0, vx: x.vx || 0, vy: x.vy || 0, av: x.av || 0,
      im: 0, iI: 0, e: x.e ?? W.bounce, f: x.f ?? W.friction, ex: 0, ey: 0, tilt: 0, still: 0, sleep: false, spin: false, kin: false,
      static: x.static, sensor: x.sensor, el: x.el, obj: x.obj, ox: x.ox, oy: x.oy, wr: null, lx: NaN, ly: NaN, lr: NaN,
      held: null, hand: false, drop: x.drop, drawn: false, awake: false, group: x.group }
    if (b.r) b.w = b.h = b.r * 2
    const fixed = b.static || b.sensor, m = Math.max(1, (b.r ? Math.PI * b.r * b.r : b.w * b.h) / 2000) * (x.density || 1)
    b.spin = !fixed && W.rotate && x.rotate !== false // turns for real; if not, the angle is only a look
    b.im = fixed ? 0 : 1 / m; b.iI = b.spin ? 12 / (m * (b.r ? 6 * b.r * b.r : b.w * b.w + b.h * b.h)) : 0
    if (b.el && !fixed) b.wr = ['x', 'y', 'rotate'].map(k => setter(b.el, k))
    bodies.push(b); return b
  }

  const fixThin = () => { thin = 14; for (const b of bodies) if (!b.sensor && !walls.includes(b)) thin = Math.min(thin, b.w, b.h) }
  
  // ---- an element or an object to a body ----
  const fromEl = (el, x = {}) => {
    const had = bodies.find(b => b.el === el)
    if (had) { had.sleep = false; return had }
    if (!x.static && !x.sensor && !x.drop) stop(el) // its tweens stop; the transform stays
    const g = o.pointer?.grab
    if (g && !x.static && !x.sensor && (g === true || el.closest(g))) el.style.touchAction = 'none' // only what can be grabbed stops touch scrolling
    const m = measure(el), shape = x.shape || el.dataset.shape || o.shape, inset = o.inset || 0, d = el.dataset
    const round = shape ? shape === 'circle' : Math.abs(m.w - m.h) < 2 && parseFloat(getComputedStyle(el).borderTopLeftRadius) >= m.w / 2 - 1 // a pill hits like a box
    return make({ el, ...m, angle: (+read(el, 'rotate') || 0) / DEG, w: m.w - 2 * inset, h: m.h - 2 * inset, r: round ? m.w / 2 - inset : 0,
      e: d.bounce ? +d.bounce : undefined, f: d.friction ? +d.friction : undefined, rotate: d.rotate === 'false' ? false : undefined, ...x })
  }
  const stop = el => { for (const tw of (REG.get(el) || []).slice()) tw.kill() } // its tweens only: a drag or gesture on it stays
  const fromObj = (obj, x = {}) => {
    const r = typeof obj.radius === 'number' ? obj.radius / scale : 0
    return make({ obj, x: +getPath(obj, map.x) / scale, y: +getPath(obj, map.y) / scale, angle: (map.rotate && +getPath(obj, map.rotate)) || 0, r,
      w: obj.width != null ? obj.width / scale : r * 2, h: obj.height != null ? obj.height / scale : r * 2, density: obj.density, ...x })
  }
  const find = t => toArray(t, root).flatMap(e => bodies.filter(b => b.el === e || b.obj === e || (e.nodeType && b.el && e !== b.el && e.contains(b.el))))
  const buildWalls = () => {
    walls.forEach(b => bodies.splice(bodies.indexOf(b), 1))
    const s = sr(), T = 600, w = s.width, h = s.height
    walls = [[w / 2, h + T / 2, w + 2 * T, T], [w / 2, -T / 2, w + 2 * T, T], [-T / 2, h / 2, T, h + 2 * T], [w + T / 2, h / 2, T, h + 2 * T]]
      .map(([x, y, ww, hh]) => make({ x, y, w: ww, h: hh, r: 0, static: true }))
  }

  W.add = (t, x) => { const r = toArray(t, root).map(e => e.nodeType ? fromEl(e, x) : fromObj(e, x)); fixThin(); W.wake(); return r }
  W.statics = t => W.add(t, { static: true })
  W.remove = t => { find(t).forEach(b => bodies.splice(bodies.indexOf(b), 1)); W.wake() }
  W.wake = () => { for (const b of bodies) { b.sleep = false; b.still = 0 } }
  W.refresh = () => {
    // statics take their new box; a dynamic body keeps its place on screen, with its layout origin measured again
    for (const b of bodies) if (b.el) { const m = measure(b.el); if (b.static || b.sensor) Object.assign(b, m); else { b.ox = m.ox; b.oy = m.oy } }
    buildWalls(); fixThin(); W.wake()
    const s = sr()
    for (const b of bodies) if (!b.static && !b.sensor) { b.x = clamp(b.x, b.w / 2, s.width - b.w / 2); b.y = clamp(b.y, b.h / 2, s.height - b.h / 2) } // still on screen
  }
  W.play = () => { running = true }
  W.pause = () => { running = false }
  W.kill = () => { off(); ac.abort(); worlds.delete(W); stage && byStage.delete(stage) }

  // ---- the verbs ----
  // drop and home are zero-length steps: alone they run on the next frame; in a sequence drop runs going forward and
  // home going backward (and home the other way round)
  const step0 = (fwd, back) => tweenTo({}, { duration: 0, onComplete: fwd, onReverseComplete: back })
  // drop: into the world; a tween moving it is read for one more frame, then stopped, so the body keeps its velocity
  const dropNow = t => W.add(t, { drop: true })
  // home: out of the world, and a tween takes it back to its layout place (the shortest way round for rotate)
  // a target that holds bodies (a split text) homes those bodies' elements; one that is no body (any more) homes itself
  const homeNow = (t, x = {}) => toArray(t, root).flatMap(e => { const f = find(e).map(b => b.el || b.obj); return f.length ? f : [e] }).forEach((el, i) => {
    W.remove(el)
    const r = setter(el, 'rotate'), a = +read(el, 'rotate') || 0
    r(a - Math.round(a / 360) * 360)
    tweenTo(el, { x: 0, y: 0, rotate: 0, easing: x.easing || spring({ stiffness: 170, damping: 15 }), delay: i * (x.lag ?? 0.015) })
  })
  W.drop = t => step0(() => dropNow(t), () => homeNow(t))
  W.home = (t, x) => step0(() => homeNow(t, x), () => dropNow(t))
  W.push = (t, x = {}) => find(t).forEach(b => { b.vx += x.x || 0; b.vy += x.y || 0; b.av += (x.spin || 0) / DEG; b.sleep = false; b.still = 0 })
  // link: a spring, or rigid (a rod of fixed length); an end is a body's target or a point [x, y] of the stage
  W.link = (a, b, x = {}) => {
    const g = v => Array.isArray(v) ? { x: v[0], y: v[1], vx: 0, vy: 0, im: 0 } : find(v)[0] || v
    const L = { a: g(a), b: g(b), length: 100, stiffness: 60, damping: 4, ...x }
    L.a.awake = L.b.awake = true; links.push(L); return L
  }
  W.unlink = L => { const i = links.indexOf(L); if (i >= 0) links.splice(i, 1); L.a.awake = L.b.awake = false }
  W.sensor = (t, x = {}) => toArray(t, root).forEach(el => sensors.push({ b: fromEl(el, { sensor: true }), n: 0, change: x.on?.change }))

  // ---- the pointer: grab hangs a body from the pressed point (a spring to the pointer, so it turns); push shoves ----
  const local = e => { const s = sr(); return [e.clientX - s.left, e.clientY - s.top] }
  const hit = (b, px, py) => {
    if (b.r) return Math.hypot(b.x - px, b.y - py) < b.r
    const c = Math.cos(b.angle), s = Math.sin(b.angle), dx = px - b.x, dy = py - b.y
    return Math.abs(dx * c + dy * s) < b.w / 2 && Math.abs(-dx * s + dy * c) < b.h / 2
  }
  const P = o.pointer
  if (P && (P.grab || P.push)) {
    let held = null, pid
    root.addEventListener('pointerdown', e => {
      if (!P.grab || e.button) return
      const [px, py] = local(e)
      held = bodies.find(b => !b.static && !b.sensor && (b.el ? b.el.contains(e.target) && (P.grab === true || b.el.closest(P.grab)) : hit(b, px, py))) // grab: true or a selector
      if (!held) return
      e.preventDefault(); W.wake(); pid = e.pointerId
      const c = Math.cos(held.angle), s = Math.sin(held.angle), dx = px - held.x, dy = py - held.y
      held.held = { lx: held.spin ? dx * c + dy * s : dx, ly: held.spin ? -dx * s + dy * c : dy, tx: px, ty: py }
    }, { signal })
    document.addEventListener('pointermove', e => {
      const [px, py] = local(e)
      if (held) { if (e.pointerId === pid) { held.held.tx = px; held.held.ty = py } return }
      const R = P.push
      if (R) for (const b of bodies) {
        if (b.static || b.sensor) continue
        const dx = b.x - px, dy = b.y - py, d = Math.hypot(dx, dy)
        if (d < R && d > 0) { b.vx += dx / d * 260; b.vy += dy / d * 260; b.sleep = false; b.still = 0 }
      }
    }, { signal })
    const up = e => { if (held && e.pointerId === pid) { held.held = null; held = null } }
    document.addEventListener('pointerup', up, { signal }); document.addEventListener('pointercancel', up, { signal })
  }

  // ---- candidate pairs: a grid for moving bodies against each other, a short list for the fixed ones ----
  const ext = b => {
    if (b.r || !b.angle) { b.ex = b.w / 2; b.ey = b.h / 2; return }
    const c = Math.abs(Math.cos(b.angle)), s = Math.abs(Math.sin(b.angle)); b.ex = b.w / 2 * c + b.h / 2 * s; b.ey = b.w / 2 * s + b.h / 2 * c
  }
  const near = (A, B) => Math.abs(A.x - B.x) < A.ex + B.ex + 2 && Math.abs(A.y - B.y) < A.ey + B.ey + 2
  const grid = new Map(), seen = new Set(), used = [], out = [] // kept between steps: no garbage per step
  const pairsOf = (dyn, fixed) => { // a flat list: a, b, a, b…
    out.length = 0
    for (const c of used) c.length = 0
    used.length = 0; seen.clear()
    for (const b of dyn) {
      const x0 = Math.floor((b.x - b.ex) / CELL), x1 = Math.floor((b.x + b.ex) / CELL), y0 = Math.floor((b.y - b.ey) / CELL), y1 = Math.floor((b.y + b.ey) / CELL)
      for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) {
        const k = cx * 100003 + cy
        let cell = grid.get(k)
        if (!cell) grid.set(k, cell = [])
        if (!cell.length) used.push(cell)
        for (const a of cell) {
          if ((a.sleep && b.sleep) || (a.group && a.group === b.group)) continue
          const id = a.id * 1e6 + b.id
          if (seen.has(id) || !near(a, b)) continue
          seen.add(id); out.push(a, b)
        }
        cell.push(b)
      }
    }
    for (const b of dyn) for (const s of fixed) if ((!b.sleep || s.sensor) && near(b, s)) out.push(s, b)
    return out
  }

  const step = (dt, dyn, fixed) => {
    for (const b of bodies) ext(b)
    // 1. contacts from the positions at the start of the step
    for (const s of sensors) s.now = 0
    const pairs = pairsOf(dyn, fixed), now = ++tick
    M.length = 0
    W.stats.pairs = pairs.length / 2
    for (let q = 0; q < pairs.length; q += 2) {
      const A = pairs[q], B = pairs[q + 1]
      if (!manifold(A, B)) continue
      if (A.sensor || B.sensor) { const s = sensors.find(q => q.b === (A.sensor ? A : B)); if (s) s.now++; continue }
      const nx = MF.nx, ny = MF.ny, tx = -ny, ty = nx, pk = A.id * 1e5 + B.id
      // one arbiter per pair, kept while they touch: its contacts carry their impulses to the next step (warm starting)
      let f = arb.get(pk)
      if (!f) arb.set(pk, f = { A, B, pts: [{}, {}] }) // their fields come always in one order below: one shape each
      const touching = f.seen === now - 1, c0 = f.pts[0], c1 = f.pts[1], i0 = touching ? c0.id : -1, n0 = c0.Pn, t0 = c0.Pt, i1 = touching && f.n > 1 ? c1.id : -1, n1 = c1.Pn, t1 = c1.Pt
      for (let k = 0; k < MF.n; k++) {
        const p = MF.p[k], c = f.pts[k], rax = p.x - A.x, ray = p.y - A.y, rbx = p.x - B.x, rby = p.y - B.y
        c.rax = rax; c.ray = ray; c.rbx = rbx; c.rby = rby; c.rna = rax * ny - ray * nx; c.rnb = rbx * ny - rby * nx
      }
      const vn0 = relV(f, c0, nx, ny)
      if (vn0 < -40) { if (A.sleep) A.sleep = false, A.still = 0; if (B.sleep) B.sleep = false, B.still = 0 } // a hit wakes a sleeper
      const ia = A.sleep || A.kin ? 0 : A.im, ja = A.sleep || A.kin ? 0 : A.iI, ib = B.sleep || B.kin ? 0 : B.im, jb = B.sleep || B.kin ? 0 : B.iI
      if (!ia && !ib) continue
      if (!touching && -vn0 > 500) on.hit?.({ speed: -vn0, a: A.el || A.obj, b: B.el || B.obj })
      f.ia = ia; f.ja = ja; f.ib = ib; f.jb = jb; f.nx = nx; f.ny = ny; f.tx = tx; f.ty = ty; f.mu = Math.sqrt(A.f * B.f); f.n = MF.n; f.seen = now
      const e = Math.max(A.e, B.e)
      for (let k = 0; k < MF.n; k++) {
        const p = MF.p[k], c = f.pts[k], rna = c.rna, rnb = c.rnb, rta = c.rax * ty - c.ray * tx, rtb = c.rbx * ty - c.rby * tx
        c.kn = ia + ib + ja * rna * rna + jb * rnb * rnb; c.mt = 1 / (ia + ib + ja * rta * rta + jb * rtb * rtb)
        const vn = relV(f, c, nx, ny)
        c.bias = Math.max(BETA / dt * Math.max(0, p.pen - SLOP), !touching && vn < -90 ? -e * vn : 0) // bounces only when the touch starts
        c.Pn = p.id === i0 ? n0 : p.id === i1 ? n1 : 0; c.Pt = p.id === i0 ? t0 : p.id === i1 ? t1 : 0; c.id = p.id
      }
      const k12 = ia + ib + ja * c0.rna * c1.rna + jb * c0.rnb * c1.rnb, det = c0.kn * c1.kn - k12 * k12
      f.k12 = k12; f.det = det; f.block = f.n > 1 && c0.kn * c0.kn < 1000 * det // two supports at once: the box does not rock
      M.push(f)
    }
    if (arb.size > M.length * 2 + 64) for (const [k, f] of arb) if (f.seen < now - 1) arb.delete(k) // apart: forgotten
    for (const f of M) for (let k = 0; k < f.n; k++) { const c = f.pts[k]; if (c.Pn || c.Pt) imp(f, c, f.nx * c.Pn + f.tx * c.Pt, f.ny * c.Pn + f.ty * c.Pt) } // warm starting
    // 2. forces: gravity, air, springs, the pointer
    const k = Math.pow(1 - W.air, dt * 60), g = W.gravity
    for (const b of dyn) {
      if (b.sleep || b.kin) continue
      b.vx = (b.vx + g.x * dt) * k; b.vy = (b.vy + g.y * dt) * k; b.av *= k
      const h = b.held
      if (h) { // a critical spring to the pointer, at the grabbed point
        const c = Math.cos(b.angle), s = Math.sin(b.angle), rx = h.lx * c - h.ly * s, ry = h.lx * s + h.ly * c
        const ex = h.tx - b.x - rx, ey = h.ty - b.y - ry, dvx = ex / dt * 0.25 - (b.vx - b.av * ry), dvy = ey / dt * 0.25 - (b.vy + b.av * rx)
        const K11 = b.im + b.iI * ry * ry, K12 = -b.iI * rx * ry, K22 = b.im + b.iI * rx * rx, det = K11 * K22 - K12 * K12 || 1
        const px = (K22 * dvx - K12 * dvy) / det, py = (K11 * dvy - K12 * dvx) / det
        b.vx += px * b.im; b.vy += py * b.im; b.av = (b.av + b.iI * (rx * py - ry * px)) * 0.92
      }
    }
    for (const L of links) {
      if (L.rigid) continue
      const { a, b } = L, dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d
      const f = (L.stiffness * (d - L.length) + L.damping * ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny)) * dt, wa = a.im ? 1 : 0, wb = b.im ? 1 : 0, sh = (wa + wb) || 1
      a.vx += nx * f * wa / sh * 2; a.vy += ny * f * wa / sh * 2; b.vx -= nx * f * wb / sh * 2; b.vy -= ny * f * wb / sh * 2
    }
    // 3. sequential accumulated impulses: friction, then normal (a box's two supports at once)
    for (let it = 0; it < ITER; it++) {
      for (const L of links) { // rigid: the length is put back, and the velocity along it shared
        if (!L.rigid) continue
        const { a, b } = L, wa = a.im ? 1 : 0, wb = b.im ? 1 : 0, sh = wa + wb
        if (!sh) continue
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d, cc = (d - L.length) / sh, rv = ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny) / sh
        a.x += nx * cc * wa; a.y += ny * cc * wa; b.x -= nx * cc * wb; b.y -= ny * cc * wb
        a.vx += nx * rv * wa; a.vy += ny * rv * wa; b.vx -= nx * rv * wb; b.vy -= ny * rv * wb
      }
      for (const f of M) {
        for (let k = 0; k < f.n; k++) { const c = f.pts[k], lim = f.mu * c.Pn, P0 = c.Pt; c.Pt = clamp(P0 - c.mt * relV(f, c, f.tx, f.ty), -lim, lim); const d = c.Pt - P0; imp(f, c, f.tx * d, f.ty * d) }
        if (f.block) { // a 2×2 block solver: tries the four complementarity cases
          const c1 = f.pts[0], c2 = f.pts[1], k12 = f.k12, det = f.det, a1 = c1.Pn, a2 = c2.Pn
          const b1 = relV(f, c1, f.nx, f.ny) - c1.bias - (c1.kn * a1 + k12 * a2), b2 = relV(f, c2, f.nx, f.ny) - c2.bias - (k12 * a1 + c2.kn * a2)
          let x1 = -(c2.kn * b1 - k12 * b2) / det, x2 = -(c1.kn * b2 - k12 * b1) / det
          if (!(x1 >= 0 && x2 >= 0)) {
            x1 = -b1 / c1.kn; x2 = 0
            if (!(x1 >= 0 && k12 * x1 + b2 >= 0)) {
              x1 = 0; x2 = -b2 / c2.kn
              if (!(x2 >= 0 && k12 * x2 + b1 >= 0)) { x1 = 0; x2 = 0; if (!(b1 >= 0 && b2 >= 0)) continue }
            }
          }
          const d1 = x1 - a1, d2 = x2 - a2
          c1.Pn = x1; c2.Pn = x2
          imp(f, c1, f.nx * d1, f.ny * d1); imp(f, c2, f.nx * d2, f.ny * d2)
        } else for (let k = 0; k < f.n; k++) { const c = f.pts[k], P0 = c.Pn; c.Pn = Math.max(0, P0 + (-relV(f, c, f.nx, f.ny) + c.bias) / c.kn); const d = c.Pn - P0; imp(f, c, f.nx * d, f.ny * d) }
      }
    }
    // 4. positions
    for (const b of dyn) {
      if (b.sleep || b.kin) continue
      b.x += b.vx * dt; b.y += b.vy * dt
      if (b.spin) b.angle += b.av * dt
      else if (b.r) b.angle += b.vx * dt / b.r // they roll, to the eye
      else b.tilt = (b.tilt || 0) + (clamp(b.vx / 1800, -0.35, 0.35) - (b.tilt || 0)) * 0.08 // ponytail: no turning: boxes only lean, to the eye
    }
    for (const s of sensors) if (s.now !== s.n) { s.n = s.now; s.change?.(s.n) }
    // sleep: still for 0.4 s and nobody holding it
    for (const b of dyn) {
      if (b.sleep || b.held || b.awake || b.kin) continue
      if (Math.abs(b.vx) + Math.abs(b.vy) + Math.abs(b.av) * Math.max(b.w, b.h) / 2 < 18) { if ((b.still += dt) > 0.4) { b.sleep = true; b.vx = b.vy = b.av = 0 } } else b.still = 0
    }
  }

  const render = dyn => {
    for (const b of dyn) {
      if (b.kin || (b.sleep && b.drawn)) continue // asleep: written once
      b.drawn = b.sleep
      const a = b.angle + (b.tilt || 0)
      if (b.wr) { b.wr[0](b.lx = b.x - b.ox); b.wr[1](b.ly = b.y - b.oy); b.wr[2](b.lr = a * DEG) } // what we wrote, to see another writer
      else if (b.obj) { setPath(b.obj, map.x, b.x * scale); setPath(b.obj, map.y, b.y * scale); map.rotate && setPath(b.obj, map.rotate, a); b.obj.sleeping = b.sleep }
    }
    if (o.debug) draw()
  }
  // debug: true (a canvas over the stage) or a 2D context: the collision shapes
  let ctx = o.debug && o.debug.canvas ? o.debug : null
  const draw = () => {
    if (!ctx) { if (!stage) return; const c = document.createElement('canvas'), s = sr(); c.width = s.width; c.height = s.height; c.style.cssText = 'position:absolute;inset:0;pointer-events:none'; stage.append(c); ctx = c.getContext('2d') }
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height); ctx.strokeStyle = '#f0f'
    for (const b of bodies) {
      if (walls.includes(b)) continue
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.angle); ctx.beginPath()
      b.r ? ctx.arc(0, 0, b.r, 0, 7) : ctx.rect(-b.w / 2, -b.h / 2, b.w, b.h)
      ctx.stroke(); ctx.restore()
    }
  }

  const off = engine.add(dt => {
    if (!running) return
    const g = W.gravity
    if (g.x !== gx || g.y !== gy) { gx = g.x; gy = g.y; W.wake() } // an animated gravity wakes everyone
    dyn.length = fixed.length = 0
    for (const b of bodies) (b.static || b.sensor ? fixed : dyn).push(b)
    // kinematic: while a tween or a drag moves an element, its body follows it, with the velocity of its moves
    for (const b of dyn) {
      if (!b.el) continue
      // something else wrote it since our last write (a tween, at any depth, a launch, a drag): it leads this frame
      const reg = REG.get(b.el)
      if (!b.hand && !(reg && reg.length)) { b.kin = b.drop = false; continue }
      const rx = +read(b.el, 'x') || 0, ry = +read(b.el, 'y') || 0, rr = +read(b.el, 'rotate') || 0
      if (!b.hand && Math.abs(rx - b.lx) + Math.abs(ry - b.ly) + Math.abs(rr - b.lr) < 0.01) { b.kin = b.drop = false; continue } // reads come back rounded
      b.lx = rx; b.ly = ry; b.lr = rr
      const x = b.ox + rx, y = b.oy + ry, a = rr / DEG
      if (b.kin && dt) { b.vx = (x - b.x) / dt; b.vy = (y - b.y) / dt; b.av = (a - b.angle) / dt }
      b.x = x; b.y = y; b.angle = a; b.sleep = false; b.still = 0
      if (b.drop && b.kin) { b.drop = b.kin = false; stop(b.el) } else b.kin = true // dropped: one frame read, then free
    }
    acc = Math.min(acc + dt * W.timeScale, 1 / 20)
    while (acc >= DT) {
      let v = 0
      for (const b of dyn) if (!b.sleep) v = Math.max(v, Math.abs(b.vx), Math.abs(b.vy))
      const sub = W.substeps ? Math.min(8, Math.max(1, Math.ceil(v * DT / (thin * 0.5)))) : 1 // never more than half a wall a step
      for (let i = 0; i < sub; i++) step(DT / sub, dyn, fixed)
      W.stats.sub = sub; acc -= DT
    }
    render(dyn)
    let awake = 0
    for (const b of dyn) awake += !b.sleep
    W.stats.awake = awake
    if (!awake && dyn.length && !resting) { resting = true; on.rest?.() } else if (awake) resting = false
  }, 'update')

  buildWalls()
  if (o.statics) W.statics(o.statics)
  if (o.bodies && !o.wait) W.add(o.bodies)
  if (stage || !o.stage) addEventListener('resize', W.refresh, { signal })
  if (stage) byStage.set(stage, W)
  worlds.add(W)
  track({ revert: W.kill })
  return W
}
physics.get = el => byStage.get(toArray(el)[0])

// kill(el) takes the body out of its world; its transform stays where it was
// kill(world) stops that world
killers.push(el => { for (const W of worlds) W === el ? W.kill() : W.bodies.splice(0, W.bodies.length, ...W.bodies.filter(b => b.el !== el)) })
