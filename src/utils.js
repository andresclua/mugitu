// Small pure helpers. Leave out the last argument to get a function back.
import { parse, mix } from './parse.js'
export { toArray } from './targets.js'
// any easing mugitu takes (a name, a cubic-bezier array, a function) as a function of t, for your own loops
export { getEasing as ease } from './easing.js'

// each helper returns a function when its last argument is left out
export function clamp(min, max, v) {
  const f = x => Math.min(max, Math.max(min, x))
  return v === undefined ? f : f(v)
}
export function mapRange(a, b, c, d, v) {
  const f = x => c + (x - a) / (b - a) * (d - c)
  return v === undefined ? f : f(v)
}
export function normalize(a, b, v) {
  const f = x => (x - a) / (b - a)
  return v === undefined ? f : f(v)
}
export function interpolate(a, b, p) {
  const f = q => {
    if (typeof a === 'number' && typeof b === 'number') return a + (b - a) * q
    if (a && typeof a === 'object') {
      const out = Array.isArray(a) ? [] : {}
      for (const k in a) out[k] = interpolate(a[k], b[k], q)
      return out
    }
    return mix(parse(a), parse(b), q)
  }
  return p === undefined ? f : f(p)
}

export function snap(inc, v) {
  const f = Array.isArray(inc)
    ? x => inc.reduce((best, c) => Math.abs(c - x) < Math.abs(best - x) ? c : best)
    : x => Math.round(x / inc) * inc
  return v === undefined ? f : f(v)
}

export function wrap(a, b, v) {
  if (Array.isArray(a)) {
    const f = i => a[((i % a.length) + a.length) % a.length]
    return b === undefined ? f : f(b)
  }
  const f = x => { const r = b - a; return ((x - a) % r + r) % r + a }
  return v === undefined ? f : f(v)
}

export function random(a, b, step, asFn) {
  if (Array.isArray(a)) { const f = () => a[Math.floor(Math.random() * a.length)]; return b === true ? f : f() }
  if (typeof step === 'boolean') { asFn = step; step = 0 }
  const f = () => { const r = a + Math.random() * (b - a); return step ? Math.min(b, Math.round(r / step) * step) : r }
  return asFn ? f : f()
}

// fraction of the element visible in the viewport ≥ ratio (any part when ratio is 0)
export function onScreen(el, ratio = 0) {
  const r = el.getBoundingClientRect(), h = innerHeight, w = innerWidth
  const vis = Math.max(0, Math.min(r.bottom, h) - Math.max(r.top, 0)) * Math.max(0, Math.min(r.right, w) - Math.max(r.left, 0))
  const area = r.width * r.height
  return area ? (ratio ? vis / area >= ratio : vis > 0) : false
}

// where the element's top is on screen: 0 at the top edge, 1 at the bottom
export const screenPosition = el => el.getBoundingClientRect().top / innerHeight

// moves current towards target by the same share of the gap in the same time at any frame rate (lambda: per second)
export function damp(current, target, lambda, dt) {
  const f = d => target + (current - target) * Math.exp(-lambda * d)
  return dt === undefined ? f : f(dt)
}

// the pointer, read whenever you need it: position in the viewport, velocity in px/s (smoothed, 0 once it stops), speed
// and angle. One listener per call; kill() removes it.
export function pointer() {
  let t = 0, vx = 0, vy = 0
  const still = () => performance.now() - t > 100
  const p = {
    x: 0, y: 0,
    get vx() { return still() ? 0 : vx }, get vy() { return still() ? 0 : vy },
    get speed() { return Math.hypot(p.vx, p.vy) }, get angle() { return Math.atan2(p.vy, p.vx) * 180 / Math.PI },
    kill: () => removeEventListener('pointermove', move)
  }
  const move = e => {
    const now = e.timeStamp || performance.now(), dt = (now - t) / 1000
    if (t && dt > 0 && dt < 0.1) { vx = damp(vx, (e.clientX - p.x) / dt, 20, dt); vy = damp(vy, (e.clientY - p.y) / dt, 20, dt) } else vx = vy = 0
    p.x = e.clientX; p.y = e.clientY; t = now
  }
  addEventListener('pointermove', move, { passive: true })
  return p
}
