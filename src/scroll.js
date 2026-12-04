// mugitu/scroll: zones that tie animations to the scroll position.
// Positions are measured only on refresh; a scroll event only queues one read per frame and scroller.
import { engine, track } from './engine.js'
import { registerOption } from './plugins.js'
import { toArray } from './targets.js'

const scrollers = new Map()
const clamp01 = x => x < 0 ? 0 : x > 1 ? 1 : x

// one passive listener and one queued read per scroller, shared by all its zones
function scrollerState(sc) {
  let s = scrollers.get(sc)
  if (s) return s
  const win = sc === window
  s = { sc, win, zones: [], x: 0, y: 0 }
  readPos(s)
  s.read = () => {
    s.queued = false
    readPos(s)
    for (let i = 0; i < s.zones.length; i++) { const z = s.zones[i]; z._update(z._x ? s.x : s.y) }
    return false
  }
  s.onScroll = () => { if (!s.queued) { s.queued = true; engine.add(s.read, 'read') } }
  sc.addEventListener('scroll', s.onScroll, { passive: true })
  scrollers.set(sc, s)
  return s
}
function readPos(s) { if (s.win) { s.x = scrollX; s.y = scrollY } else { s.x = s.sc.scrollLeft; s.y = s.sc.scrollTop } }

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

export class Zone {
  constructor(vars, anim) {
    this.vars = vars
    this.animation = anim || null
    this.el = toArray(vars.el)[0] || null
    this._toEl = vars.toEl ? toArray(vars.toEl)[0] : null
    this._x = vars.axis === 'x'
    this._from = parseSpec(vars.from, true)
    this._to = parseSpec(vars.to, false)
    this.progress = 0
    this.isActive = false
    this.start = 0
    this.end = 0
    const sc = vars.scroller ? toArray(vars.scroller)[0] : window
    this._s = scrollerState(sc)
    this._s.zones.push(this)
    if (anim) anim.pause()
    this.refresh()
    this._update(this._x ? this._s.x : this._s.y, true) // the start state is drawn at once
    track(this)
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
    const p = clamp01((pos - this.start) / (this.end - this.start || 1))
    if (p === this.progress && !force) return
    this.progress = p
    this.isActive = p > 0 && p < 1
    const a = this.animation
    if (a && this.vars.attached) {
      const t = p * a.totalDuration
      a._clock = a._delay + t
      a._setTotal(t, force)
    }
  }

  kill() {
    const z = this._s.zones, i = z.indexOf(this)
    if (i >= 0) z.splice(i, 1)
  }
  revert() { this.kill() }
}

export const scrollZone = vars => new Zone(vars)

registerOption('scroll', (anim, vars) => { anim._zone = new Zone(vars, anim) })
