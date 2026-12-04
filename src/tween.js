import { Animation } from './animation.js'
import { getEasing } from './easing.js'
import { lagFn } from './lag.js'
import { parse, mix, relative } from './parse.js'
import { toArray } from './targets.js'
import { adapterFor } from './adapters.js'
import { optionHandler, propHandler, requireModule } from './plugins.js'

export const GLOBAL = { duration: 0.5, easing: 'out2' }
export const defaults = vars => Object.assign(GLOBAL, vars)

const RESERVED = new Set(['duration', 'delay', 'easing', 'easingEach', 'lag', 'repeat', 'repeatDelay', 'yoyo',
  'paused', 'immediateRender', 'overwrite', 'clearProps', 'modify', 'round', 'keyframes', 'id', 'data', 'scroll',
  'onStart', 'onUpdate', 'onComplete', 'onRepeat', 'onReverseComplete', 'onInterrupt'])

// target → Set of tweens touching it (kill, isAnimating, overwrite)
export const REG = new WeakMap()
const reg = (t, tw) => { if (t && typeof t === 'object') { let s = REG.get(t); s || REG.set(t, s = new Set()); s.add(tw) } }
const unreg = (t, tw) => { const s = t && typeof t === 'object' && REG.get(t); s && s.delete(tw) }

const r4 = x => Math.round(x * 1e4) / 1e4
const pct = k => parseFloat(k) / 100

function rounder(round, k) {
  if (!round) return null
  const step = typeof round === 'string' ? (round.split(',').map(s => s.trim()).includes(k) ? 1 : 0) : round[k]
  if (!step) return null
  const f = x => r4(Math.round(x / step) * step)
  return v => typeof v === 'number' ? f(v) : String(v).replace(/-?\d*\.?\d+/g, n => f(+n))
}

export class Tween extends Animation {
  constructor(targets, vars, mode, ctx = {}) {
    const o = { ...GLOBAL, ...ctx.defaults }, props = {}
    for (const k in vars) {
      if (RESERVED.has(k) || optionHandler(k)) o[k] = vars[k]
      else { if (!propHandler(k)) requireModule(k); props[k] = vars[k] }
    }
    if (o.scroll && !optionHandler('scroll')) requireModule('scroll')
    const ease = getEasing(o.easing)
    if (ease.duration && vars.duration == null && !(ctx.defaults && ctx.defaults.duration != null)) o.duration = ease.duration
    super(o)
    this._targets = toArray(targets, ctx.root)
    this._props = props
    this._mode = mode
    this._ease = ease
    this._easeEach = getEasing(o.easingEach || 'linear')
    this._tracks = null
    const d = o.duration
    if (o.lag) {
      const f = lagFn(o.lag), n = this._targets
      this._offsets = n.map((t, i) => f(i, t, n))
      this._each = { d, repeat: this._repeat, rd: this._repeatDelay, yoyo: this._yoyo }
      const per = this._repeat < 0 ? Infinity : d * (this._repeat + 1) + this._repeatDelay * this._repeat
      this._dur = Math.max(0, ...this._offsets) + per
      this._repeat = 0; this._repeatDelay = 0; this._yoyo = false
    } else this._dur = d
    for (const t of this._targets) reg(t, this)
    for (const k in o) { const h = optionHandler(k); h && h(this, o[k], ctx) }
  }

  _init() {
    const targets = this._targets, kf = this.vars.keyframes, mod = this.vars.modify || {}
    const tracks = this._tracks = []
    targets.forEach((t, i) => {
      const ad = adapterFor(t)
      const add = (k, points) => {
        const start = ad.get(t, k)
        let prev = start
        const vals = points.map(([at, v]) => {
          if (typeof v === 'function') v = v(i, t, targets)
          if (v == null) v = start
          const r = relative(v, parseFloat(prev))
          if (r != null) v = typeof prev === 'string' ? prev.replace(/-?\d*\.?\d+/, r) : r
          prev = v
          return [at, v]
        })
        const parsed = ad.prep ? ad.prep(t, k, vals.map(x => x[1])) : vals.map(x => parse(x[1]))
        tracks.push({ t, k, ad, i, orig: start, kf: vals.map((x, j) => [x[0], parsed[j]]),
          mod: mod[k], rnd: rounder(this.vars.round, k), last: undefined })
      }
      for (const k in this._props) {
        const h = propHandler(k)
        if (h) { tracks.push(h(t, this._props[k], this, i)); continue }
        let v = this._props[k]
        if (typeof v === 'function' && !Array.isArray(v)) v = v(i, t, targets)
        if (Array.isArray(v)) add(k, v.map((x, j) => [j / (v.length - 1 || 1), x]))
        else if (this._mode === 'from') add(k, [[0, v], [1, null]])
        else add(k, [[0, null], [1, v]])
      }
      if (kf) {
        const per = {}
        for (const key of Object.keys(kf).sort((a, b) => pct(a) - pct(b)))
          for (const k in kf[key]) (per[k] ||= [[0, null]]).push([pct(key), kf[key][k]])
        for (const k in per) {
          const pts = per[k]
          if (pts[1][0] === 0) pts.shift()
          add(k, pts)
        }
      }
    })
    if (!this._parent && this.vars.overwrite !== false) this._overwrite()
  }

  _overwrite() {
    for (const t of this._targets) {
      const keys = new Set(this._tracks.filter(x => x.t === t).map(x => x.k))
      for (const other of REG.get(t) || []) {
        if (other === this || other._parent || !other._root || !other._tracks) continue
        const before = other._tracks.length
        other._tracks = other._tracks.filter(x => x.t !== t || !keys.has(x.k))
        if (other._tracks.length < before) {
          other.vars.onInterrupt && other.vars.onInterrupt(other)
          if (!other._tracks.length) other.kill()
        }
      }
    }
  }

  _render(local) {
    if (!this._tracks) this._init()
    const each = this._each
    for (let n = 0; n < this._tracks.length; n++) {
      const tr = this._tracks[n]
      let p
      if (each) {
        const tot = each.repeat < 0 ? Infinity : each.d * (each.repeat + 1) + each.rd * each.repeat
        let ti = Math.min(Math.max(local - this._offsets[tr.i], 0), tot)
        const len = each.d + each.rd, it = len > 0 ? Math.min(Math.floor(ti / len), each.repeat < 0 ? Infinity : each.repeat) : 0
        ti = Math.min(ti - it * len, each.d)
        if (each.yoyo && it % 2) ti = each.d - ti
        p = each.d ? ti / each.d : 1
      } else p = this._dur ? local / this._dur : local
      if (tr.render) { tr.render(this._ease(p), p); continue }
      const e = this._ease(p), kf = tr.kf
      let j = 1
      while (j < kf.length - 1 && e > kf[j][0]) j++
      const [a0, av] = kf[j - 1], [b0, bv] = kf[j]
      const seg = b0 > a0 ? (e - a0) / (b0 - a0) : 1
      let v = mix(av, bv, kf.length > 2 || this.vars.easingEach ? this._easeEach(seg) : seg)
      if (tr.mod) v = tr.mod(v, tr.t)
      if (tr.rnd) v = tr.rnd(v)
      if (v !== tr.last) { tr.last = v; tr.ad.set(tr.t, tr.k, v) }
    }
  }

  _complete() {
    const c = this.vars.clearProps
    if (c && this._tracks) for (const t of this._targets) { const ad = adapterFor(t); ad.clear && ad.clear(t, c) }
    if (!this._parent) for (const t of this._targets) unreg(t, this)
    super._complete()
  }

  kill() {
    for (const t of this._targets) unreg(t, this)
    return super.kill()
  }

  revert() {
    if (this._tracks) for (const tr of this._tracks) tr.revert ? tr.revert() : tr.ad.set(tr.t, tr.k, tr.orig)
    return this.kill()
  }

  invalidate() { this._tracks = null; return this }
}

export function createTween(targets, vars = {}, mode = 'to', ctx = {}) {
  const tw = new Tween(targets, vars, mode, ctx)
  const ir = vars.immediateRender ?? (mode !== 'to')
  if (ir) { tw._render(0); tw._tTime = 0 }
  if (!ctx.inSequence && !tw._paused) tw._activate()
  return tw
}

export const tweenTo = (t, v) => createTween(t, v, 'to')
export const tweenFrom = (t, v) => createTween(t, v, 'from')
export const tweenFromTo = (t, v) => createTween(t, v, 'fromTo')
export function set(t, v) {
  const tw = new Tween(t, { ...v, duration: 0, delay: 0 }, 'to', {})
  tw._setTotal(0, true)
  return tw
}
