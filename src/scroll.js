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
  s = { sc, win, zones: [], pos: 0 }
  s.pos = readPos(s)
  s.read = () => {
    s.queued = false
    const p = s.pos = readPos(s)
    for (let i = 0; i < s.zones.length; i++) s.zones[i]._update(p)
    return false
  }
  s.onScroll = () => { if (!s.queued) { s.queued = true; engine.add(s.read, 'read') } }
  sc.addEventListener('scroll', s.onScroll, { passive: true })
  scrollers.set(sc, s)
  return s
}
const readPos = s => s.win ? window.scrollY : s.sc.scrollTop

// position of an element's top inside the scroller's scrollable content
function top(el, s) {
  const r = el.getBoundingClientRect().top
  return s.win ? r + window.scrollY : r - s.sc.getBoundingClientRect().top + s.sc.scrollTop - s.sc.clientTop
}

export class Zone {
  constructor(vars, anim) {
    this.vars = vars
    this.animation = anim || null
    this.el = toArray(vars.el)[0] || null
    this.progress = 0
    this.isActive = false
    this.start = 0
    this.end = 0
    const sc = vars.scroller ? toArray(vars.scroller)[0] : window
    this._s = scrollerState(sc)
    this._s.zones.push(this)
    if (anim) anim.pause()
    this.refresh()
    this._update(this._s.pos, true) // the start state is drawn at once
    track(this)
  }

  refresh() {
    const s = this._s, el = this.el
    const vh = s.win ? window.innerHeight : s.sc.clientHeight
    const t = top(el, s), h = el.offsetHeight
    this.start = t - vh
    this.end = t + h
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
