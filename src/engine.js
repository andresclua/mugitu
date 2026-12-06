// One frame loop for everything. Phases: read → roots (animations) → update → flush → render.
const jobs = { read: [], update: [], render: [] }
const roots = []
const flushers = []
let raf = 0, last = -1, acc = 0, collector = null, ticking = false

const hasRaf = () => typeof requestAnimationFrame === 'function'
const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now())
const busy = () => roots.length || jobs.read.length || jobs.update.length || jobs.render.length

const run = (list, dt) => {
  for (let i = list.length; i--;) if (list[i] && list[i](dt) === false) list.splice(i, 1)
}
const remove = (list, x) => { const i = list.indexOf(x); if (i >= 0) list.splice(i, 1) }

export const engine = {
  time: 0,
  timeScale: 1,
  fps: 0,
  lagSmoothing: 0.5,
  manual: false,
  add(fn, phase = 'update') {
    const list = jobs[phase]
    list.push(fn)
    wake()
    const off = () => remove(list, fn)
    track({ revert: off })
    return off
  },
  tick,
  flush() { for (let i = 0; i < flushers.length; i++) flushers[i]() },
  // the body of the automatic loop; t in ms
  _frame(t) {
    raf = 0
    let dt = last < 0 ? 1 / 60 : (t - last) / 1000
    last = t
    if (dt > engine.lagSmoothing || dt < 0) dt = 1 / 60
    if (engine.fps) {
      acc += dt
      if (acc < 1 / engine.fps - 0.002) return schedule()
      dt = acc; acc = 0
    }
    tick(dt)
    if (busy()) schedule()
  }
}

export const inTick = () => ticking

// a seek renders every child, then writes once: one transform per element instead of one per part
export function batch(fn) {
  if (ticking) return fn()
  ticking = true
  try { fn() } finally { ticking = false; engine.flush() }
}

function tick(dt) {
  ticking = true
  try { step(dt) } finally { ticking = false }
}

function step(dt) {
  dt *= engine.timeScale
  engine.time += dt
  run(jobs.read, dt)
  const n = roots.length
  for (let i = 0; i < n; i++) roots[i]._root && roots[i]._advance(dt)
  for (let i = roots.length; i--;) if (!roots[i]._root) { roots[i]._listed = false; roots.splice(i, 1) }
  run(jobs.update, dt)
  engine.flush()
  run(jobs.render, dt)
  engine.flush() // writes queued by render jobs (canvas, setter…) land this frame
}

function schedule() {
  if (raf || engine.manual) return
  raf = hasRaf() ? requestAnimationFrame(engine._frame) : setTimeout(() => engine._frame(now()), 16)
}

export function wake() {
  if (raf || engine.manual) return
  last = -1
  schedule()
}

export function addRoot(anim) {
  if (!anim._listed) { anim._listed = true; roots.push(anim) }
  wake()
}

export function addFlusher(fn) {
  flushers.push(fn)
  return () => remove(flushers, fn)
}

// scope hook: scope.js sets the collector; anything with revert() created now is collected
export const setCollector = fn => { const prev = collector; collector = fn; return prev }
export const track = x => { collector && collector(x) }

// tests only
export function _reset() {
  for (const k in jobs) jobs[k].length = 0
  roots.length = 0
  last = -1; acc = 0
}
export const _stats = () => ({ roots: roots.length })
