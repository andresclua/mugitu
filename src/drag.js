// mugitu/drag: dragging with pointer events. The pointer's move is turned into the parent's own coordinates (rotated or
// scaled parents too) and written in the engine's frame, never in the event
import { globalMatrix } from './matrix.js'
import { setter, read, killers } from './control.js'
import { engine, track } from './engine.js'
import { toArray } from './targets.js'
import { sampler, fling, K } from './fling.js'

const all = new WeakMap()
let z = 1000
const DOC = typeof document !== 'undefined' ? document : null
const now = () => performance.now() / 1000
const center = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2] }
// a snap rule on one value: a step, a function, or the closest of some values
const snap1 = (r, v) => typeof r === 'number' ? Math.round(v / r) * r : typeof r === 'function' ? r(v) : Array.isArray(r) ? r.reduce((a, b) => Math.abs(b - v) < Math.abs(a - v) ? b : a) : v
// past an edge: stopped there, or (stretch) moved by that share of the way past it, rounded like the reference
const edge = (v, [lo, hi], st) => v < lo ? (st ? Math.round(lo + (v - lo) * st) : lo) : v > hi ? (st ? Math.round(hi + (v - hi) * st) : hi) : v
const ANY = [-Infinity, Infinity]

class Drag {
  constructor(el, o) {
    this.el = el; this.o = o; this.on = o.on || {}
    this.axis = o.axis || 'xy'
    this.handle = (o.handle && (typeof o.handle === 'string' ? el.querySelector(o.handle) : o.handle)) || el
    const keys = this.axis === 'rotate' ? ['rotate'] : ['x', 'y']
    this.w = Object.fromEntries(keys.map(k => [k, setter(el, k)]))
    // the values the pointer moves (the others are left alone, by bounds and fling too)
    this._ax = this.axis === 'xy' ? keys : [this.axis]
    this.x = +read(el, 'x') || 0; this.y = +read(el, 'y') || 0; this.rotate = +read(el, 'rotate') || 0
    this.dx = this.dy = 0
    this.pointer = { x: 0, y: 0 }
    this.dragging = this.pressed = false
    this._s = { x: this.x, y: this.y, r: this.rotate }
    this._vx = this._vy = this._vr = sampler()
    this._p = e => this._press(e); this._m = e => e.pointerId === this._id && this._move(e); this._u = e => e.pointerId === this._id && this._release(e, e.type === 'pointercancel')
    // after a drag, the click that follows is stopped before it reaches anything inside
    this._c = e => { if (this._eat) { this._eat = false; e.stopPropagation(); e.preventDefault() } }
    this._cm = e => { this.o.contextMenu || e.preventDefault() }
    all.set(el, this)
    // a scope() it is made in kills it on revert
    track({ revert: () => this.kill() })
    this.enable()
  }
  _cursor(k) { const c = this.o.cursor ?? { idle: 'grab', active: 'grabbing' }; if (c) this.handle.style.cursor = c[k] ?? '' }
  enable() {
    const h = this.handle, a = this.axis
    // touch-action: the browser may still scroll along the axis that is not dragged
    h.style.touchAction = this.o.nativeScroll !== false && a === 'x' ? 'pan-y' : this.o.nativeScroll !== false && a === 'y' ? 'pan-x' : 'none'
    this._cursor('idle')
    h.addEventListener('pointerdown', this._p)
    h.addEventListener('click', this._c, true)
    h.addEventListener('contextmenu', this._cm)
    this.enabled = true
    return this
  }
  disable() {
    const h = this.handle
    h.removeEventListener('pointerdown', this._p)
    h.removeEventListener('click', this._c, true)
    h.removeEventListener('contextmenu', this._cm)
    this._end()
    this.pressed = this.dragging = false
    h.style.touchAction = h.style.cursor = ''
    this.enabled = false
    return this
  }
  kill() { this.disable(); this._stop(); all.delete(this.el) }
  _stop() { this._fl && this._fl.kill(); this.flinging = false }
  // the position read again from the element, and the bounds measured again
  refresh() {
    const el = this.el
    this.x = +read(el, 'x') || 0; this.y = +read(el, 'y') || 0; this.rotate = +read(el, 'rotate') || 0
    this._la = undefined; this._measure()
    return this
  }
  setWithin(w) {
    this.o.within = w; this.refresh()
    const b = this._b
    this.x = edge(this.x, b.x, 0); this.y = edge(this.y, b.y, 0); this.rotate = edge(this.rotate, b.rotate, 0)
    this._frame()
    return this
  }
  // the bounds of each value: from within's element (its box against this element's, in the parent's coordinates) or ranges
  _measure() {
    // an SVG parent: its screen matrix (the viewBox included)
    const w = this.o.within, pa = this.el.parentElement, P = pa instanceof SVGElement ? pa.getScreenCTM() : globalMatrix(pa), det = P.a * P.d - P.b * P.c
    // page → the parent's coordinates (only the linear part: a move has no offset)
    this._inv = [P.d / det, -P.b / det, -P.c / det, P.a / det]
    const r = (o = {}) => [o.min ?? -Infinity, o.max ?? Infinity]
    if (!w || w.x || w.y || w.rotate) return this._b = { x: r(w && w.x), y: r(w && w.y), rotate: r(w && w.rotate) }
    const B = (typeof w === 'string' ? DOC.querySelector(w) : w).getBoundingClientRect(), R = this.el.getBoundingClientRect(), [a, , , d] = this._inv
    // (each pair in order: an element bigger than its bounds, like a carousel track, moves between the two)
    const o2 = (p, q) => p < q ? [p, q] : [q, p]
    this._b = { x: o2(this.x + a * (B.left - R.left), this.x + a * (B.right - R.right)), y: o2(this.y + d * (B.top - R.top), this.y + d * (B.bottom - R.bottom)), rotate: ANY }
  }
  // grab: start dragging from an event of anywhere (center: the element's center jumps under the pointer)
  grab(e, { center: c } = {}) {
    this._press(e, true)
    if (c) {
      const [cx, cy] = center(this.el), [a, b, cc, d] = this._inv, mx = e.clientX - cx, my = e.clientY - cy
      if (this.axis !== 'y') this._s.x = this.x += a * mx + cc * my
      if (this.axis !== 'x') this._s.y = this.y += b * mx + d * my
    }
    return this
  }
  drop() { this.pressed && this._release(); return this }
  // where it is going: from where the drag started, by its velocity, or from another element. Two words when the smaller
  // part is over half the bigger one
  direction(from = 'start') {
    let dx, dy
    if (from === 'velocity') { dx = this.axis === 'rotate' ? this._vr.v() : this._vx.v(); dy = this._vy.v() }
    else if (from === 'start') { dx = this.axis === 'rotate' ? this.rotate - this._s.r : this.x - this._s.x; dy = this.y - this._s.y }
    else { const [ax, ay] = center(this.el), [bx, by] = center(typeof from === 'string' ? DOC.querySelector(from) : from); dx = ax - bx; dy = ay - by }
    if (this.axis === 'rotate' && typeof from === 'string') return dx < 0 ? 'counter-clockwise' : 'clockwise'
    const X = dx > 0 ? 'right' : 'left', Y = dy > 0 ? 'down' : 'up', h = Math.abs(dx), v = Math.abs(dy)
    return v > h / 2 && h > v / 2 ? X + '-' + Y : h >= v ? X : Y
  }
  // seconds since the last drag ended (0 while dragging)
  sinceDrag() { return this.dragging ? 0 : this._t ? now() - this._t : Infinity }

  _press(e, forced) {
    if (!forced && (e.button || this.pressed)) return
    const o = this.o, t = e.target, el = this.el
    // links, buttons and fields inside are pressed as usual with grabClickables: false
    if (!forced && o.grabClickables === false && (o.isClickable ? o.isClickable(t) : t.closest && t.closest('a,button,input,select,textarea,label,[contenteditable]'))) return
    forced || o.passthrough || e.preventDefault()
    // a grab while pressed: the first press's listeners and job go first
    this.pressed && this._end()
    this._stop()
    // from where the element is now (a set or a tween may have moved it since)
    this.x = +read(el, 'x') || 0; this.y = +read(el, 'y') || 0; this.rotate = +read(el, 'rotate') || 0; this._la = undefined
    this.pressed = true; this._eat = false; this.locked = null
    this._vx = sampler(); this._vy = sampler(); this._vr = sampler()
    this._measure()
    // world: its body follows the drag (kinematic), and is thrown on release
    const wb = this._wb = o.world && o.world.bodies.find(b => b.el === el)
    if (wb) wb.hand = true
    this._s = { px: e.clientX, py: e.clientY, x: this.x, y: this.y, r: this.rotate }
    if (this.axis === 'rotate') {
      const b = el.getBoundingClientRect()
      this._s.cx = b.left + b.width / 2; this._s.cy = b.top + b.height / 2
      this._a = Math.atan2(e.clientY - this._s.cy, e.clientX - this._s.cx)
    }
    this.pointer = { x: e.clientX, y: e.clientY }
    // only this pointer's moves and release count (another finger may drag something else)
    this._id = e.pointerId; this._forced = forced
    DOC.addEventListener('pointermove', this._m)
    DOC.addEventListener('pointerup', this._u)
    DOC.addEventListener('pointercancel', this._u)
    this._cursor('active')
    if (this.o.raise !== false) el.style.zIndex = z++
    // edgeScroll: the scrolling ancestors, nearest first, and the window last
    if (o.edgeScroll) { this._sc = []; for (let p = el.parentElement; p; p = p.parentElement) if (/auto|scroll/.test(getComputedStyle(p).overflow) && p !== DOC.body && p !== DOC.documentElement) this._sc.push(p); this._sc.push(window) }
    // the velocity samples, one a frame (like the reference's tracker)
    this._job = engine.add(dt => {
      o.edgeScroll && this._edge(dt)
      const t = this._tt = engine.time
      if (this.axis === 'rotate') this._vr.add(this.rotate, t); else { this._vx.add(this.x, t); this._vy.add(this.y, t) }
      this._frame()
    }, 'read')
    this.on.press?.call(this, e)
  }
  _move(e) {
    this._e = e
    const s = this._s, mx = e.clientX - s.px + (s.sx || 0), my = e.clientY - s.py + (s.sy || 0)
    if (!this.dragging && Math.abs(mx) < (this.o.threshold ?? 2) && Math.abs(my) < (this.o.threshold ?? 2)) return
    const px = this.x, py = this.y, pr = this.rotate, P = this.pointer, qx = P.x, qy = P.y
    P.x = e.clientX; P.y = e.clientY
    const o = this.o, k = 1 - (o.weight || 0), st = o.stretch || 0, b = this._b, sn = o.snap
    // without fling, snap acts while dragging; with it, only when live
    const live = sn != null && (sn.live || !o.fling)
    // lock: the first direction of the drag is the only one
    if (o.lock && !this.locked) { this.locked = Math.abs(mx) > Math.abs(my) ? 'x' : 'y'; this.on.lock?.call(this, this.locked) }
    if (this.axis === 'rotate') {
      // the angle keeps counting past a turn: each step adds its change, wrapped to ±180°
      const a = Math.atan2(e.clientY - s.cy, e.clientX - s.cx)
      let d = (a - this._a) * 180 / Math.PI
      d -= Math.round(d / 360) * 360
      this._a = a; s.ra = (s.ra || 0) + d
      this.rotate = edge(s.r + s.ra * k, b.rotate, st)
      if (live) this.rotate = snap1(sn.rotate ?? sn.values ?? sn, this.rotate)
    } else {
      const [a, bb, c, d] = this._inv
      let x = s.x + (a * mx + c * my) * k, y = s.y + (bb * mx + d * my) * k
      x = edge(x, b.x, st); y = edge(y, b.y, st)
      if (live) {
        if (sn.points) {
          // the closest point, if within the radius
          let best, dist = sn.radius ?? Infinity
          for (const p of sn.points) { const q = Math.hypot(p.x - x, p.y - y); if (q <= dist) { dist = q; best = p } }
          if (best) { x = best.x; y = best.y }
        } else { x = snap1(sn.x ?? sn.values ?? (sn.y == null ? sn : null), x); y = snap1(sn.y ?? sn.values ?? (sn.x == null ? sn : null), y) }
      }
      if (this.axis !== 'y' && this.locked !== 'y') this.x = x
      if (this.axis !== 'x' && this.locked !== 'x') this.y = y
    }

    this.dx = this.x - px; this.dy = this.y - py
    if (this.on.move?.call(this, e) === false) { this.x = px; this.y = py; this.rotate = pr; P.x = qx; P.y = qy; return }
    if (!this.dragging) {
      this.dragging = true
      // captured only once it drags: a plain click still reaches a link or button inside
      try { this._forced || this.handle.setPointerCapture(e.pointerId) } catch {}
      this.on.start?.call(this, e)
    }
  }
  // once a frame: the write, then on.drag (false puts the last written values back)
  _frame() {
    const w = this.w, r = this.axis === 'rotate', a = r ? this.rotate : this.x, b = this.y, la = this._la, lb = this._lb
    if (a === la && b === lb) return
    r ? w.rotate(a) : (w.x(a), w.y(b))
    if (this.dragging && this.on.drag?.call(this) === false && la !== undefined) {
      r ? w.rotate(this.rotate = la) : (w.x(this.x = la), w.y(this.y = lb))
      return
    }
    this._la = a; this._lb = b
  }
  // near a scroller's edge (margin px) it scrolls by floor(speed · 15 · (margin − distance) / margin) a frame; the element
  // moves by as much, so it stays under the pointer
  _edge(dt) {
    const es = this.o.edgeScroll, sp = es.speed ?? (+es || 1), mg = es.margin ?? 40, e = this._e
    if (!e || !this.dragging) return
    for (const c of this._sc) {
      const w = c === window, r = w ? { left: 0, top: 0, right: innerWidth, bottom: innerHeight } : c.getBoundingClientRect()
      const f = d => d < mg ? Math.floor(sp * 15 * (mg - Math.max(d, 0)) / mg * dt * 60) : 0
      const ax = this.axis !== 'y' ? f(r.right - e.clientX) - f(e.clientX - r.left) : 0, ay = this.axis !== 'x' ? f(r.bottom - e.clientY) - f(e.clientY - r.top) : 0
      if (!ax && !ay) continue
      const x0 = w ? scrollX : c.scrollLeft, y0 = w ? scrollY : c.scrollTop
      w ? scrollBy(ax, ay) : (c.scrollLeft += ax, c.scrollTop += ay)
      const gx = (w ? scrollX : c.scrollLeft) - x0, gy = (w ? scrollY : c.scrollTop) - y0
      if (!gx && !gy) continue
      // what it scrolled counts as a move of the pointer
      this._s.sx = (this._s.sx || 0) + gx; this._s.sy = (this._s.sy || 0) + gy
      this._move(e)
      return
    }
  }
  _fling({ decay = 1000, duration = { min: 0.5, max: 2 } }) {
    const t = this._tt ?? engine.time, keys = this._ax, b = this._b, sn = this.o.snap, el = this.el
    // the value now against the samples, over the time to the last frame
    const v = this._rv = { x: this._vx.v(t, this.x), y: this._vy.v(t, this.y), rotate: this._vr.v(t, this.rotate) }
    // the natural ends, for snap points (both axes at once)
    const lo = typeof duration === 'number' ? duration : duration.min ?? 0.2, hi = typeof duration === 'number' ? duration : duration.max ?? 10
    const Dn = Math.min(hi, Math.max(lo, Math.max(...keys.map(k => Math.abs(v[k]))) / decay))
    let pt
    if (sn && sn.points && !sn.live) {
      const nx = this.x + K * v.x * Dn, ny = this.y + K * v.y * Dn
      let dist = sn.radius ?? Infinity
      for (const p of sn.points) { const q = Math.hypot(p.x - nx, p.y - ny); if (q <= dist) { dist = q; pt = p } }
    }
    const vars = {}
    for (const k of keys) {
      const rule = sn == null || sn.live ? null : pt ? pt[k] : sn[k] ?? sn.values ?? (typeof sn === 'object' && !Array.isArray(sn) ? null : sn)
      vars[k] = { velocity: v[k], min: b[k][0], max: b[k][1], ...(rule != null && { land: typeof rule === 'number' && pt ? rule : n => snap1(rule, n) }) }
    }
    this.flinging = true
    let plan
    const f = this._fl = fling(el, { ...vars, decay, duration, over: 0.2 + (this.o.stretch || 0),
      onUpdate: () => { for (const x of plan) this[x.k] = x.v; this._la = keys[0] === 'rotate' ? this.rotate : this.x; this._lb = this.y; this.on.fling?.call(this) },
      onComplete: () => { this.flinging = false; this.on.rest?.call(this) } })
    // where it lands, known before anything renders
    plan = f._props.flingTo(0)
    this.landing = {}
    for (const x of plan) this.landing[x.k] = x.E
  }
  _end() {
    DOC.removeEventListener('pointermove', this._m)
    DOC.removeEventListener('pointerup', this._u)
    DOC.removeEventListener('pointercancel', this._u)
    this._job && this._job(); this._job = null
    if (this._wb) this._wb.hand = false
  }
  // cancel (the browser took the pointer, e.g. to scroll): no click and no fling
  _release(e, cancel) {
    this._end()
    const b = this._b, o = this.o, was = this.dragging, wb = this._wb, fl = was && !cancel && o.fling && !wb
    if (wb) { const t = this._tt ?? engine.time; wb.vx = this._vx.v(t, this.x); wb.vy = this._vy.v(t, this.y); this._wb = null }
    // the last move written now (the frame job is gone); then the fling from there, to a landing known now (snap and bounds
    // included), or else back inside the bounds
    if (fl) { this._frame(); this._fling(fl === true ? {} : fl) }
    else { for (const k of this._ax) this[k] = edge(this[k], b[k], 0); this._frame() }
    if (was) this._t = now()
    this.pressed = this.dragging = false
    this._cursor('idle')
    this.on.release?.call(this, e)
    if (was) { this._eat = true; this.on.end?.call(this, e) } else cancel || this.on.click?.call(this, e)
  }
}

// whether two elements overlap: at all, by more than n px each way, or by a share ('50%') of the smaller one's area
export function overlaps(a, b, t) {
  const A = toArray(a)[0].getBoundingClientRect(), B = toArray(b)[0].getBoundingClientRect()
  const w = Math.min(A.right, B.right) - Math.max(A.left, B.left), h = Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top)
  if (w < 0 || h < 0) return false
  if (typeof t === 'string') return w * h >= parseFloat(t) / 100 * Math.min(A.width * A.height, B.width * B.height)
  return t ? w > t && h > t : true
}

export function drag(targets, o = {}) {
  const ds = toArray(targets).map(el => new Drag(el, o))
  return ds.length === 1 ? ds[0] : ds
}
drag.get = el => all.get(toArray(el)[0])
// the core's kill(el) kills the drag on it too
killers.push(el => { const d = all.get(el); d && d.kill() })
