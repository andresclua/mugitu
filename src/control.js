import { Animation } from './animation.js'
import { engine } from './engine.js'
import { toArray } from './targets.js'
import { adapterFor } from './adapters.js'
import { REG } from './tween.js'

const tweensOf = t => (REG.get(t) || []).slice()

export function kill(targets, { complete } = {}) {
  for (const t of toArray(targets))
    for (const tw of tweensOf(t)) {
      if (complete) tw._setTotal(tw.totalDuration, true)
      tw.kill()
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
  return v => {
    const val = unit && typeof v === 'number' ? v + unit : v
    for (let i = 0; i < els.length; i++) ads[i].set(els[i], prop, val)
  }
}

// smooth follower: one engine job per call, removed when it arrives
export function follow(target, prop, { duration = 0.3 } = {}) {
  const els = toArray(target), ads = els.map(adapterFor)
  const cur = els.map((t, i) => parseFloat(ads[i].get(t, prop)) || 0), goal = cur.slice()
  let off = null
  const step = dt => {
    const a = 1 - Math.exp(-dt * 4.6 / duration)
    let moving = false
    for (let i = 0; i < els.length; i++) {
      cur[i] += (goal[i] - cur[i]) * a
      if (Math.abs(goal[i] - cur[i]) < 0.01) cur[i] = goal[i]
      else moving = true
      ads[i].set(els[i], prop, cur[i])
    }
    if (!moving) { off = null; return false }
  }
  return v => {
    goal.fill(v)
    if (!off) off = engine.add(step)
  }
}
