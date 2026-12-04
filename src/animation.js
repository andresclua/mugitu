import { addRoot, track } from './engine.js'

// time inside one cycle with repeat / repeatDelay / yoyo → [local time, iteration]
export function cycle(t, dur, repeat, repeatDelay, yoyo) {
  const total = repeat < 0 ? Infinity : dur * (repeat + 1) + repeatDelay * repeat
  if (t >= total) return [yoyo && repeat % 2 ? 0 : dur, repeat]
  const len = dur + repeatDelay
  let iter = len > 0 ? Math.floor(t / len) : 0, local = t - iter * len
  if (local > dur) local = dur
  if (yoyo && iter % 2) local = dur - local
  return [local, iter]
}

const call = (a, name) => { const f = a.vars[name]; f && f(a) }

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
    this._ease = null
    this._each = null
    this._segEase = false
    this._parent = null
    this.vars = vars
    this._start = 0
    this._cleanups = null
    this._listed = false
    this._done = false
    this._killed = false
    this._promise = null
    this._resolve = null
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
  set timeScale(v) { this._ts = v }

  _seekTotal(t) {
    this._clock = this._delay + t
    this._setTotal(t, true)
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
    const total = this.totalDuration
    let t = Math.min(Math.max(this._clock - this._delay, 0), total)
    // float sums of dt land a hair short of the ends
    if (total - t < 1e-8) t = total
    else if (t < 1e-8) t = 0
    const stop = this._limit(this._tTime, t)
    if (stop != null) { t = stop; this._clock = this._delay + t; this._paused = true }
    this._setTotal(t, false)
    if (dir > 0 ? t >= total : t <= 0 && this._clock - this._delay < 1e-8) this._root = false
  }

  // move to total time t, render, fire callbacks
  _setTotal(t, force) {
    const total = this.totalDuration
    if (!total) return this._setZero(t >= 0 ? 1 : 0, force)
    t = Math.min(Math.max(t, 0), total)
    const prev = this._tTime
    if (t === prev && !force) return
    let local = t, iter = 0
    if (this._repeat) [local, iter] = cycle(t, this._dur, this._repeat, this._repeatDelay, this._yoyo)
    const prevIter = this._iter
    this._tTime = t
    this._iter = iter
    if (prev === 0 && t > 0) call(this, 'onStart')
    this._render(local, t, force, prev)
    this._onUpdate && this._onUpdate(this)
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
    this._resolve && this._resolve()
    this._done = true
  }

  // subclasses: a time to stop at between two times (sequence pauses), or null
  _limit() { return null }

  // subclasses: draw the state for local time (inside the iteration) / total time
  _render() {}

  play() { this._paused = false; this._reversed = false; this._activate(); return this }
  pause() { this._paused = true; return this }
  resume() { return this.play() }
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
  isActive() { return this._root && !this._paused }

  addCleanup(fn) { (this._cleanups ||= []).push(fn) }
  kill() {
    this._root = false
    this._paused = true
    this._killed = true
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
