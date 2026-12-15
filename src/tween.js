import { Animation } from './animation.js'
import { getEasing } from './easing.js'
import { lagFn } from './lag.js'
import { parse, mix, relative, r4 } from './parse.js'
import { toArray } from './targets.js'
import { adapterFor, objectAdapter } from './adapters.js'
import { isEl } from './dom.js'
import { optionHandler, propHandler, requireModule } from './plugins.js'

export const GLOBAL = { duration: 0.5, easing: 'out1' } // power1.out: GSAP's own default
export const defaults = vars => Object.assign(GLOBAL, vars)

const RESERVED = new Set(['duration', 'delay', 'easing', 'easingEach', 'lag', 'repeat', 'repeatDelay', 'yoyo',
  'paused', 'immediateRender', 'overwrite', 'clearProps', 'modify', 'round', 'keyframes', 'id', 'data', 'scroll',
  'onStart', 'onUpdate', 'onComplete', 'onRepeat', 'onReverseComplete', 'onInterrupt'])

// target → Set of tweens touching it (kill, isAnimating, overwrite)
export const REG = new WeakMap()
// arrays, not Sets: a Set per target costs more memory than the tween itself
const reg = (t, tw) => { if (t && typeof t === 'object') { const a = REG.get(t); a ? a.push(tw) : REG.set(t, [tw]) } }
const unreg = (t, tw) => { const a = t && typeof t === 'object' && REG.get(t), i = a ? a.indexOf(tw) : -1; if (i >= 0) a.splice(i, 1) }

const pct = k => parseFloat(k) / 100

function rounder(round, k) {
  if (!round) return null
  const step = typeof round === 'string' ? (round.split(',').map(s => s.trim()).includes(k) ? 1 : 0) : round[k]
  if (!step) return null
  const f = x => r4(Math.round(x / step) * step)
  return v => typeof v === 'number' ? f(v) : String(v).replace(/-?\d*\.?\d+/g, n => f(+n))
}

// the keys a track writes: its own, or a module track's list (along: x, y…)
const K = x => x.ks || [x.k]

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
    this._easeEach = o.easingEach ? getEasing(o.easingEach) : null
    this._tracks = null
    this._offsets = null
    this._each = null
    this._prevState = null // invalidate(): the last-written value per track, kept across the rebuild
    const d = o.duration
    if (o.lag) {
      const f = lagFn(o.lag), n = this._targets
      // repeat/yoyo apply to the whole group, like a sequence of staggered children
      this._offsets = n.map((t, i) => f(i, t, n))
      this._each = d
      this._dur = Math.max(0, ...this._offsets) + d
    } else this._dur = d
    for (const t of this._targets) reg(t, this)
  }

  _init() {
    const targets = this._targets, kf = this.vars.keyframes, mod = this.vars.modify || {}
    const tracks = this._tracks = [] // all of them until _split keeps only the slow ones
    targets.forEach((t, i) => {
      const ad = adapterFor(t)
      const add = (k, points) => {
        // the value now, read only when needed (null or relative points, revert without a snapshot): a read after another
        // tween's write makes the browser restyle, once per tween
        let start, prev
        const S = () => start === undefined ? start = ad.get(t, k) : start
        const vals = points.map(([at, v], j) => {
          if (typeof v === 'function') v = v(i, t, targets)
          if (v == null) v = S()
          if (!j) prev = relative(v, 0) == null ? v : S()
          const r = relative(v, parseFloat(prev))
          if (r != null) v = typeof prev === 'string' ? prev.replace(/-?\d*\.?\d+/, r) : r
          prev = v
          return [at, v]
        })
        const parsed = ad.prep ? ad.prep(t, k, vals.map(x => x[1])) : vals.map(x => parse(x[1]))
        const kfs = vals.map((x, j) => [x[0], parsed[j]])
        // fast path: two plain numbers written straight onto an object
        // fast path (kf null): two plain numbers, no per-step easing
        const num = kfs.length === 2 && parsed[0].num && parsed[1].num && !this._easeEach
        const snap = ad.snapshot ? ad.snapshot(t, k) : null
        tracks.push({ render: null, snap, kf: num ? null : kfs, a: num ? parsed[0].nums[0] : 0, b: num ? parsed[1].nums[0] : 0,
          mod: mod[k] || null, rnd: rounder(this.vars.round, k), direct: ad === objectAdapter && k.indexOf('.') < 0,
          t, k, last: undefined, mid: false, ad, i, orig: snap ? start : S(), w: ad.writer ? ad.writer(t, k) : null })
      }
      for (const k in this._props) {
        const h = propHandler(k)
        if (h) { tracks.push(h(t, this._props[k], this, i, ad)); continue }
        let v = this._props[k], key = k
        if (typeof v === 'function' && !Array.isArray(v)) v = v(i, t, targets)
        // GSAP shorthand: x/y as a "%" string is a percent of the element's own size, same as xPercent/yPercent
        if ((key === 'x' || key === 'y') && typeof v === 'string' && /%\s*$/.test(v) && isEl(t)) { key += 'Percent'; v = parseFloat(v) }
        if (Array.isArray(v)) add(key, v.map((x, j) => [j / (v.length - 1 || 1), x]))
        // not animated: fixed to the value given, in every mode, like the reference
        else if (key === 'transformOrigin' || key === 'svgOrigin') add(key, [[0, v], [1, v]])
        else if (this._mode === 'from') add(key, [[0, v], [1, null]])
        else add(key, [[0, null], [1, v]])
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
    // invalidate(): a track that already painted this exact value keeps not re-painting it (same as before the rebuild)
    if (this._prevState) {
      for (const tr of tracks) {
        const p = this._prevState.find(x => x.t === tr.t && x.k === tr.k)
        if (p) { tr.last = p.last; tr.mid = p.mid }
      }
      this._prevState = null
    }
    if (!this._parent && this.vars.overwrite !== false) this._overwrite()
    this._split()
  }

  // plain number → number writes on objects keep no object of their own: [from, to, original] in one flat array,
  // one target (the usual case) kept as itself, the key list shared; everything else stays a track object
  _split() {
    const fast = [], slow = []
    for (const tr of this._tracks)
      (this._each == null && tr.direct && !tr.kf && !tr.mod && !tr.rnd && !tr.render ? fast : slow).push(tr)
    this._tracks = slow
    const one = this._fOne = fast.every(tr => tr.t === fast[0].t)
    this._fT = one ? fast[0] && fast[0].t : fast.map(tr => tr.t)
    this._fK = fast.map(tr => tr.k)
    this._fAB = fast.flatMap(tr => [tr.a, tr.b, tr.orig])
  }

  // every track, the fast ones rebuilt as plain track objects (overwrite and revert only: rare)
  _all() {
    const ab = this._fAB
    return this._tracks.concat(this._fK.map((k, n) =>
      ({ t: this._fOne ? this._fT : this._fT[n], k, a: ab[3 * n], b: ab[3 * n + 1], orig: ab[3 * n + 2], ad: objectAdapter, direct: 1 })))
  }

  _overwrite() {
    for (const t of this._targets) {
      // alone on t: nothing to overwrite (and no scan of all the tracks for each target: targets² with many)
      const regs = REG.get(t)
      if (!regs || !regs.some(x => x !== this)) continue
      // still all tracks here (_split comes after)
      const keys = new Set(this._tracks.filter(x => x.t === t).flatMap(K))
      for (const other of regs.slice()) {
        if (other === this || other._parent || !other._root || !other._tracks) continue
        const all = other._all(), gone = all.filter(x => x.t === t && K(x).some(k => keys.has(k)))
        if (gone.length) {
          // kept only so revert() can still put back what that tween started from
          other._dropped = (other._dropped || []).concat(gone)
          other._tracks = all.filter(x => !gone.includes(x))
          other._split()
          other.vars.onInterrupt && other.vars.onInterrupt(other)
          if (!other._tracks.length && !other._fK.length) other.kill()
        }
      }
    }
  }

  _render(local) {
    if (!this._tracks) this._init()
    const each = this._each, tracks = this._tracks, ease = this._ease, segEase = this._easeEach
    // without lag every track shares one progress: ease it once
    const p0 = this._dur ? local / this._dur : local, e0 = each == null ? ease(p0) : 0
    const fT = this._fT, fK = this._fK, ab = this._fAB, one = this._fOne
    for (let n = 0, m = 0; n < fK.length; n++, m += 3) (one ? fT : fT[n])[fK[n]] = Math.round((ab[m] + (ab[m + 1] - ab[m]) * e0) * 1e4) / 1e4
    for (let n = 0; n < tracks.length; n++) {
      const tr = tracks[n]
      let p = p0, e = e0
      if (each != null) { p = each ? Math.min(Math.max((local - this._offsets[tr.i]) / each, 0), 1) : 1; e = ease(p) }
      if (tr.render) { tr.render(e, p); continue }
      let v, mid
      if (!tr.kf) v = Math.round((tr.a + (tr.b - tr.a) * e) * 1e4) / 1e4
      else {
        const kf = tr.kf
        let j = 1
        while (j < kf.length - 1 && e > kf[j][0]) j++
        const a0 = kf[j - 1][0], b0 = kf[j][0]
        const seg = b0 > a0 ? (e - a0) / (b0 - a0) : 1
        v = mix(kf[j - 1][1], kf[j][1], segEase ? segEase(seg) : seg)
      }
      if (tr.mod) v = tr.mod(v, tr.t)
      if (tr.rnd) v = tr.rnd(v)
      if (tr.direct) tr.t[tr.k] = v
      // p % 1 > 0: mid-way (p is 0…1), where a transform goes 3D; reaching an end writes again even with the same value
      else if ((mid = p % 1 > 0) !== tr.mid || v !== tr.last) { tr.last = v; tr.mid = mid; tr.w ? tr.w(v, mid) : tr.ad.set(tr.t, tr.k, v) }
    }
  }

  _complete() {
    const c = this.vars.clearProps
    if (c && this._tracks) {
      // what each property was before this tween touched it, so clearing one transform component
      // (unlike the others) can go back to it instead of a hardcoded neutral
      const orig = new Map()
      for (const tr of this._all()) { let o = orig.get(tr.t); if (!o) orig.set(tr.t, o = {}); o[tr.k] = tr.orig }
      for (const t of this._targets) { const ad = adapterFor(t); ad.clear && ad.clear(t, c, orig.get(t)) }
    }
    if (!this._parent) for (const t of this._targets) unreg(t, this)
    super._complete()
  }

  kill() {
    for (const t of this._targets) unreg(t, this)
    return super.kill()
  }

  // put back what the tracks started from (revert without the kill)
  _undo() {
    const all = (this._tracks ? this._all() : []).concat(this._dropped || [])
    // newest first, so the oldest snapshot of a property is the one that sticks
    for (let i = all.length; i--;) {
      const tr = all[i]
      if (tr.revert) tr.revert()
      else if (tr.snap) tr.ad.restore(tr.t, tr.snap)
      else tr.ad.set(tr.t, tr.k, tr.orig)
    }
  }

  revert() { this._undo(); return this.kill() }

  invalidate() {
    this._prevState = this._tracks && this._tracks.map(tr => ({ t: tr.t, k: tr.k, last: tr.last, mid: tr.mid }))
    this._tracks = null
    return this
  }
}

export function createTween(targets, vars = {}, mode = 'to', ctx = {}) {
  const tw = new Tween(targets, vars, mode, ctx)
  // tw.vars already has defaults.immediateRender merged in; vars (this call's own) would miss it
  const ir = tw.vars.immediateRender ?? (mode !== 'to')
  if (ir) { tw._render(0); tw._tTime = 0 }
  // module options (scroll…) run after the first render: a zone measures the element as it is drawn
  const o = tw.vars
  for (const k in o) { const h = optionHandler(k); h && h(tw, o[k], ctx) }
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
