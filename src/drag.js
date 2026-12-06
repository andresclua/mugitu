// mugitu/drag: dragging with pointer events. The pointer's move is turned into the parent's own coordinates (rotated or
// scaled parents too) and written in the engine's frame, never in the event
import { globalMatrix } from './matrix.js'
import { setter, read, killers } from './control.js'
import { engine } from './engine.js'
import { toArray } from './targets.js'

const all = new WeakMap()
let z = 1000
const DOC = typeof document !== 'undefined' ? document : null

class Drag {
  constructor(el, o) {
    this.el = el; this.o = o; this.on = o.on || {}
    this.axis = o.axis || 'xy'
    this.handle = (o.handle && (typeof o.handle === 'string' ? el.querySelector(o.handle) : o.handle)) || el
    const keys = this.axis === 'rotate' ? ['rotate'] : ['x', 'y']
    this.w = Object.fromEntries(keys.map(k => [k, setter(el, k)]))
    this.x = +read(el, 'x') || 0; this.y = +read(el, 'y') || 0; this.rotate = +read(el, 'rotate') || 0
    this.dx = this.dy = 0
    this.pointer = { x: 0, y: 0 }
    this.dragging = this.pressed = false
    this._p = e => this._press(e); this._m = e => this._move(e); this._u = e => this._release(e)
    // after a drag, the click that follows is stopped before it reaches anything inside
    this._c = e => { if (this._eat) { this._eat = false; e.stopPropagation(); e.preventDefault() } }
    all.set(el, this)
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
    this.enabled = true
    return this
  }
  disable() {
    const h = this.handle
    h.removeEventListener('pointerdown', this._p)
    h.removeEventListener('click', this._c, true)
    this._end()
    h.style.touchAction = h.style.cursor = ''
    this.enabled = false
    return this
  }
  kill() { this.disable(); all.delete(this.el) }

  _press(e) {
    if (e.button || this.pressed) return
    this.pressed = true; this._eat = false
    const el = this.el, P = globalMatrix(el.parentElement), det = P.a * P.d - P.b * P.c
    // page → the parent's coordinates (only the linear part: a move has no offset)
    this._inv = [P.d / det, -P.b / det, -P.c / det, P.a / det]
    this._s = { px: e.clientX, py: e.clientY, x: this.x, y: this.y, r: this.rotate }
    if (this.axis === 'rotate') {
      const b = el.getBoundingClientRect()
      this._s.cx = b.left + b.width / 2; this._s.cy = b.top + b.height / 2
      this._a = Math.atan2(e.clientY - this._s.cy, e.clientX - this._s.cx)
    }
    this.pointer = { x: e.clientX, y: e.clientY }
    try { this.handle.setPointerCapture(e.pointerId) } catch {}
    DOC.addEventListener('pointermove', this._m)
    DOC.addEventListener('pointerup', this._u)
    DOC.addEventListener('pointercancel', this._u)
    this._cursor('active')
    if (this.o.raise !== false) el.style.zIndex = z++
    this._job = engine.add(() => this._frame(), 'read')
    this.on.press?.call(this, e)
  }
  _move(e) {
    const s = this._s, mx = e.clientX - s.px, my = e.clientY - s.py
    if (!this.dragging && Math.abs(mx) < (this.o.threshold ?? 2) && Math.abs(my) < (this.o.threshold ?? 2)) return
    const prev = [this.x, this.y, this.rotate, this.pointer]
    this.pointer = { x: e.clientX, y: e.clientY }
    if (this.axis === 'rotate') {
      // the angle keeps counting past a turn: each step adds its change, wrapped to ±180°
      const a = Math.atan2(e.clientY - s.cy, e.clientX - s.cx)
      let d = (a - this._a) * 180 / Math.PI
      d -= Math.round(d / 360) * 360
      this._a = a; this.rotate += d
    } else {
      const [a, b, c, d] = this._inv
      const lx = a * mx + c * my, ly = b * mx + d * my
      if (this.axis !== 'y') this.x = s.x + lx
      if (this.axis !== 'x') this.y = s.y + ly
    }
    this.dx = this.x - prev[0]; this.dy = this.y - prev[1]
    if (this.on.move?.call(this, e) === false) { [this.x, this.y, this.rotate, this.pointer] = prev; return }
    if (!this.dragging) { this.dragging = true; this.on.start?.call(this, e) }
  }
  // once a frame: the write, then on.drag (false puts the last written values back)
  _frame() {
    const w = this.w, k = Object.keys(w), v = k.map(x => this[x]), last = this._last
    if (last && v.every((x, i) => x === last[i])) return
    k.forEach((x, i) => w[x](v[i]))
    if (this.dragging && this.on.drag?.call(this) === false && last) { k.forEach((x, i) => { this[x] = last[i]; w[x](last[i]) }); return }
    this._last = v
  }
  _end() {
    DOC.removeEventListener('pointermove', this._m)
    DOC.removeEventListener('pointerup', this._u)
    DOC.removeEventListener('pointercancel', this._u)
    this._job && this._job(); this._job = null
  }
  _release(e) {
    this._end()
    // the last move is written now (the frame job is gone)
    this._frame()
    const was = this.dragging
    this.pressed = this.dragging = false
    this._cursor('idle')
    this.on.release?.call(this, e)
    if (was) { this._eat = true; this.on.end?.call(this, e) } else this.on.click?.call(this, e)
  }
}

export function drag(targets, o = {}) {
  const ds = toArray(targets).map(el => new Drag(el, o))
  return ds.length === 1 ? ds[0] : ds
}
drag.get = el => all.get(toArray(el)[0])
// the core's kill(el) kills the drag on it too
killers.push(el => { const d = all.get(el); d && d.kill() })
