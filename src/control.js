import { Animation } from './animation.js'
import { engine } from './engine.js'
import { toArray } from './targets.js'
import { adapterFor } from './adapters.js'
import { REG, createTween } from './tween.js'

const tweensOf = t => (REG.get(t) || []).slice()

// modules that also stop on kill(el) (drag) add a function here
export const killers = []
export function kill(targets, { complete } = {}) {
  for (const t of toArray(targets)) {
    for (const f of killers) f(t)
    for (const tw of tweensOf(t)) {
      if (complete) tw._setTotal(tw.totalDuration, true)
      tw.kill()
    }
  }
}

export const isAnimating = targets => toArray(targets).some(t => tweensOf(t).some(tw => tw._root && !tw._paused))

export function wait(s, fn) {
  const a = new Animation({ onComplete: fn && (() => fn()) })
  a._dur = s
  a._activate()
  return a
}

export function read(target, prop, unit) {
  const t = toArray(target)[0], ad = adapterFor(t)
  return ad.read ? ad.read(t, prop, unit) : ad.get(t, prop)
}

export function setter(target, prop, unit) {
  const els = toArray(target), ads = els.map(adapterFor)
  // each element's writer decided once (like a track's), not on every call
  const ws = els.map((t, i) => ads[i].writer ? ads[i].writer(t, prop) : null)
  return v => {
    const val = unit && typeof v === 'number' ? v + unit : v
    for (let i = 0; i < els.length; i++) ws[i] ? ws[i](val) : ads[i].set(els[i], prop, val)
  }
}

// smooth follower, like the reference's quickTo: each call starts again from the current value with the whole duration.
// One tween, reused while it runs (invalidate + restart); a new one once it ended or was killed.
export function follow(target, prop, { duration = 0.3, easing = 'out1' } = {}) {
  let tw
  return v => {
    if (tw && tw.isActive()) { tw._props[prop] = v; tw.invalidate().restart() }
    else tw = createTween(target, { [prop]: v, duration, easing })
  }
}
