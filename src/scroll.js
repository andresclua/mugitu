// mugitu/scroll: zones that tie animations to the scroll position.
// Positions are measured only on refresh; a scroll event only queues one read per frame and scroller.
import { engine, track } from './engine.js'
import { registerOption } from './plugins.js'
import { toArray } from './targets.js'
import { getEasing } from './easing.js'

const scrollers = new Map()
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x

// one passive listener and one queued read per scroller, shared by all its zones
function scrollerState(sc) {
  let s = scrollers.get(sc)
  if (s) return s
  s = { sc, win: sc === window, zones: [], x: 0, y: 0, h: null }
  readPos(s)
  s.h = [now(), s.x, s.y, now(), s.x, s.y]
  s.read = () => {
    s.queued = false
    const px = s.x, py = s.y
    readPos(s)
    const h = s.h, t = now()
    // velocity window: the older sample moves up once the newer one is 50 ms old
    if (t - h[3] > 50) { h[0] = h[3]; h[1] = h[4]; h[2] = h[5]; h[3] = t; h[4] = s.x; h[5] = s.y }
    s.t = t
    const zs = s.zones, n = zs.length // copy-on-write: a zone may kill itself here
    // scrolling back, the last zone goes first: an earlier zone's state wins, as on the way down
    if (s.y < py || s.x < px) for (let i = n; i--;) zs[i]._update(zs[i]._x ? s.x : s.y)
    else for (let i = 0; i < n; i++) zs[i]._update(zs[i]._x ? s.x : s.y)
    return false
  }
  s.onScroll = () => { if (!s.queued) { s.queued = true; engine.add(s.read, 'read') } }
  sc.addEventListener('scroll', s.onScroll, { passive: true })
  scrollers.set(sc, s)
  return s
}
function readPos(s) { if (s.win) { s.x = scrollX; s.y = scrollY } else { s.x = s.sc.scrollLeft; s.y = s.sc.scrollTop } }
const now = () => performance.now()

// one edge inside a box of `size` px: 'top' 'center' 'bottom' 'left' 'right' 'NN%' px, plus '+=n' / '-=n' (px or %)
const WORDS = { top: 0, left: 0, center: 0.5, bottom: 1, right: 1 }
const val = (x, size) => { x = String(x).trim(); return x.endsWith('%') ? parseFloat(x) / 100 * size : parseFloat(x) || 0 }
export function edge(v, size) {
  if (typeof v === 'number') return v
  const i = v.search(/[+-]=/), base = (i < 0 ? v : v.slice(0, i)).trim()
  const at = base in WORDS ? WORDS[base] * size : val(base, size)
  return i < 0 ? at : at + (v[i] === '-' ? -1 : 1) * val(v.slice(i + 2), size)
}

// from / to → { element, screen, clamp? } | { distance } | { abs: px } | function (resolved on refresh)
const DEF = [{ element: 'bottom', screen: 'top' }, { element: 'top', screen: 'bottom' }]
export function parseSpec(v, isFrom) {
  const d = DEF[+!!isFrom]
  if (v == null) return { ...d }
  if (typeof v === 'function') return v
  if (typeof v === 'number') return { abs: v }
  if (typeof v === 'object') {
    const o = { element: v.element ?? d.element, screen: v.screen ?? d.screen }
    if (v.clamp) o.clamp = true
    return o
  }
  const s = v.trim(), c = /^clamp\((.*)\)$/.exec(s)
  if (c) return { ...parseSpec(c[1], isFrom), clamp: true }
  if (/^[+-]=/.test(s)) return { distance: edge(s.slice(2), 0) * (s[0] === '-' ? -1 : 1) }
  const [element, screen = d.screen] = s.split(/\s+/)
  return { element, screen }
}

// what the four moments do to the animation
const ACTIONS = {
  play: a => a.play(),
  pause: a => a.pause(),
  resume: a => a.resume(),
  reverse: a => a.reverse(),
  restart: a => a.restart(),
  reset: a => { a.pause(); a._reversed = false; a.seek(0) },
  complete: a => { a.pause(); a.seek(a.totalDuration) }
}
// [state before, state now] → moments, in order (0 before the zone, 1 inside, 2 after)
const MOMENTS = [[null, ['enter'], ['enter', 'leave']], [['leaveBack'], null, ['leave']], [['enterBack', 'leaveBack'], ['enterBack'], null]]

export class Zone {
  constructor(vars, anim) {
    this.vars = vars
    this.animation = anim || null
    this.el = toArray(vars.el)[0] || null
    this._toEl = vars.toEl ? toArray(vars.toEl)[0] : null
    this._x = vars.axis === 'x'
    this._from = parseSpec(vars.from, true)
    this._to = parseSpec(vars.to, false)
    this._on = vars.on || (vars.attached ? {} : { enter: 'play' })
    const tc = vars.toggleClass
    this._tc = !tc ? null : typeof tc === 'string' ? { targets: [this.el], className: tc } : { targets: toArray(tc.targets), className: tc.className }
    this.progress = 0
    this.direction = 1
    this.isActive = false
    this.start = 0
    this.end = 0
    this._state = 0
    this._pos = 0
    this._off = false
    this._s = scrollerState(vars.scroller ? toArray(vars.scroller)[0] : window)
    if (anim) anim.pause()
    this._begin()
    // a sequence gets its children after this: draw its start state once they exist
    if (anim && anim.children) queueMicrotask(() => this._update(this._cur(), true))
    track(this)
  }

  get velocity() {
    const s = this._s, h = s.h, i = this._x ? 1 : 2
    const dt = ((s.t || h[3]) - h[0]) / 1000
    return dt > 0 ? ((this._x ? s.x : s.y) - h[i]) / dt : 0
  }

  _cur() { return this._x ? this._s.x : this._s.y }

  // join the scroller as a fresh zone: measure, then catch up with where the scroll already is
  _begin() {
    this._s.zones = [...this._s.zones, this]
    this.progress = 0; this._state = 0; this.isActive = false
    this.refresh()
    this._pos = this._cur()
    this._update(this._pos, true)
  }

  refresh() {
    const s = this._s, x = this._x, sc = s.sc, win = s.win
    const view = win ? (x ? innerWidth : innerHeight) : (x ? sc.clientWidth : sc.clientHeight)
    const de = document.documentElement
    const max = win ? (x ? de.scrollWidth : de.scrollHeight) - view : (x ? sc.scrollWidth : sc.scrollHeight) - view
    const scroll = win ? (x ? scrollX : scrollY) : (x ? sc.scrollLeft : sc.scrollTop)
    const base = win ? 0 : (x ? sc.getBoundingClientRect().left + sc.clientLeft : sc.getBoundingClientRect().top + sc.clientTop)
    const at = (spec, el, isFrom) => {
      if (typeof spec === 'function') spec = parseSpec(spec(this), isFrom)
      if (spec.abs != null) return spec.abs
      const r = el.getBoundingClientRect()
      const v = (x ? r.left : r.top) - base + scroll + edge(spec.element, x ? r.width : r.height) - edge(spec.screen, view)
      return spec.clamp ? Math.min(Math.max(v, 0), max) : v
    }
    this.start = at(this._from, this.el, true)
    const to = this._to
    this.end = to.distance != null ? this.start + to.distance : at(to, this._toEl || this.el, false)
  }

  _update(pos, force) {
    const p = clamp01((pos - this.start) / (this.end - this.start || 1)), prev = this.progress
    if (p === prev && !force) return
    if (pos !== this._pos) this.direction = pos > this._pos ? 1 : -1
    this._pos = pos
    this.progress = p
    const a = this.animation, vars = this.vars
    if (a && vars.attached) this._follow(p, force)
    if (p === prev) return
    const on = this._on, was = this._state, st = p <= 0 ? 0 : p >= 1 ? 2 : 1, active = st === 1
    const toggled = active !== this.isActive
    this._state = st
    this.isActive = active
    call(on.update, this)
    if (toggled) {
      const tc = this._tc
      if (tc) for (const t of tc.targets) t.classList.toggle(tc.className, active)
      call(on.toggle, this)
    }
    const ms = MOMENTS[was][st]
    if (!ms) return
    for (const m of ms) call(on[m], this)
    // only the last moment's action applies, like a jump straight to where the scroll is
    const last = ms[ms.length - 1], act = on[last]
    if (a && typeof act === 'string' && ACTIONS[act]) ACTIONS[act](a)
    if (last === 'leave') {
      if (a && vars.fastEnd && Math.abs(this.velocity) > 2500) { a.pause(); a.seek(a.reversed ? 0 : a.totalDuration) }
      if (vars.once) this.kill()
    }
  }

  // attached: the animation's progress follows the zone's, at once or catching up in `friction` seconds
  _follow(p, force) {
    const a = this.animation, f = this.vars.friction
    if (!f || force) { this._stop(); return drive(a, p * a.totalDuration, force) }
    this._f0 = a.totalProgress; this._goal = p; this._t0 = engine.time
    this._fj ||= engine.add(() => {
      const e = (engine.time - this._t0) / f, done = e >= 1
      drive(a, (done ? this._goal : this._f0 + (this._goal - this._f0) * getEasing('outExpo')(e)) * a.totalDuration)
      if (done) { this._fj = null; return false }
    })
  }
  _stop() { this._fj && this._fj(); this._fj = null }

  disable() {
    if (this._off) return
    this._off = true
    this._leave()
  }
  enable() {
    if (!this._off) return
    this._off = false
    this._begin()
  }
  _leave() {
    const s = this._s
    s.zones = s.zones.filter(z => z !== this)
    if (!s.zones.length && !this._off) { s.sc.removeEventListener('scroll', s.onScroll); scrollers.delete(s.sc) }
  }
  kill() { this._off = false; this._leave(); this._off = true; this._stop() }
  revert() {
    this.kill()
    const tc = this._tc
    if (tc) for (const t of tc.targets) t.classList.remove(tc.className)
  }
}
const call = (f, z) => { typeof f === 'function' && f(z) }
const drive = (a, t, force) => { a._clock = a._delay + t; a._setTotal(t, force) }

export const scrollZone = vars => new Zone(vars)

registerOption('scroll', (anim, vars) => { anim._zone = new Zone(vars, anim) })
