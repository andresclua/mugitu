// Final-review fix pass: each test reproduces a reviewer finding or an owner decision.
import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { tweenTo, sequence, scope, kill, engine } from '../src/index.js'
import { _stats } from '../src/engine.js'
import { getEasing } from '../src/easing.js'
import { lagFn } from '../src/lag.js'
import { fresh, run, near as n } from './helpers.js'

const near = (a, b, e) => n(assert, a, b, e)
beforeEach(fresh)
const lin = { duration: 1, easing: 'linear' }

test('repeating sequence fires child callbacks once per loop', () => {
  const log = []
  sequence({ repeat: 2 })
    .tweenTo({ v: 0 }, { v: 1, ...lin, onComplete: () => log.push('done') })
    .call(() => log.push('mid'), 0.5)
    .call(() => log.push('end'), 1)
  run(3.1)
  assert.equal(log.filter(x => x === 'mid').length, 3)
  assert.equal(log.filter(x => x === 'end').length, 3)
  assert.equal(log.filter(x => x === 'done').length, 3)
})

test('overwrite reaches every running tween on the target', () => {
  const o = { x: 0, y: 0 }; let cut = 0
  tweenTo(o, { x: 100, ...lin })
  tweenTo(o, { y: 100, ...lin, onInterrupt: () => cut++ })
  engine.tick(0.5)
  tweenTo(o, { x: 0, y: 0, ...lin })
  run(1)
  assert.equal(cut, 1); assert.equal(o.y, 0)
})

test('revert after an overwrite returns to the very first value', () => {
  const o = { x: 0 }
  const s = scope(() => { tweenTo(o, { x: 100, ...lin }) })
  engine.tick(0.5)
  s.add(() => tweenTo(o, { x: 200, ...lin }))
  engine.tick(0.1) // the first one is still running: it gets overwritten
  s.revert()
  assert.equal(o.x, 0)
})

test('labels with digits and hyphens', () => {
  const s = sequence({ paused: true }).label('step2', 0.5).tweenTo({ v: 0 }, { v: 1, ...lin }, 'step2')
    .label('my-label', 2).tweenTo({ v: 0 }, { v: 1, ...lin }, 'my-label+=1')
  assert.deepEqual(s.children.map(c => c._start), [0.5, 3])
  assert.equal(s.labels.step, undefined)
})

test('zero-duration tween and call-only sequence respect delay', () => {
  const o = { x: 0 }; let called = 0
  tweenTo(o, { x: 5, duration: 0, delay: 1 })
  sequence({ delay: 1 }).call(() => called++)
  run(0.5); assert.equal(o.x, 0); assert.equal(called, 0)
  run(0.6); assert.equal(o.x, 5); assert.equal(called, 1)
})

test('a paused root leaves the frame loop', () => {
  const s = sequence().tweenTo({ v: 0 }, { v: 1, ...lin })
  s.playTo(0.2); run(0.5)
  assert.equal(_stats().roots, 0)
  const t = tweenTo({ v: 0 }, { v: 1, ...lin }); t.pause(); engine.tick(0.1)
  assert.equal(_stats().roots, 0)
  t.play(); assert.equal(_stats().roots, 1)
})

test('a child killing itself does not skip its sibling', () => {
  const b = { x: 0 }
  sequence()
    .tweenTo({ v: 0 }, { v: 1, ...lin, onUpdate: t => t.kill() })
    .tweenTo(b, { x: 100, ...lin }, 0)
  engine.tick(1 / 60); near(b.x, 100 / 60)
})

test('addPause stops on every loop of a repeating sequence', () => {
  const s = sequence({ repeat: 1 }).tweenTo({ v: 0 }, { v: 1, ...lin }).addPause(0.5)
  run(1); near(s.totalTime, 0.5); s.play()
  run(2); near(s.totalTime, 1.5)
})

test('seek and playTo from do not fire the calls they jump over', () => {
  let n = 0
  const s = sequence({ paused: true }).tweenTo({ v: 0 }, { v: 1, duration: 2 }).call(() => n++, 1).label('a', 1.5)
  s.seek(1.8); s.seek(0.2); s.playTo(2, { from: 'a' }); run(1)
  assert.equal(n, 0)
})

test('Expo matches the reference curve', () => {
  const f = getEasing('inExpo')
  near(f(0.5), 0.0234375, 1e-9); near(f(0.25), 0.0015641734, 1e-9)
  near(getEasing('outExpo')(0.5), 1 - 0.0234375, 1e-9)
  near(getEasing('inOutExpo')(0.25), 0.01171875, 1e-9)
})

test('lag each spreads like the reference', () => {
  const L = (o, n) => { const t = Array.from({ length: n }, () => ({})); const f = lagFn(o); return t.map((x, i) => +f(i, x, t).toFixed(4)) }
  assert.deepEqual(L({ each: 0.1, from: 'center' }, 5), [0.4, 0.2, 0, 0.2, 0.4])
  assert.deepEqual(L({ each: 0.1, from: 'center' }, 4), [0.3, 0, 0, 0.3])
  assert.deepEqual(L({ each: 0.1, from: 1 }, 6), [0.125, 0, 0.125, 0.25, 0.375, 0.5])
  assert.deepEqual(L({ each: 0.1, from: 'end' }, 5), [0.4, 0.3, 0.2, 0.1, 0])
  assert.deepEqual(L({ total: 1, from: 'center' }, 5), [1, 0.5, 0, 0.5, 1])
  assert.deepEqual(L({ each: 0.1, grid: [3, 3], from: 'start' }, 9), [0, 0.0927, 0.1954, 0.0927, 0.15, 0.2342, 0.1954, 0.2342, 0.3])
  assert.deepEqual(L({ each: 0.1, grid: [3, 3], from: 0 }, 9), [0, 0.1061, 0.2121, 0.1061, 0.15, 0.2372, 0.2121, 0.2372, 0.3])
  assert.deepEqual(L({ each: 0.1, grid: [4, 2], from: 'center' }, 8), [0.4, 0.4, 0, 0, 0, 0, 0.4, 0.4])
  assert.deepEqual(L({ each: 0.1, grid: [5, 3], from: 'center' }, 15), [0.5, 0.4472, 0.5, 0.3162, 0.2236, 0.3162, 0.2236, 0, 0.2236, 0.3162, 0.2236, 0.3162, 0.5, 0.4472, 0.5])
  assert.deepEqual(L({ each: 0.1, grid: [3, 3], from: 'start', axis: 'x' }, 9), [0, 0.15, 0.3, 0, 0.15, 0.3, 0, 0.15, 0.3])
  assert.deepEqual(L({ each: 0.1, grid: [1, 5], from: 'start' }, 5), [0, 0.1144, 0.2411, 0.3702, 0.5])
})

test('lag without from starts at index 0 (first cell on a grid)', () => {
  const t = Array.from({ length: 9 }, () => ({})), f = lagFn({ each: 0.1, grid: [3, 3] })
  near(f(1, null, t), 0.1061, 1e-4)
})

test('a call exactly on a frame boundary fires on that frame', () => {
  let n = 0
  sequence().tweenTo({ v: 0 }, { v: 1, duration: 1 }).call(() => n++, 0.5)
  run(0.5); assert.equal(n, 1)
})

test('at the exact end of a loop the loop shows its end', () => {
  const o = { x: 0 }
  const s = sequence({ repeat: 2, paused: true }).tweenTo(o, { x: 100, ...lin })
  s.seek(1); assert.equal(o.x, 100); assert.equal(s.iteration, 0)
  s.seek(2); assert.equal(o.x, 100)
})

test('resume keeps the direction (reverse, pause, resume plays backwards), like the reference', () => {
  const o = { x: 0 }
  const tw = tweenTo(o, { x: 100, duration: 1, easing: 'linear' })
  run(0.5); tw.reverse(); run(0.1); tw.pause(); tw.resume(); run(0.1)
  near(o.x, 30)
  assert.equal(tw.reversed, true)
})

test('a completed tween restarted after invalidate overwrites a tween that runs now', () => {
  const o = { x: 0 }
  const a = tweenTo(o, { x: 100, ...lin }); engine.tick(1.1)
  const b = tweenTo(o, { x: 50, duration: 5, easing: 'linear' }); engine.tick(0.1)
  a.invalidate().restart(); engine.tick(0.5)
  assert.equal(b.isActive(), false)
})

// Diego's bug report (mugitu 0.0.5), confirmed and fixed:

test('a sequence child whose summed start+duration lands a float hair short of its own end still completes (bug #1)', () => {
  const o = { opacity: 0 }
  let done = false
  sequence().tweenTo(o, { opacity: 1, duration: 0.8, onComplete: () => { done = true } }, 1.1)
  run(1.9)
  assert.equal(done, true)
  assert.equal(o.opacity, 1)
})

test('defaults.immediateRender reaches tweenFrom children of a sequence (bug #7)', () => {
  const a = { opacity: 1 }
  sequence({ paused: true, defaults: { immediateRender: false } }).tweenFrom(a, { opacity: 0, duration: 0.2 }, 1)
  assert.equal(a.opacity, 1) // untouched until its turn, not snapped to its "from" value on creation
})

test('add(undefined/false/null) is a no-op instead of throwing (bug #10)', () => {
  const tl = sequence()
  assert.doesNotThrow(() => tl.add(undefined).add(null).add(false))
  assert.equal(tl.children.length, 0)
})

// GSAP-migration bug report (mugitu 0.0.8, issue #1), confirmed and fixed:

test('"<15%" starts a tween 15% into the previous one (issue #1.1)', () => {
  const s = sequence({ paused: true })
    .tweenTo({ x: 0 }, { x: 1, duration: 2, easing: 'linear' })
    .tweenTo({ x: 0 }, { x: 1, duration: 1, easing: 'linear' }, '<15%')
  assert.equal(s.children[1]._start, 0.3)
})

test('a sequence child\'s own timeScale speeds it up and shrinks its footprint (issue #1.2)', () => {
  const root = sequence({ paused: true })
  const child = sequence({ paused: true }).tweenTo({ x: 0 }, { x: 1, duration: 2, easing: 'linear' })
  root.add(child)
  child.timeScale = 4
  assert.equal(root.duration, 0.5) // 2s / 4, not 2s
  root.seek(0.25)
  near(child.children[0]._tTime, 1) // halfway through its own 2s at 4x after 0.25 parent-seconds
})

test('a sequence child\'s isActive() follows its parent while it plays (issue #1.2)', () => {
  const root = sequence({ paused: true })
  const child = sequence().tweenTo({ x: 0 }, { x: 1, duration: 1, easing: 'linear' })
  root.add(child)
  assert.equal(child.isActive(), false) // not started
  root.play(); run(0.5)
  assert.equal(child.isActive(), true)
  run(0.6)
  assert.equal(child.isActive(), false) // finished
})

test('a sequence child\'s timeScale changed mid-flight keeps its place, both ways (issue #2)', () => {
  const root = sequence()
  const child = sequence().tweenTo({ x: 0 }, { x: 1, duration: 2, easing: 'linear' })
  root.add(child)
  run(0.48)
  near(child.progress, 0.24)
  child.timeScale = 4
  near(root.duration, 0.48 + 1.52 / 4) // what is left of the child, at 4x
  run(1 / 60)
  near(child.progress, (0.48 + 4 / 60) / 2) // one frame at 4x, not a jump to the end
  child.timeScale = 1
  run(1 / 60)
  near(child.progress, (0.48 + 5 / 60) / 2)
  run(2)
  assert.equal(child.progress, 1); assert.equal(root.progress, 1)
})
