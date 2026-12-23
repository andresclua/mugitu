import { Animation, isSilent } from './animation.js'
import { createTween } from './tween.js'
import { optionHandler, requireModule } from './plugins.js'

// zero-length child that runs a function when the playhead crosses it, both ways
class Call extends Animation {
  constructor(fn) { super({}); this._fn = fn }
  _render(s, _t, _f, prev) { if (s !== prev && !isSilent()) this._fn() }
}

const R = x => Math.round(x * 1e8) / 1e8
const NUM = /^-?\d*\.?\d+$/
// a sequence child's own timeScale: last (parent local, own elapsed) pair it was rendered at, so a change
// mid-flight scales what's ahead without jumping what already played. Kept off Animation's own shape.
const V = new WeakMap()

export class Sequence extends Animation {
  constructor(vars = {}) {
    super(vars)
    this.children = []
    this.labels = {}
    this._pauses = []
    this._stopAt = null
    this._last = null
    this._lastLocal = 0
    this._defaults = vars.defaults
    this._ctx = { defaults: vars.defaults, inSequence: true }
    if (vars.scroll) { const h = optionHandler('scroll'); h ? h(this, vars.scroll) : requireModule('scroll') }
    if (!this._paused) this._activate()
  }

  _end() {
    let d = 0
    for (const c of this.children) d = Math.max(d, c._start + (c._ts > 0 ? c.totalDuration / c._ts : c.totalDuration))
    return R(d)
  }

  _time(pos) {
    if (typeof pos === 'number') return pos
    const end = this._end(), last = this._last, labels = this.labels
    if (pos == null) return end
    const s = String(pos).trim()
    if (s in labels) return labels[s]
    if (NUM.test(s)) return +s
    // ref: the previous child's duration, to turn "<25%" into seconds; only '<' / '>' accept a percentage
    const off = (x, ref) => {
      if (!x) return 0
      const m = /^(\+=|-=)?(-?\d*\.?\d+)(%)?$/.exec(x)
      if (!m) throw new Error(`Bad position: ${pos}`)
      if (m[3] && ref == null) throw new Error(`Bad position: ${pos} (percentages need a previous child)`)
      const n = m[3] ? +m[2] / 100 * ref : +m[2]
      return m[1] === '-=' ? -n : n
    }
    if (s[0] === '<' || s[0] === '>') {
      const base = !last ? end : s[0] === '<' ? last._start : last._start + last.totalDuration
      return base + off(s.slice(1), last && last.totalDuration)
    }
    if (s.startsWith('+=') || s.startsWith('-=')) return end + off(s)
    // "label+=1" / "label-=1"; a label that does not exist is created at the end
    const m = /^(.*?)(\+=|-=)(\d*\.?\d+)$/.exec(s)
    const name = m ? m[1] : s
    if (!(name in labels)) labels[name] = end
    return labels[name] + (m ? off(m[2] + m[3]) : 0)
  }

  add(child, pos) {
    if (child == null || child === false) return this
    if (typeof child === 'function') return this.call(child, pos)
    child._start = R(this._time(pos) + (child._delay || 0))
    child._parent = this
    child._root = false
    this.children = this.children.concat(child).sort((a, b) => a._start - b._start)
    this._last = child
    this._dur = this._end()
    return this
  }

  tweenTo(t, v, pos) { return this.add(createTween(t, v, 'to', this._ctx), pos) }
  tweenFrom(t, v, pos) { return this.add(createTween(t, v, 'from', this._ctx), pos) }
  tweenFromTo(t, v, pos) { return this.add(createTween(t, v, 'fromTo', this._ctx), pos) }
  set(t, v, pos) { return this.add(createTween(t, { ...v, duration: 0, immediateRender: false }, 'to', this._ctx), pos) }
  call(fn, pos) { return this.add(new Call(fn), pos) }

  label(name, pos) { this.labels[name] = R(this._time(pos)); return this }
  addPause(pos) { this._pauses.push(this._time(pos)); return this }
  removePause(pos) { const t = this._time(pos); this._pauses = this._pauses.filter(p => p !== t); return this }
  removeLabel(name) { delete this.labels[name]; return this }
  remove(child) {
    if (typeof child === 'string') return this.removeLabel(child)
    const i = this.children.indexOf(child)
    // copy on write: a render loop going over the old array is not disturbed
    if (i >= 0) { this.children = this.children.filter(c => c !== child); child._parent = null }
    if (this._last === child) this._last = null
    this._dur = this._end()
    return this
  }
  clear() {
    for (const c of this.children) c._parent = null
    this.children = []; this.labels = {}; this._pauses = []; this._last = null; this._dur = 0
    return this
  }

  _at(p) { return typeof p === 'string' && p in this.labels ? this.labels[p] : this._time(p) }
  seek(p) { return super.seek(this._at(p)) }
  playTo(to, { from } = {}) {
    if (from != null) this.seek(from)
    const t = this._at(to)
    this._stopAt = t
    return t < this._tTime ? this.reverse() : this.play()
  }

  _sorted() { return Object.entries(this.labels).sort((a, b) => a[1] - b[1]) }
  get currentLabel() {
    let cur
    for (const [k, v] of this._sorted()) if (v <= this.time + 1e-9) cur = k
    return cur
  }
  nextLabel() { const t = this.time; const l = this._sorted().find(([, v]) => v > t + 1e-9); return l && l[0] }
  prevLabel() {
    const c = this.currentLabel, ct = c != null ? this.labels[c] : this.time
    const l = this._sorted().filter(([, v]) => v < ct - 1e-9).pop()
    return l && l[0]
  }

  // pauses and playTo targets are in local time: they stop the playhead on every loop
  _limit(from, to) {
    const stops = this._stopAt != null ? [...this._pauses, this._stopAt] : this._pauses
    if (!stops.length) return null
    const d = this._dur, len = d + this._repeatDelay, yo = this._yoyo
    const lo = Math.min(from, to), hi = Math.max(from, to)
    const i0 = this._repeat && len ? Math.floor(lo / len) : 0
    const i1 = this._repeat && len ? Math.min(Math.floor(hi / len), this._repeat < 0 ? Infinity : this._repeat) : 0
    let hit = null, hitStop = false
    for (let it = i0; it <= i1; it++)
      for (const p of stops) {
        const pt = it * len + (yo && it % 2 ? d - p : p)
        const crossed = to > from ? pt > from && pt <= to : pt < from && pt >= to
        if (crossed && (hit == null || Math.abs(pt - from) < Math.abs(hit - from))) { hit = pt; hitStop = p === this._stopAt }
      }
    if (hitStop) this._stopAt = null
    return hit
  }

  _render(local, _t, force) {
    const kids = this.children, fwd = local >= this._lastLocal
    this._lastLocal = local
    for (let n = 0; n < kids.length; n++) {
      const c = kids[fwd ? n : kids.length - 1 - n]
      if (c._parent !== this) continue // removed while this frame was rendering
      let raw = local - c._start
      if (raw < 0 && raw > -1e-8) raw = 0 // summed frame times land a hair short of a child's start
      // a child not reached yet and never started stays untouched (its start is read when it begins)
      if (raw < 0 && !c._tTime && !c._zs) continue
      let ct = raw
      if (c._ts !== 1) {
        const v = V.get(c)
        ct = v ? v.clock + (raw - v.at) * c._ts : raw * c._ts
        V.set(c, { at: raw, clock: ct })
      } else if (V.has(c)) V.set(c, { at: raw, clock: raw }) // stay fresh for a later timeScale change
      c._setTotal(ct, force)
    }
  }
}

export const sequence = vars => new Sequence(vars)
