// mugitu/fling: inertia with the landing solved up front. The duration and the curve are known when it starts:
// N = k·v·D is how far the natural motion goes; it lands at E on x(p) = s + N·q + (E − s − N)·q², q = 1 − (1 − p)⁴
// (measured on the reference: exact; with E = s + N it is the plain quartic). Also track / velocity, shared with drag.
import { registerProp } from './plugins.js'
import { createTween } from './tween.js'
import { read } from './control.js'
import { engine } from './engine.js'
import { toArray } from './targets.js'

export const K = 0.05 / (1 - 0.95 ** 4)
// the engine's clock: manual ticks and timeScale count like real frames
const now = () => engine.time
const clamp = (v, a, b) => v < a ? a : v > b ? b : v

// velocity from samples (one a frame, kept when the value changed): the value now against the newest sample over 50 ms
// older than the last one, over the time since it: it falls off after a stop, and is 0 once that sample is 0.3 s old
export function sampler(cut = 0.3) {
  const s = [] // flat: time, value, time, value… (no array per sample)
  return {
    add(x, t = now()) {
      if (s.length && s[s.length - 1] === x) return
      if (s[s.length - 2] === t) { s[s.length - 1] = x; return } // one sample per moment
      s.push(t, x)
      while (s.length > 4 && t - s[2] > 0.05) { s.shift(); s.shift() }
    },
    v(t = now(), x = s[s.length - 1]) { const d = t - s[0]; return s.length < 4 || d > cut || d <= 0 ? 0 : (x - s[1]) / d }
  }
}

const tracked = new WeakMap()
export function track(targets, props) {
  const els = toArray(targets), keys = props.split(/[\s,]+/)
  for (const el of els) { const m = tracked.get(el) || {}; keys.forEach(k => m[k] = sampler()); tracked.set(el, m) }
  const off = engine.add(() => { for (const el of els) for (const k of keys) tracked.get(el)?.[k]?.add(+read(el, k)) }, 'read')
  return { kill() { off(); for (const el of els) { const m = tracked.get(el); m && keys.forEach(k => delete m[k]) } } }
}
export const velocity = (el, k) => { const m = tracked.get(toArray(el)[0]); return m && m[k] ? m[k].v() : 0 }

// where each value lands and the one duration they share. items: { s, v, o: { land, min, max } }
// Natural: D = |v|max / decay. A changed end E needs raw = |E − s| / (k·|v|) (a slow value, under 15 toward E or 45 away,
// gets min + 10 % of the range instead) and takes max(raw, min(raw + over, D)); the shortest of those is the duration.
// over: 1 s (drag: 0.2 s + stretch, like the reference's Draggable)
export function landing(items, { decay = 100, duration: d = {}, over = 1 } = {}) {
  const fixed = typeof d === 'number', lo = fixed ? d : d.min ?? 0.2, hi = fixed ? d : d.max ?? 10
  const Dn = clamp(Math.max(0, ...items.map(x => Math.abs(x.v))) / decay, lo, hi)
  let D = Infinity
  for (const x of items) {
    const { s, v, o } = x, nat = s + K * v * Dn, l = o.land
    let E = typeof l === 'function' ? l(nat, v) : Array.isArray(l) ? l.reduce((a, b) => Math.abs(b - nat) < Math.abs(a - nat) ? b : a) : l ?? nat
    E = clamp(E, o.min ?? -Infinity, o.max ?? Infinity)
    x.E = Math.abs(E - nat) < 1e-9 ? null : E
    if (x.E == null) continue
    const raw = Math.abs(v) < ((E - s) * v > 0 ? 15 : 45) ? lo + 0.1 * (hi - lo) : Math.abs(E - s) / (K * Math.abs(v))
    D = Math.min(D, Math.max(raw, Math.min(raw + over, Dn)))
  }
  D = fixed ? d : D === Infinity ? Dn : clamp(D, lo, hi)
  for (const x of items) { x.N = K * x.v * D; if (x.E == null) x.E = x.s + x.N }
  return D
}

// vars: { x: { velocity: n | 'auto', land, min, max }, …, decay, duration: n | { min, max }, …tween vars }
export function fling(targets, vars) {
  const { decay, duration, over, ...rest } = vars, els = toArray(targets), props = {}, all = []
  for (const k in rest) if (rest[k] && typeof rest[k] === 'object' && 'velocity' in rest[k]) { props[k] = rest[k]; delete rest[k] }
  const per = els.map(el => Object.keys(props).map(k => {
    const o = props[k], x = { k, o, s: +read(el, k), v: o.velocity === 'auto' ? velocity(el, k) : +o.velocity }
    all.push(x); return x
  }))
  const D = landing(all, { decay, duration, over })
  return createTween(els, { ...rest, flingTo: i => per[i], duration: D, easing: 'linear' })
}

// v: each target's plan, by index
// (each value is kept on its plan item too, x.v: drag reads it back without reading the element)
registerProp('flingTo', (t, v, tw, i, ad, xs = v(i), ws = xs.map(x => ad.writer && ad.writer(t, x.k))) => ({
    t, k: 'flingTo', ks: xs.map(x => x.k), i,
    render(e) {
      const p = e < 0 ? 0 : e > 1 ? 1 : e, q = 1 - (1 - p) ** 4
      xs.forEach((x, j) => { x.v = x.s + x.N * q + (x.E - x.s - x.N) * q * q; ws[j] ? ws[j](x.v) : ad.set(t, x.k, x.v) })
    },
    revert() { for (const x of xs) ad.set(t, x.k, x.s) }
}))
