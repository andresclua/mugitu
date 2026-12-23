// mugitu/scroll: zones that tie animations to the scroll position.
// Positions are measured only on refresh; a scroll event only queues one read per frame and scroller.
import { engine, track } from './engine.js'
import { registerOption, optionHandler, requireModule } from './plugins.js'
import { toArray } from './targets.js'
import { getEasing } from './easing.js'
import { wait } from './control.js'
import { tweenTo } from './tween.js'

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
  s.onScroll = () => { lastScroll = now(); if (!s.queued) { s.queued = true; engine.add(s.read, 'read') } }
  sc.addEventListener('scroll', s.onScroll, { passive: true })
  scrollers.set(sc, s)
  // the content too: it can grow while the scroller (or a 100% html/body) keeps its size
  s.watched = s.win ? [document.documentElement, document.body, ...document.body.children] : [sc, ...sc.children]
  s.watched.forEach(watch)
  return s
}

// ---- refresh: on resize (not height-only on touch screens), on size changes of the page or a scroller, or by hand ----
const refreshFns = []
let ro = null, size = null, refreshQueued = false, viewH = 0, lastScroll = 0
// the window's height is a 100vh box's: the URL bar showing or hiding changes innerHeight
// but never 100vh, so a refresh after it measures every '% of the screen' where it was
const measureVh = () => { const d = document.createElement('div'); d.style.height = '100vh'; document.body.append(d); viewH = d.offsetHeight; d.remove() } // gone before anything sees it
const sizes = new WeakMap()
const box = el => { const r = el.getBoundingClientRect(); return r.width + ',' + r.height }
function watch(el) {
  if (!ro) {
    size = [innerWidth, innerHeight]
    measureVh()
    ro = typeof ResizeObserver === 'function' && new ResizeObserver(es => {
      // compared with the last size seen: the first report of an element is not a change.
      // a `position: fixed` element (an overlay or a modal's backdrop hanging off the body) never
      // changes the page's own scrollable size, but it resizes with the viewport, so on iOS it would
      // otherwise fire a refresh on every pixel the address bar shows or hides
      let changed = false
      for (const { target } of es) {
        if (getComputedStyle(target).position === 'fixed') continue
        const b = box(target); if (b !== sizes.get(target)) { sizes.set(target, b); changed = true }
      }
      changed && queueRefresh()
    })
    addEventListener('resize', () => {
      const [w, h] = size
      size = [innerWidth, innerHeight]
      if (w === innerWidth && h !== innerHeight && matchMedia('(pointer: coarse)').matches) return // the URL bar
      queueRefresh()
    })
  }
  sizes.set(el, box(el))
  ro && ro.observe(el)
}
function queueRefresh() {
  if (refreshQueued) return
  refreshQueued = true
  // measuring again under a scroll in motion moves what the finger is dragging, and any scrollTo
  // it needs cuts the gesture's momentum: wait until the scroll has been still for 200ms
  // (ponytail: a finger resting on the screen counts as still; track touchstart/touchend if that bites)
  engine.add(() => now() - lastScroll < 200 || (refresh(), false), 'read')
}
function refresh() {
  refreshQueued = false
  measureVh()
  for (const s of scrollers.values()) { readPos(s); for (const z of s.zones) z.refresh() }
  for (const f of refreshFns.slice()) f()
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
  if (/^[+-]=/.test(s)) return { distance: s.slice(2), sign: s[0] === '-' ? -1 : 1 } // px, or % of the screen (on refresh)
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
    if (vars.pin && !optionHandler('pin')) requireModule('pin')
    if (vars.snap != null && !optionHandler('snap')) requireModule('snap')
    if (vars.markers && !optionHandler('markers')) requireModule('markers')
    this.vars = vars
    this.animation = anim || null
    this.el = toArray(vars.el)[0] || null
    this._toEl = vars.toEl ? toArray(vars.toEl)[0] : null
    this._x = vars.axis === 'x'
    this._from = parseSpec(vars.from ?? (vars.pin ? 'top top' : undefined), true)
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
    this._pin = null
    this._snap = vars.snap != null ? optionHandler('snap')(this, vars.snap) : null
    this._sc = vars.scroller ? toArray(vars.scroller)[0] : window
    if (anim) anim.pause()
    this._begin()
    // a sequence gets its children after this: draw its start state once they exist
    if (anim && anim.children) queueMicrotask(() => this._update(this._cur(), true))
    track(this)
  }

  get velocity() {
    const s = this._s, h = s.h, i = this._x ? 1 : 2
    if (now() - (s.t || 0) > 50) return 0 // still
    const dt = ((s.t || h[3]) - h[0]) / 1000
    return dt > 0 ? ((this._x ? s.x : s.y) - h[i]) / dt : 0
  }

  _cur() { return this._x ? this._s.x : this._s.y }

  // join the scroller as a fresh zone: measure, then catch up with where the scroll already is
  _begin() {
    const s = this._s = scrollerState(this._sc) // again: a killed neighbour may have dropped the old one
    if (this.vars.pin && !this._pin) this._pin = optionHandler('pin')(this, this.vars)
    this.progress = 0; this._state = 0; this.isActive = false
    this._ready = false
    this.refresh()
    this._ready = true
    s.zones = [...s.zones, this] // only once measured: a throw above leaves nothing behind
    this._pos = this._cur()
    this._update(this._pos, true)
  }

  refresh() {
    if (this._off) return
    // the zone's own pin, and the pin it sits inside (inPin), go back in place while measuring
    const pin = this._pin, h = this.vars.inPin && optionHandler('pin'), ip = h && h.pins.get(toArray(this.vars.inPin)[0])
    const sc = this._s.sc, win = this._s.win, keep = (pin || ip) && [metrics(sc, true)[2], metrics(sc, false)[2]] // unpinning shortens the page: the scroll may clamp
    // undoing a pin to measure it briefly drops the page by its own pinned distance; close enough to
    // the bottom, the browser clamps the scroll right there on its own, and restoring it needs a
    // scrollTo that on iOS cuts a gesture's momentum on its own account. Holding the page at its
    // current height for that instant avoids the clamp entirely (ponytail: the window scroller only;
    // a custom scroller's own scrollHeight isn't ours to hold the same way)
    const de = win && (pin || ip) && document.documentElement
    const deMinHeight = de && de.style.minHeight
    if (de) de.style.minHeight = de.scrollHeight + 'px'
    pin && pin.reset()
    ip && ip.reset()
    const x = this._x, [view, max, scroll, base] = metrics(sc, x)
    const at = (spec, el, isFrom) => {
      if (typeof spec === 'function') spec = parseSpec(spec(this), isFrom)
      if (spec.abs != null) return spec.abs
      if (!el) throw Error('scroll needs el: the element the zone follows')
      const r = el.getBoundingClientRect()
      const v = (x ? r.left : r.top) - base + scroll + edge(spec.element, x ? r.width : r.height) - edge(spec.screen, view)
      return spec.clamp ? Math.min(Math.max(v, 0), max) : v
    }
    this.start = at(this._from, this.el, true)
    let to = this._to
    if (typeof to === 'function') to = parseSpec(to(this), false)
    this.end = to.distance != null ? this.start + to.sign * edge(to.distance, view) : at(to, this._toEl || this.el, false)
    pin && pin.size()
    ip && (ip.size(), ip.update(ip.z._cur()))
    if (de) de.style.minHeight = deMinHeight
    // only correct the scroll if unpinning/repinning actually clamped it: jumping to where it
    // already is still fires a scrollTo, and on iOS that cuts a touch gesture's momentum short
    if (keep) {
      if (metrics(sc, true)[2] !== keep[0] || metrics(sc, false)[2] !== keep[1]) jump(sc, keep[0], keep[1])
      readPos(this._s)
    }
    if (this.vars.markers) optionHandler('markers')(this, view)
    if (this._ready) {
      const a = this.animation
      // remeasure: read the start values again from the start state, then draw where the animation was
      if (a && this.vars.remeasure) { const t = a._tTime; drive(a, 0, true); a.invalidate(); drive(a, t, true) }
      call(this._on.refresh, this)
      this._update(this._cur(), true)
    }
  }

  _update(pos, force) {
    if (this._off) return
    if (pos !== this._pos) this.direction = pos > this._pos ? 1 : -1
    this._pos = pos
    this._pin && this._pin.update(pos)
    // screen marks inside a scroller ride with its scroll, so they stay on the screen lines
    if (this._m && !this._s.win) for (let i = 2; i < 4; i++) this._m[i].style[this._x ? 'left' : 'top'] = this._ms[i - 2] + pos + 'px'
    const p = clamp01((pos - this.start) / (this.end - this.start || 1)), prev = this.progress
    if (p === prev && !force) return
    if (!force && this._snap) this._snap.moved(pos)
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
    // leave or leaveBack: a fast jump out either way finishes the animation, like the reference
    if (a && vars.fastEnd && last[0] === 'l' && Math.abs(this.velocity) > 2500) { a.pause(); a.seek(a.reversed ? 0 : a.totalDuration) }
    if (last === 'leave' && vars.once) this.kill()
  }

  // attached: the animation's progress follows the zone's, at once or catching up in `friction` seconds.
  // a new goal rebases from wherever the curve already is right now, not from a fresh 0, so it stays
  // continuous. A goal arriving on literally every frame (a touch drag) used to reset the clock to
  // exactly this instant before the job below next ran, so its own elapsed time came out exactly zero
  // and nothing moved for as long as the drag lasted
  _follow(p, force) {
    const a = this.animation, f = this.vars.friction
    if (!f || force) { this._stop(); return drive(a, p * a.totalDuration, force) }
    const now = engine.time
    this._f0 = this._t0 == null ? a.totalProgress : this._f0 + (this._goal - this._f0) * getEasing('outExpo')((now - this._t0) / f)
    this._goal = p
    this._t0 = now
    this._fj ||= engine.add(() => {
      const e = (engine.time - this._t0) / f, done = e >= 1
      drive(a, (done ? this._goal : this._f0 + (this._goal - this._f0) * getEasing('outExpo')(e)) * a.totalDuration)
      if (done) { this._fj = null; this._t0 = null; return false }
    })
  }
  _stop() { this._fj && this._fj(); this._fj = null; this._t0 = null }

  disable() {
    if (this._off) return
    this._leave()
    this._off = true
    this._stop()
    this._snap && this._snap.stop()
    this.isActive = false
    this._unpin()
  }
  _unpin() { this._pin && this._pin.revert(); this._pin = null }
  enable() {
    if (!this._off || this._dead) return
    this._off = false
    this._begin()
  }
  _leave() {
    const s = this._s
    s.zones = s.zones.filter(z => z !== this)
    if (!s.zones.length && scrollers.get(s.sc) === s) {
      s.sc.removeEventListener('scroll', s.onScroll)
      scrollers.delete(s.sc)
      ro && s.watched.forEach(e => ro.unobserve(e))
    }
  }
  kill() { if (this._dead) return; this.disable(); this._dead = true }
  revert() {
    this.kill()
    if (this._m) { this._m.forEach(e => e.remove()); this._m = null }
    if (this._mp != null) { this._s.sc.style.position = this._mp; this._mp = null }
    const tc = this._tc
    if (tc) for (const t of tc.targets) t.classList.remove(tc.className)
  }
}
const call = (f, z) => { typeof f === 'function' && f(z) }
const drive = (a, t, force) => { a._clock = a._delay + t; a._setTotal(t, force) }

export const scrollZone = vars => new Zone(vars)
scrollZone.refresh = refresh
scrollZone.onRefresh = fn => { refreshFns.push(fn); return () => { const i = refreshFns.indexOf(fn); i >= 0 && refreshFns.splice(i, 1) } }

// one zone per element; what enters (or leaves) within `interval` seconds is handed over together, at most `max` at a time
scrollZone.batch = (targets, { interval = 0.1, max = 0, on = {}, ...vars } = {}) => {
  const groups = {}
  const handler = (m, fn) => z => {
    const g = groups[m] ||= { els: [], zones: [], timer: null }
    g.els.push(z.el); g.zones.push(z)
    const flush = () => { g.timer && g.timer.kill(); g.timer = null; const els = g.els.splice(0), zs = g.zones.splice(0); els.length && fn(els, zs) }
    if (max && g.els.length >= max) flush()
    else if (!g.timer) g.timer = wait(interval, flush)
  }
  const cbs = {}
  for (const m in on) cbs[m] = typeof on[m] === 'function' && m !== 'update' && m !== 'refresh' ? handler(m, on[m]) : on[m]
  return toArray(targets).map(el => new Zone({ ...vars, el, on: cbs }))
}

registerOption('scroll', (anim, vars) => { const z = anim.zone = new Zone(vars, anim); anim.addCleanup(() => z.kill()) })

// instant even under `scroll-behavior: smooth`, so a tween or a snap is where it wrote
export const jump = (sc, left, top) => sc.scrollTo({ left, top, behavior: 'instant' })

// a scroller along one axis → [visible size, max scroll, scroll now, where its content box starts on screen]
function metrics(sc, x) {
  const win = sc === window, de = document.documentElement, b = !win && sc.getBoundingClientRect()
  const live = win ? (x ? innerWidth : innerHeight) : (x ? sc.clientWidth : sc.clientHeight)
  const view = win && !x && viewH || live
  return [view, (win ? (x ? de.scrollWidth : de.scrollHeight) : (x ? sc.scrollWidth : sc.scrollHeight)) - live,
    win ? (x ? scrollX : scrollY) : (x ? sc.scrollLeft : sc.scrollTop), win ? 0 : x ? b.left + sc.clientLeft : b.top + sc.clientTop]
}

// scroll the window (or a scroller) to an element, a position or 'max', as a tween
export function scrollTo(target, { offset = 0, axis = 'y', scroller, stopOnUser, on = {}, ...vars } = {}) {
  const sc = scroller ? toArray(scroller)[0] : window, win = sc === window, x = axis === 'x'
  const cur = () => win ? (x ? scrollX : scrollY) : (x ? sc.scrollLeft : sc.scrollTop) // cheap: read every frame
  const [, max, now, base] = metrics(sc, x)
  let to = target === 'max' ? max : target
  if (typeof to !== 'number') { const r = toArray(target)[0].getBoundingClientRect(); to = (x ? r.left : r.top) - base + now }
  to = Math.min(Math.max(to - (typeof offset === 'object' ? offset[axis] || 0 : offset), 0), max)
  const o = { v: cur() }, user = vars.onUpdate
  let last = o.v
  const tw = tweenTo(o, { duration: 1, ...vars, v: to, overwrite: false, onUpdate: () => {
    // stopOnUser: the position is not where this tween left it, so someone else scrolled
    if (stopOnUser && Math.abs(cur() - last) > 1.5) { tw.kill(); on.stopped && on.stopped(tw); return }
    x ? jump(sc, o.v, win ? scrollY : sc.scrollTop) : jump(sc, win ? scrollX : sc.scrollLeft, o.v)
    last = cur()
    user && user(tw)
  } })
  return tw
}
