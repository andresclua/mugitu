// mugitu/snap: when the scroll stops inside a zone, glide to a snap point: the next one the way the scroll went, or the nearest.
import { registerOption } from './plugins.js'
import { tweenTo } from './tween.js'
import { wait } from './control.js'
import { engine } from './engine.js'
import { jump } from './scroll.js'

const EPS = 1e-3
const r6 = v => Math.round(v * 1e6) / 1e6

// where progress p snaps to. dir 0: the nearest point (ties go to the higher one, like the reference).
// dir ±1 (directional): the next point the way the scroll went, staying on a point it is already on; none that way, the nearest
export function snapTarget(spec, p, anim, zone, dir = 0) {
  if (typeof spec === 'function') return spec(p, zone)
  if (typeof spec === 'number') {
    const near = r6(Math.round(p / spec) * spec)
    if (!dir || Math.abs(near - p) < EPS || (near < p) === (dir < 0)) return near
    return r6(Math.round((p + dir * spec) / spec) * spec)
  }
  const pts = typeof spec === 'string' ? (anim && anim.labels ? Object.values(anim.labels).map(t => t / anim.totalDuration) : []) : spec
  if (dir > 0) { let v = Infinity; for (const x of pts) if (x >= p - EPS && x < v) v = x; if (v < Infinity) return v }
  if (dir < 0) { let v = -Infinity; for (const x of pts) if (x <= p + EPS && x > v) v = x; if (v > -Infinity) return v }
  let best = p, bd = Infinity
  for (const v of pts) { const d = Math.abs(v - p); if (d < bd || (d === bd && v > best)) { best = v; bd = d } }
  return best
}

class Snap {
  constructor(zone, v) {
    const o = v && typeof v === 'object' && !Array.isArray(v) ? v : { to: v }, d = o.duration
    this.z = zone
    this.to = o.to
    // like the reference: steps, arrays and 'labelsDirectional' snap the way the scroll went; 'labels' and functions don't
    this.dir = o.directional ?? (typeof o.to === 'number' || Array.isArray(o.to) || o.to === 'labelsDirectional')
    this.born = engine.time
    this.delay = o.delay ?? 0.1
    // at rest (the usual case: it starts once the scroll stops) the snap takes the max duration
    this.min = typeof d === 'number' ? d : d && d.min != null ? d.min : 0.1
    this.max = typeof d === 'number' ? d : d && d.max != null ? d.max : 2
    this.easing = o.easing || 'out3'
    this.timer = this.tw = null
    this.last = null
  }

  // every scroll movement read in the zone: restart the wait, unless it is the snap's own scrolling
  moved(pos) {
    if (this.tw && Math.abs(pos - this.last) <= 1) return
    this.tw && this.tw.kill()
    this.tw = null
    this.at = engine.time
    // one wait per pause, not per frame: when it ends, it waits again for what is left since the last move
    const check = () => { const left = this.delay - (engine.time - this.at); left > 1e-6 ? this.timer = wait(left, check) : this.go() }
    // a wait killed from outside (a scope reverted around a frame) is no longer in the loop: arm a new one
    if (!(this.timer && this.timer._root)) this.timer = wait(this.delay, check)
  }

  go() {
    const z = this.z, s = z._s, x = z._x
    this.timer = null
    if (!z.isActive) return
    // ponytail: like the reference, no direction in the first 0.5 s after the zone is made (it measures from its last refresh; a resize doesn't reset ours)
    const dir = this.dir && engine.time - this.born >= 0.5 ? z.direction : 0
    const from = z._cur(), goal = z.start + snapTarget(this.to, z.progress, z.animation, z, dir) * (z.end - z.start)
    if (Math.abs(goal - from) < 0.5) return
    const v = Math.abs(z.velocity), o = { v: from }
    const duration = Math.min(this.max, Math.max(this.min, v ? Math.abs(goal - from) / v : Infinity))
    this.tw = tweenTo(o, { v: goal, duration, easing: this.easing, overwrite: false,
      onUpdate: () => {
        const y = this.last = Math.round(o.v)
        x ? jump(s.sc, y, s.win ? scrollY : s.sc.scrollTop) : jump(s.sc, s.win ? scrollX : s.sc.scrollLeft, y)
      },
      onComplete: () => { this.tw = null } })
  }

  stop() { this.timer && this.timer.kill(); this.tw && this.tw.kill(); this.timer = this.tw = null }
}

registerOption('snap', (zone, v) => new Snap(zone, v))
