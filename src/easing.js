const PI = Math.PI
const bounceOut = t => {
  const n = 7.5625, d = 2.75
  return t < 1 / d ? n * t * t
    : t < 2 / d ? n * (t -= 1.5 / d) * t + 0.75
    : t < 2.5 / d ? n * (t -= 2.25 / d) * t + 0.9375
    : n * (t -= 2.625 / d) * t + 0.984375
}
// "in" shapes; out and inOut are derived
const SHAPES = {
  Sine: t => 1 - Math.cos(t * PI / 2),
  Expo: t => { const t3 = t * t * t; return 2 ** (10 * (t - 1)) * t + t3 * t3 * (1 - t) },
  Circ: t => 1 - Math.sqrt(1 - t * t),
  Back: t => 2.70158 * t ** 3 - 1.70158 * t * t,
  Elastic: t => t === 0 || t === 1 ? t : -(2 ** (10 * t - 10)) * Math.sin((t * 10 - 10.75) * 2 * PI / 3),
  Bounce: t => 1 - bounceOut(1 - t)
}
// powers as plain multiplications: much faster than ** in the hot loop
const POW = { 1: t => t * t, 2: t => t * t * t, 3: t => t * t * t * t, 4: t => t * t * t * t * t, 5: t => t * t * t * t * t * t }
const cache = new Map()
const LINEAR = t => t

export function bezier(x1, y1, x2, y2) {
  const c = (t, a, b) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t
  const d = (t, a, b) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a
  return x => {
    if (x <= 0 || x >= 1) return x
    let t = x
    for (let i = 0; i < 8; i++) {
      const e = c(t, x1, x2) - x, s = d(t, x1, x2)
      if (Math.abs(e) < 1e-6) return c(t, y1, y2)
      if (!s) break
      t -= e / s
    }
    let lo = 0, hi = 1
    t = x
    for (let i = 0; i < 30; i++) { c(t, x1, x2) < x ? lo = t : hi = t; t = (lo + hi) / 2 }
    return c(t, y1, y2)
  }
}

export function getEasing(e) {
  if (typeof e === 'function') return e
  if (Array.isArray(e)) return bezier(...e)
  if (e === 'linear') return LINEAR
  let f = cache.get(e)
  if (f) return f
  const m = /^(inOut|in|out)([1-5]|[A-Z][a-z]+)$/.exec(e)
  const shape = m && (/\d/.test(m[2]) ? POW[m[2]] : SHAPES[m[2]])
  if (!shape) throw new Error(`Unknown easing: ${e}`)
  if (e === 'inOutElastic') f = t => t === 0 || t === 1 ? t
    : t < 0.5 ? -(2 ** (20 * t - 10) * Math.sin((20 * t - 11.125) * 2 * PI / 4.5)) / 2
    : 2 ** (-20 * t + 10) * Math.sin((20 * t - 11.125) * 2 * PI / 4.5) / 2 + 1
  else if (POW[m[2]] && m[1] === 'out') { const n = +m[2] + 1; f = t => { const u = 1 - t; let r = u; for (let i = 1; i < n; i++) r *= u; return 1 - r } }
  else f = m[1] === 'in' ? shape
    : m[1] === 'out' ? t => 1 - shape(1 - t)
    : t => t < 0.5 ? shape(2 * t) / 2 : 1 - shape(2 - 2 * t) / 2
  cache.set(e, f)
  return f
}

// factories return "out" curves, the common case
export const back = (s = 1.70158) => t => t === 1 ? 1 : 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2

export function elastic(amplitude = 1, period = 0.3) {
  const a = Math.max(1, amplitude), s = period / (2 * PI) * Math.asin(1 / a)
  return t => t === 0 || t === 1 ? t : a * 2 ** (-10 * t) * Math.sin((t - s) * 2 * PI / period) + 1
}

export const steps = n => t => t >= 1 ? 1 : Math.floor(t * n) / n

export function spring({ stiffness = 100, damping = 10, mass = 1, velocity = 0 } = {}) {
  const w = Math.sqrt(stiffness / mass), z = damping / (2 * Math.sqrt(stiffness * mass))
  let f
  if (z < 1) {
    const wd = w * Math.sqrt(1 - z * z)
    f = t => 1 - Math.exp(-z * w * t) * (Math.cos(wd * t) + (z * w - velocity) / wd * Math.sin(wd * t))
  } else if (z === 1) {
    f = t => 1 - Math.exp(-w * t) * (1 + (w - velocity) * t)
  } else {
    const s = w * Math.sqrt(z * z - 1), r1 = -z * w + s, r2 = -z * w - s, c1 = (velocity + r2) / (r1 - r2)
    f = t => 1 + c1 * Math.exp(r1 * t) + (-1 - c1) * Math.exp(r2 * t)
  }
  // ponytail: sampled settle time, fine for springs that settle in < 10 s
  let dur = 0
  for (let t = 0; t < 10; t += 1 / 240) if (Math.abs(f(t) - 1) > 1e-3) dur = t
  dur = Math.max(dur, 0.05)
  const ease = p => p >= 1 ? 1 : f(p * dur)
  ease.duration = dur
  return ease
}
