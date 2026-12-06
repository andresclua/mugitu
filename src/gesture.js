// mugitu/gesture: wheel, pointer, touch and scroll as one stream of deltas. Deltas add up per axis and are handed
// out once per engine frame (perFrame: false: once per event); every callback fires from that hand-out
import { killers } from './control.js'
import { engine, track } from './engine.js'
import { sampler } from './fling.js'

const all = new Set()
const sign = v => v < 0 ? -1 : 1

export class Gesture {
  constructor(o) {
    this.o = o = { input: 'wheel touch pointer', threshold: 0, dragThreshold: 0, wheelScale: 1, scrollScale: 1, perFrame: true, restDelay: 0.25, ...o }
    this.on = o.on || {}
    const t = this.target = typeof o.target === 'string' ? document.querySelector(o.target) : o.target || window
    this.dx = this.dy = this.vx = this.vy = this._px = this._py = 0
    this._sx = this._sy = 1 // the last sense of each axis; the first one counts as positive
    this.pressed = this.dragging = this.enabled = false
    this._s = [sampler(), sampler()]
    const opt = { passive: !o.prevent }, h = this._h = [], inp = o.input
    if (/wheel/.test(inp)) h.push([t, 'wheel', e => {
      if (!this._ok(e)) return
      o.prevent && e.preventDefault()
      const k = (e.deltaMode === 1 ? 22 : e.deltaMode === 2 ? innerHeight : 1) * o.wheelScale
      this._w = 1; this._add(e.deltaX * k, e.deltaY * k)
    }, opt])
    if (/scroll/.test(inp)) h.push([t, 'scroll', () => {
      const [x, y] = this._pos()
      this._add((x - this._x) * o.scrollScale, (y - this._y) * o.scrollScale); this._x = x; this._y = y
    }, opt])
    all.add(this)
    track({ revert: () => this.kill() })
    this.enable()
  }

  _pos() { const t = this.target; return t === window ? [scrollX, scrollY] : [t.scrollLeft, t.scrollTop] }

  _ok(e) {
    const { ignore, filter } = this.o
    if (ignore && (typeof ignore === 'string' ? e.target.closest?.(ignore) : [].concat(ignore).some(el => el.contains(e.target)))) return false
    return !filter || filter(e, /^pointer/.test(e.type)) !== false
  }

  _add(x, y) {
    this.dx += x; this.dy += y; this._px += x; this._py += y
    this._t = engine.time; this._r = 1
    if (this.o.perFrame) this._p = 1
    else this._flush()
    this._job ||= engine.add(this._tick ||= () => this._frame(), 'read')
  }

  _call(n) { const f = this.on[n]; f && !this._dead && f(this) }

  // the measured order: change, then per axis its sense, changeX/Y and turnX/Y, then wheel; a change resets the deltas
  _flush() {
    const { dx, dy } = this, t = this.o.threshold
    const ch = (dx || dy) && (Math.abs(dx) >= t || Math.abs(dy) >= t)
    if (ch) {
      this._call('change')
      if (dx) { this._call(dx < 0 ? 'left' : 'right'); this._call('changeX'); if (sign(dx) !== this._sx) { this._sx = sign(dx); this._call('turnX') } }
      if (dy) { this._call(dy < 0 ? 'up' : 'down'); this._call('changeY'); if (sign(dy) !== this._sy) { this._sy = sign(dy); this._call('turnY') } }
    }
    if (this._w) { this._w = 0; this._call('wheel') }
    if (ch) this.dx = this.dy = 0
  }

  // once per engine frame while there is something to do: the pending flush, the velocity and the rest timer
  _frame() {
    if (this._p) { this._p = 0; this._flush() }
    const [a, b] = this._s, now = engine.time
    a.add(this._px, now); b.add(this._py, now)
    this.vx = a.v(now); this.vy = b.v(now)
    if (this._r && now - this._t >= this.o.restDelay) { this._r = 0; this._call('rest') }
    if (!this._p && !this._r && !this.vx && !this.vy && !this.pressed) { this._job(); this._job = 0 }
  }

  enable() {
    if (this.enabled || this._dead) return this
    this.enabled = true
    ;[this._x, this._y] = this._pos()
    for (const [el, type, fn, opt] of this._h) el.addEventListener(type, fn, opt)
    return this
  }

  disable() {
    if (!this.enabled) return this
    this.enabled = this.pressed = this.dragging = false
    for (const [el, type, fn, opt] of this._h) el.removeEventListener(type, fn, opt)
    this._p = this._r = 0
    this._job && this._job(); this._job = 0
    return this
  }

  kill() { this.disable(); this._dead = true; all.delete(this) }
}

export const gesture = o => new Gesture(o)

killers.push(el => { for (const g of all) g.target === el && g.kill() })
