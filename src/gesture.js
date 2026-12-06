// mugitu/gesture: wheel, pointer, touch and scroll as one stream of deltas. Deltas add up per axis and are handed
// out once per engine frame (perFrame: false: once per event); every callback fires from that hand-out
import { killers } from './control.js'
import { engine, track } from './engine.js'
import { sampler } from './fling.js'

const all = new Set()
const sign = v => v < 0 ? -1 : 1
const rt = () => performance.now() / 1000 // velocity runs on the real clock: the engine's stops while it sleeps

export class Gesture {
  constructor(o) {
    this.o = o = { input: 'wheel touch pointer', threshold: 0, dragThreshold: 0, wheelScale: 1, scrollScale: 1, perFrame: true, restDelay: 0.25, ...o }
    this.on = o.on || {}
    const t = this.target = typeof o.target === 'string' ? document.querySelector(o.target) : o.target || window
    if (!t) throw new Error(`gesture: no element matches '${o.target}'`)
    this.dx = this.dy = this._px = this._py = 0
    this._sx = this._sy = 1 // the last sense of each axis; the first one counts as positive
    this.pressed = this.dragging = this.enabled = false
    this._lx = this._ly = 0
    this._s = [sampler(1), sampler(1)]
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
    const pt = /pointer/.test(inp), tc = /touch/.test(inp)
    if (pt || tc) {
      const mine = e => pt || e.pointerType !== 'mouse'
      const move = e => {
        // pressed: the document's listener only (the target's would see it again); free: the target's only
        if (this.pressed ? e.pointerId !== this._id || e.currentTarget !== document : !mine(e) || !this._ok(e)) return
        o.prevent && e.preventDefault()
        const cx = e.clientX, cy = e.clientY // (DOM getters: read once)
        let x = cx - this._lx, y = cy - this._ly
        this._lx = cx; this._ly = cy
        if (this.pressed) {
          if (o.lock && !this._lk && (x || y)) { this._lk = Math.abs(x) >= Math.abs(y) ? 'x' : 'y'; this._lkn = 1 }
          if (this._lk === 'x') y = 0; else if (this._lk === 'y') x = 0
          if (!this.dragging && Math.hypot(cx - this._ox, cy - this._oy) >= o.dragThreshold) this.dragging = true
        }
        this._m = 1; this._add(x, y)
      }
      h.push([t, 'pointerdown', e => {
        if (this.pressed || !mine(e) || !this._ok(e)) return
        this.pressed = true; this._id = e.pointerId; this._st = this._lk = this._z = this.dx = this.dy = 0
        this._lx = this._ox = e.clientX; this._ly = this._oy = e.clientY
        this._doc(1)
        this._call('press')
      }, opt], [t, 'pointermove', move, opt])
      // the document's listeners live only while pressed: an idle gesture costs nothing on the page's moves
      const up = e => {
        if (e.pointerId !== this._id) return
        if (this._p) { this._p = 0; this._flush() }
        this.pressed = false; this._doc()
        if (this.dragging) { this.dragging = false; this._call('end') }
        this._call('release')
      }
      // the move in the capture phase, as the reference does: a child that stops it does not stop the drag
      this._d = [['pointermove', move, { ...opt, capture: true }], ['pointerup', up, opt], ['pointercancel', up, opt]]
      for (const [type, n] of [['click', 'click'], ['pointerenter', 'enter'], ['pointerleave', 'leave']]) h.push([t, type, e => this._ok(e) && this._call(n), opt])
    }
    all.add(this)
    track({ revert: () => this.kill() })
    this.enable()
  }

  // px per second, from the samples of the moves; 0 half a second after the last movement, as measured
  get vx() { return this._v(0) }
  get vy() { return this._v(1) }
  _v(i) { const now = rt(); return now - (this._mt ?? -1) > 0.5 ? 0 : this._s[i].v(now) }

  _doc(on) { if (this._d) for (const [type, fn, opt] of this._d) document[on ? 'addEventListener' : 'removeEventListener'](type, fn, opt) }

  _pos() { const t = this.target; return t === window ? [scrollX, scrollY] : [t.scrollLeft, t.scrollTop] }

  _ok(e) {
    const { ignore, filter } = this.o
    if (ignore && (typeof ignore === 'string' ? e.target.closest?.(ignore) : [].concat(ignore).some(el => el.contains(e.target)))) return false
    return !filter || filter(e, /^pointer/.test(e.type)) !== false
  }

  _add(x, y) {
    if (this._z) this._z = this.dx = this.dy = 0 // a change shows its deltas until the next event
    this.dx += x; this.dy += y; this._px += x; this._py += y
    this._t = engine.time; this._mt = rt(); this._r = !!this.on.rest
    if (this.o.perFrame) this._p = 1
    else this._flush()
    if (this._p || this._r) this._job ||= engine.add(this._tick ||= () => this._frame(), 'read')
  }

  _call(n) { const f = this.on[n]; f && !this._dead && f(this) }

  // the measured order: change, then per axis its sense, changeX/Y and turnX/Y, then wheel; a change resets the deltas
  _flush() {
    const { dx, dy } = this, t = this.o.threshold, now = rt()
    this._s[0].add(this._px, now); this._s[1].add(this._py, now) // sampled when handed out, as the reference does
    const ch = (dx || dy) && (Math.abs(dx) >= t || Math.abs(dy) >= t)
    if (ch) {
      this._call('change')
      if (dx) { this._call(dx < 0 ? 'left' : 'right'); this._call('changeX'); if (sign(dx) !== this._sx) { this._sx = sign(dx); this._call('turnX') } }
      if (dy) { this._call(dy < 0 ? 'up' : 'down'); this._call('changeY'); if (sign(dy) !== this._sy) { this._sy = sign(dy); this._call('turnY') } }
    }
    if (this._m) {
      this._m = 0; this._call('move')
      if (this.dragging) {
        if (!this._st) { this._st = 1; this._call('start') }
        this._call('drag')
        if (this._lkn) { this._lkn = 0; this._call('lock') }
      }
    }
    if (this._w) { this._w = 0; this._call('wheel') }
    if (ch) this._z = 1
  }

  // once per engine frame while there is something to do: the pending flush and the rest timer
  _frame() {
    if (this._p) { this._p = 0; this._flush() }
    if (this._dead) return
    if (this._r && engine.time - this._t >= this.o.restDelay) { this._r = 0; this._call('rest') }
    if (!this._p && !this._r && this._job) { this._job(); this._job = 0 } // (a callback may have disabled it)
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
    this._doc()
    this._p = this._r = 0
    this._job && this._job(); this._job = 0
    return this
  }

  kill() { this.disable(); this._dead = true; all.delete(this) }
}

export const gesture = o => new Gesture(o)

killers.push(el => { for (const g of all) g.target === el && g.kill() })
