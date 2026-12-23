import { addRoot, track, batch, engine } from './engine.js'

// time inside one cycle with repeat / repeatDelay / yoyo → [local time, iteration]
export function cycle(t, dur, repeat, repeatDelay, yoyo) {
  const total = repeat < 0 ? Infinity : dur * (repeat + 1) + repeatDelay * repeat
  if (t >= total) return [yoyo && repeat % 2 ? 0 : dur, repeat]
  const len = dur + repeatDelay
  let iter = len > 0 ? Math.floor(t / len) : 0, local = t - iter * len
  // exactly on a boundary (or a float hair past it) the loop that just ended shows its end
  if (iter > 0 && local < 1e-8) { iter--; local = dur }
  if (local > dur) local = dur
  if (yoyo && iter % 2) local = dur - local
  return [local, iter]
}

// while silent (seek, jumps between loops) no callbacks fire
let silent = 0
export const isSilent = () => silent > 0
// onStart fires before this animation's own first render of the frame: flush after it, so whatever DOM write
// it makes by hand is visible to what renders next (a child reading layout this same frame). Every other
// callback fires after this frame's own values are already queued: flush before it, so the callback's own
// edit is the last word instead of being overwritten by that queued, now-stale value.
const call = (a, name) => {
  if (silent) return
  const f = a.vars[name]
  if (!f) return
  if (name === 'onStart') { f(a); engine.flush() } else { engine.flush(); f(a) }
}

export class Animation {
  constructor(vars = {}) {
    // every field is declared here, in one order, so instances keep one shape;
    // the ones read every frame come first and sit together in memory
    this._root = false
    this._paused = !!vars.paused
    this._reversed = false
    this._ts = 1
    this._clock = 0
    this._delay = vars.delay || 0
    this._dur = 0
    this._repeat = vars.repeat || 0
    this._repeatDelay = vars.repeatDelay || 0
    this._yoyo = !!vars.yoyo
    this._tTime = 0
    this._iter = 0
    this._zs = 0
    this._onUpdate = vars.onUpdate || null
    this._tracks = null // tween state, declared here to stay in the hot block
    this._fT = null // fast path: targets, keys and [from, to] pairs in one flat array
    this._fK = null
    this._fAB = null
    this._fOne = false // fast path: one target
    this._ease = null
    this._each = null
    this._parent = null
    this._cleanups = null
    this._done = false
    this._promise = null
    this._resolve = null
    this._dropped = null
    this.vars = vars
    this._start = 0
    this._listed = false
    track(this)
  }

  get duration() { return this._dur }
  get totalDuration() {
    return this._repeat < 0 ? Infinity : this._dur * (this._repeat + 1) + this._repeatDelay * this._repeat
  }
  get paused() { return this._paused }
  get reversed() { return this._reversed }

  get totalTime() { return this._tTime }
  set totalTime(t) { this._seekTotal(t) }
  get time() { return cycle(this._tTime, this._dur, this._repeat, this._repeatDelay, false)[0] }
  set time(t) {
    const len = this._dur + this._repeatDelay
    this._seekTotal(Math.min(this._iter, Math.max(this._repeat, 0)) * len + t)
  }
  get progress() { return this._dur ? cycle(this._tTime, this._dur, this._repeat, this._repeatDelay, this._yoyo)[0] / this._dur : 1 }
  set progress(p) { this.time = p * this._dur }
  get totalProgress() { const d = this.totalDuration; return d ? this._tTime / d : 1 }
  set totalProgress(p) { this._seekTotal(p * this.totalDuration) }
  get iteration() { return this._iter }
  set iteration(n) { this._seekTotal(n * (this._dur + this._repeatDelay) + this.time) }
  get timeScale() { return this._ts }
  set timeScale(v) {
    // a sequence child changed mid-flight keeps its place: its start moves so that what it has
    // played at the old rate is what it would have played at the new one
    const p = this._parent, raw = p && p._lastLocal - this._start, t = raw * this._ts
    if (v > 0 && t > 0 && t < this.totalDuration) this._start = p._lastLocal - t / v
    this._ts = v
    // a sequence child: its parents' cached duration depends on how long this now takes
    for (let p = this._parent; p; p = p._parent) p._dur = p._end()
  }

  _seekTotal(t) {
    this._clock = this._delay + t
    silent++
    try { batch(() => this._setTotal(t, true)) } finally { silent-- }
    if (!this._paused) this._activate()
  }

  _activate() {
    if (this._parent) return
    this._root = true
    addRoot(this)
  }

  // root animations only: called by the engine
  _advance(dt) {
    if (this._paused) return
    const dir = this._reversed ? -1 : 1
    this._clock += dt * this._ts * dir
    const total = this._repeat ? this.totalDuration : this._dur
    let t = this._clock - this._delay
    // float sums of dt land a hair short of the ends
    if (total) {
      t = Math.min(Math.max(t, 0), total)
      if (total - t < 1e-8) t = total
      else if (t < 1e-8) t = 0
    } else if (Math.abs(t) < 1e-8) t = 0 // zero length: negative means still in its delay
    const stop = total && this._limit ? this._limit(this._tTime, t) : null // only sequences have pauses
    if (stop != null) { t = stop; this._clock = this._delay + t; this._paused = true; this._root = false }
    this._setTotal(t, false)
    if (dir > 0 ? t >= total : t <= 0 && this._clock - this._delay < 1e-8) this._root = false
  }

  // move to total time t, render, fire callbacks
  _setTotal(t, force) {
    const total = this._repeat ? this.totalDuration : this._dur
    if (!total) return this._setZero(t >= 0 ? 1 : 0, force)
    t = Math.min(Math.max(t, 0), total)
    // a parent sums float durations (e.g. 1.1 + 0.8): a child's local time can land a hair short of its own end
    if (total - t < 1e-8) t = total
    else if (t < 1e-8) t = 0
    const prev = this._tTime
    if (t === prev && !force) return
    let local = t, iter = 0
    if (this._repeat) [local, iter] = cycle(t, this._dur, this._repeat, this._repeatDelay, this._yoyo)
    const prevIter = this._iter
    this._tTime = t
    this._iter = iter
    if (prev === 0 && t > 0) call(this, 'onStart')
    if (iter !== prevIter) {
      // crossing into another loop: finish the one we leave, then jump silently to where the new one begins
      const d = this._dur, yo = this._yoyo, end = i => yo && i % 2 ? 0 : d, start = i => yo && i % 2 ? d : 0
      const fwd = iter > prevIter
      this._render(fwd ? end(prevIter) : start(prevIter), t, force, prev)
      silent++
      try { this._render(fwd ? start(iter) : end(iter), t, force, prev) } finally { silent-- }
    }
    this._render(local, t, force, prev)
    if (this._onUpdate && !silent) { engine.flush(); this._onUpdate(this) }
    if (iter !== prevIter && t < total && t > 0) call(this, 'onRepeat')
    if (t >= total && prev < total) this._complete()
    else if (t === 0 && prev > 0) call(this, 'onReverseComplete')
  }

  // zero-length animations (set, call): before (0) or after (1) their moment
  _setZero(s, force) {
    const prev = this._zs || 0
    if (s === prev && !force) return
    this._zs = s
    if (s && !prev) call(this, 'onStart')
    this._render(s, s, force, prev)
    call(this, 'onUpdate')
    if (s && !prev) this._complete()
    else if (!s && prev) call(this, 'onReverseComplete')
  }

  _complete() {
    call(this, 'onComplete')
    this._done = true
    this._resolve && this._resolve()
  }


  // subclasses: draw the state for local time (inside the iteration) / total time
  _render() {}

  play() { this._paused = false; this._reversed = false; this._activate(); return this }
  pause() { this._paused = true; this._root = false; return this }
  resume() { this._paused = false; this._activate(); return this } // keeps the direction
  reverse() {
    this._paused = false
    this._reversed = true
    this._clock = this._delay + this._tTime
    this._activate()
    return this
  }
  restart() {
    this._reversed = false
    this._paused = false
    this._seekTotal(0)
    return this
  }
  seek(t) { this._seekTotal(t); return this }
  // a sequence child has no _root of its own, and its own _paused is inert (the parent drives it either way):
  // active means its parent chain is, and the playhead is currently inside it
  isActive() {
    if (!this._parent) return this._root && !this._paused
    const within = this._dur ? this._tTime > 0 && this._tTime < this.totalDuration : this._zs === 1
    return within && this._parent.isActive()
  }

  addCleanup(fn) { (this._cleanups ||= []).push(fn) }
  kill() {
    this._root = false
    this._paused = true
    const c = this._cleanups
    this._cleanups = null
    if (c) for (const f of c) f()
    this._parent && this._parent.remove(this)
    return this
  }
  revert() { this.kill(); return this }
  invalidate() { return this }

  then(res, rej) {
    if (!this._promise) {
      this._promise = new Promise(r => { this._resolve = r })
      if (this._done) this._resolve()
    }
    // ponytail: resolve with undefined, not the thenable itself, or await would loop forever
    return this._promise.then(() => res && res(), rej)
  }
}
