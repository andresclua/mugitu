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

// ---- collision geometry: { nx, ny, pts: [{ x, y, pen, id }] }, the normal from A to B ----
const circleBox = (C, X) => { // the normal from the box to the circle, the point on the box's surface
  const c = Math.cos(X.angle), s = Math.sin(X.angle), dx = C.x - X.x, dy = C.y - X.y, hw = X.w / 2, hh = X.h / 2
  const lx = dx * c + dy * s, ly = -dx * s + dy * c
  let qx = clamp(lx, -hw, hw), qy = clamp(ly, -hh, hh), nlx, nly, pen
  if (qx === lx && qy === ly) { // the center inside the box
    const ox = hw - Math.abs(lx), oy = hh - Math.abs(ly)
    if (ox < oy) { nlx = Math.sign(lx) || 1; nly = 0; pen = ox + C.r; qx = nlx * hw } else { nlx = 0; nly = Math.sign(ly) || 1; pen = oy + C.r; qy = nly * hh }
  } else { const ex = lx - qx, ey = ly - qy, d = Math.hypot(ex, ey); pen = C.r - d; if (pen <= 0) return null; nlx = ex / d; nly = ey / d }
  return { nx: nlx * c - nly * s, ny: nlx * s + nly * c, x: X.x + qx * c - qy * s, y: X.y + qx * s + qy * c, pen }
}
const clip = (pts, nx, ny, off) => { // keeps the part of the segment with n·p <= off
  const [a, b] = pts, da = a.x * nx + a.y * ny - off, db = b.x * nx + b.y * ny - off, out = []
  if (da <= 0) out.push(a)
  if (db <= 0) out.push(b)
  if (da * db < 0) { const t = da / (da - db); out.push({ x: a.x + t * (b.x - a.x), y: a.y + t * (b.y - a.y), id: da > 0 ? a.id : b.id }) }
  return out
}
const boxBox = (A, B) => {
  const ca = Math.cos(A.angle), sa = Math.sin(A.angle), cb = Math.cos(B.angle), sb = Math.sin(B.angle)
  const AX = [[ca, sa], [-sa, ca]], BX = [[cb, sb], [-sb, cb]], EA = [A.w / 2, A.h / 2], EB = [B.w / 2, B.h / 2], dx = B.x - A.x, dy = B.y - A.y
  const rad = (ax, e, u) => e[0] * Math.abs(ax[0][0] * u[0] + ax[0][1] * u[1]) + e[1] * Math.abs(ax[1][0] * u[0] + ax[1][1] * u[1])
  let best = null
  for (let k = 0; k < 4; k++) {
    const u = k < 2 ? AX[k] : BX[k - 2], dist = dx * u[0] + dy * u[1], pen = rad(AX, EA, u) + rad(BX, EB, u) - Math.abs(dist)
    if (pen <= 0) return null
    if (!best || (k < 2 ? pen < best.pen : pen < best.pen * 0.95 - 0.01)) best = { pen, k, s: Math.sign(dist) || 1, u } // A's faces first: steady contacts
  }
  const nx = best.u[0] * best.s, ny = best.u[1] * best.s, refA = best.k < 2
  const ref = refA ? A : B, inc = refA ? B : A, RX = refA ? AX : BX, RE = refA ? EA : EB, IX = refA ? BX : AX, IE = refA ? EB : EA
  const i = best.k % 2, rnx = refA ? nx : -nx, rny = refA ? ny : -ny
  const rcx = ref.x + rnx * RE[i], rcy = ref.y + rny * RE[i], stx = RX[1 - i][0], sty = RX[1 - i][1], h = RE[1 - i]
  const d0 = IX[0][0] * rnx + IX[0][1] * rny, d1 = IX[1][0] * rnx + IX[1][1] * rny, j = Math.abs(d0) > Math.abs(d1) ? 0 : 1, sg = -Math.sign(j ? d1 : d0) || 1
  const icx = inc.x + IX[j][0] * sg * IE[j], icy = inc.y + IX[j][1] * sg * IE[j], tx = IX[1 - j][0] * IE[1 - j], ty = IX[1 - j][1] * IE[1 - j]
  const base = ((best.k * 2 + (best.s > 0)) * 4 + j * 2 + (sg > 0)) * 2
  let seg = [{ x: icx + tx, y: icy + ty, id: base }, { x: icx - tx, y: icy - ty, id: base + 1 }]
  seg = clip(seg, stx, sty, stx * rcx + sty * rcy + h); if (seg.length < 2) return null
  seg = clip(seg, -stx, -sty, -(stx * rcx + sty * rcy) + h); if (seg.length < 2) return null
  const pts = []
  for (const p of seg) { const sep = (p.x - rcx) * rnx + (p.y - rcy) * rny; if (sep < 0) pts.push({ x: p.x, y: p.y, pen: -sep, id: p.id }) }
  return pts.length ? { nx, ny, pts } : null
}
const manifold = (A, B) => {
  if (A.r && B.r) {
    const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy), pen = A.r + B.r - d
    if (pen <= 0) return null
    const nx = d ? dx / d : 0, ny = d ? dy / d : 1
    return { nx, ny, pts: [{ x: A.x + nx * (A.r - pen / 2), y: A.y + ny * (A.r - pen / 2), pen, id: 0 }] }
  }
  if (A.r || B.r) {
    const m = A.r ? circleBox(A, B) : circleBox(B, A), f = A.r ? -1 : 1
    return m && { nx: m.nx * f, ny: m.ny * f, pts: [{ x: m.x, y: m.y, pen: m.pen, id: 0 }] }
  }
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
  const bodies = W.bodies, links = W._links = [], sensors = W._sensors = []
  let uid = 0 // ponytail: ids per world, numeric contact keys hold while a world makes < 100 000 bodies
  let walls = [], running = true, thin = 14, lastG = '', resting = false, cache = new Map(), spare = new Map(), acc = 0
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
      static: x.static, sensor: x.sensor, el: x.el, obj: x.obj, ox: x.ox, oy: x.oy, wr: null, lw: null,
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
    if (o.pointer?.grab && !x.static && !x.sensor) el.style.touchAction = 'none'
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
  W._find = find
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
  const homeNow = (t, x = {}) => toArray(t, root).forEach((el, i) => {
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
      held = bodies.find(b => !b.static && !b.sensor && (b.el ? b.el.contains(e.target) : hit(b, px, py)))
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
  const grid = new Map(), seen = new Set(), used = [] // kept between steps: no garbage per step
  const pairsOf = (dyn, fixed) => {
    const out = []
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
          seen.add(id); out.push([a, b])
        }
        cell.push(b)
      }
    }
    for (const b of dyn) for (const s of fixed) if ((!b.sleep || s.sensor) && near(b, s)) out.push([s, b])
    return out
  }

  const step = (dt, dyn, fixed) => {
    for (const b of bodies) ext(b)
    // 1. contacts from the positions at the start of the step
    for (const s of sensors) s.now = 0
    const pairs = pairsOf(dyn, fixed), M = [], next = spare
    next.clear()
    W.stats.pairs = pairs.length
    for (const [A, B] of pairs) {
      const m = manifold(A, B)
      if (!m) continue
      if (A.sensor || B.sensor) { const s = sensors.find(q => q.b === (A.sensor ? A : B)); if (s) s.now++; continue }
      const { nx, ny } = m, tx = -ny, ty = nx, pk = (A.id * 1e5 + B.id) * 128, touching = cache.has(pk)
      const p0 = m.pts[0], vn0 = (B.vx - B.av * (p0.y - B.y) - A.vx + A.av * (p0.y - A.y)) * nx + (B.vy + B.av * (p0.x - B.x) - A.vy - A.av * (p0.x - A.x)) * ny
      if (vn0 < -40) { if (A.sleep) A.sleep = false, A.still = 0; if (B.sleep) B.sleep = false, B.still = 0 } // a hit wakes a sleeper
      const ia = A.sleep || A.kin ? 0 : A.im, ja = A.sleep || A.kin ? 0 : A.iI, ib = B.sleep || B.kin ? 0 : B.im, jb = B.sleep || B.kin ? 0 : B.iI
      if (!ia && !ib) continue
      next.set(pk, 0)
      if (!touching && -vn0 > 500) on.hit?.({ speed: -vn0, a: A.el || A.obj, b: B.el || B.obj })
      const e = Math.max(A.e, B.e), f = { A, B, ia, ja, ib, jb, nx, ny, tx, ty, mu: Math.sqrt(A.f * B.f), pts: [], block: null }
      for (const p of m.pts) {
        const rax = p.x - A.x, ray = p.y - A.y, rbx = p.x - B.x, rby = p.y - B.y
        const c = { rax, ray, rbx, rby, rna: rax * ny - ray * nx, rnb: rbx * ny - rby * nx, kn: 0, mt: 0, bias: 0, Pn: 0, Pt: 0 }
        const rta = rax * ty - ray * tx, rtb = rbx * ty - rby * tx, vn = relV(f, c, nx, ny), key = pk + p.id + 1, old = cache.get(key)
        c.kn = ia + ib + ja * c.rna * c.rna + jb * c.rnb * c.rnb; c.mt = 1 / (ia + ib + ja * rta * rta + jb * rtb * rtb)
        c.bias = Math.max(BETA / dt * Math.max(0, p.pen - SLOP), !touching && vn < -90 ? -e * vn : 0) // bounces only when the touch starts
        if (old) { c.Pn = old.Pn; c.Pt = old.Pt }
        next.set(key, c) // the solver leaves its impulses in it: the next step warm-starts from there
        f.pts.push(c)
      }
      if (f.pts.length === 2) {
        const [c1, c2] = f.pts, k12 = ia + ib + ja * c1.rna * c2.rna + jb * c1.rnb * c2.rnb, det = c1.kn * c2.kn - k12 * k12
        if (c1.kn * c1.kn < 1000 * det) f.block = { k12, det } // two supports at once: the box does not rock
      }
      M.push(f)
    }
    spare = cache; cache = next
    for (const f of M) for (const c of f.pts) if (c.Pn || c.Pt) imp(f, c, f.nx * c.Pn + f.tx * c.Pt, f.ny * c.Pn + f.ty * c.Pt) // warm starting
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
        for (const c of f.pts) { const lim = f.mu * c.Pn, P0 = c.Pt; c.Pt = clamp(P0 - c.mt * relV(f, c, f.tx, f.ty), -lim, lim); const d = c.Pt - P0; imp(f, c, f.tx * d, f.ty * d) }
        if (f.block) { // a 2×2 block solver: tries the four complementarity cases
          const c1 = f.pts[0], c2 = f.pts[1], k12 = f.block.k12, det = f.block.det, a1 = c1.Pn, a2 = c2.Pn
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
        } else for (const c of f.pts) { const P0 = c.Pn; c.Pn = Math.max(0, P0 + (-relV(f, c, f.nx, f.ny) + c.bias) / c.kn); const d = c.Pn - P0; imp(f, c, f.nx * d, f.ny * d) }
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
      if (b.wr) { const w = b.lw = [b.x - b.ox, b.y - b.oy, a * DEG]; b.wr[0](w[0]); b.wr[1](w[1]); b.wr[2](w[2]) }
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
    const gk = W.gravity.x + ',' + W.gravity.y
    if (gk !== lastG) { lastG = gk; W.wake() } // an animated gravity wakes everyone
    const dyn = [], fixed = []
    for (const b of bodies) (b.static || b.sensor ? fixed : dyn).push(b)
    // kinematic: while a tween or a drag moves an element, its body follows it, with the velocity of its moves
    for (const b of dyn) {
      if (!b.el) continue
      // something else wrote it since our last write (a tween, at any depth, a launch, a drag): it leads this frame
      const reg = REG.get(b.el)
      if (!b.hand && !(reg && reg.length)) { b.kin = b.drop = false; continue }
      const rx = +read(b.el, 'x') || 0, ry = +read(b.el, 'y') || 0, rr = +read(b.el, 'rotate') || 0, w = b.lw
      if (!b.hand && w && Math.abs(rx - w[0]) + Math.abs(ry - w[1]) + Math.abs(rr - w[2]) < 0.01) { b.kin = b.drop = false; continue } // reads come back rounded
      b.lw = [rx, ry, rr]
      const x = b.ox + rx, y = b.oy + ry, a = rr / DEG
      if (b.kin && dt) { b.vx = (x - b.x) / dt; b.vy = (y - b.y) / dt; b.av = (a - b.angle) / dt }
      Object.assign(b, { x, y, angle: a, sleep: false, still: 0 })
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
    const awake = dyn.filter(b => !b.sleep).length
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
