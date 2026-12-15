import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { tweenTo, tweenFrom, tweenFromTo, set, defaults, engine } from '../src/index.js'
import { fresh, run, near as n } from './helpers.js'

const near = (a, b, e) => n(assert, a, b, e)
beforeEach(fresh)

test('tweenTo linear', () => {
  const o = { x: 0 }; let done = 0
  tweenTo(o, { x: 100, duration: 1, easing: 'linear', onComplete: () => done++ })
  engine.tick(0.5)
  near(o.x, 50)
  run(1)
  assert.equal(o.x, 100); assert.equal(done, 1)
})

test('defaults: 0.5 s out1 (power1.out, like the reference), and defaults() changes them', () => {
  const o = { x: 0 }
  const t = tweenTo(o, { x: 100 })
  assert.equal(t.duration, 0.5)
  engine.tick(0.25)
  near(o.x, 75)
  defaults({ duration: 2 })
  try { assert.equal(tweenTo({ x: 0 }, { x: 1 }).duration, 2) } finally { defaults({ duration: 0.5 }) }
})

test('tweenFrom renders the start at once and returns to the current value', () => {
  const o = { x: 10 }
  tweenFrom(o, { x: 0, duration: 1, easing: 'linear' })
  assert.equal(o.x, 0)
  run(1); assert.equal(o.x, 10)
  const p = { x: 10 }
  tweenFrom(p, { x: 0, immediateRender: false })
  assert.equal(p.x, 10)
})

test('tweenFromTo starts at the first value', () => {
  const o = { x: 0 }
  tweenFromTo(o, { x: [10, 20], duration: 1, easing: 'linear' })
  assert.equal(o.x, 10)
  engine.tick(0.5); near(o.x, 15)
})

test('array keyframes', () => {
  const o = { y: 5 }
  tweenTo(o, { y: [0, -120, 0], duration: 1, easing: 'linear' })
  engine.tick(0.25); near(o.y, -60)
  engine.tick(0.25); near(o.y, -120)
  run(0.5); near(o.y, 0)
})

test('percent keyframes with easingEach', () => {
  const o = { y: 0 }
  tweenTo(o, { keyframes: { '50%': { y: -40 }, '100%': { y: 0 } }, easingEach: 'linear', easing: 'linear', duration: 1 })
  engine.tick(0.25); near(o.y, -20)
  engine.tick(0.5); near(o.y, -20)
})

test('relative and function values', () => {
  const o = { x: 10, y: 10 }
  tweenTo(o, { x: '+=50', y: '*=2', duration: 1 }); run(1)
  assert.equal(o.x, 60); assert.equal(o.y, 20)
  const list = [{ v: 0 }, { v: 0 }, { v: 0 }]
  tweenTo(list, { v: i => i * 10, duration: 0.1 }); run(0.1)
  assert.deepEqual(list.map(x => x.v), [0, 10, 20])
})

test('lag adds to the total duration', () => {
  const t = tweenTo([{ x: 0 }, { x: 0 }, { x: 0 }], { x: 1, duration: 1, lag: 0.1 })
  near(t.totalDuration, 1.2, 1e-9)
})

test('repeat, yoyo and repeatDelay', () => {
  const o = { x: 0 }; let reps = 0
  const t = tweenTo(o, { x: 100, duration: 1, repeat: 1, yoyo: true, repeatDelay: 0.5, easing: 'linear', onRepeat: () => reps++ })
  near(t.totalDuration, 2.5, 1e-9)
  run(1.75); near(o.x, 75)
  assert.equal(t.iteration, 1)
  run(0.75); assert.equal(o.x, 0); assert.equal(reps, 1)
})

test('modify and round', () => {
  const a = { x: 0 }
  tweenTo(a, { x: 15, duration: 1, easing: 'linear', modify: { x: v => v % 10 } }); engine.tick(0.8)
  near(a.x, 2)
  const b = { x: 0 }
  tweenTo(b, { x: 10, duration: 1, easing: 'linear', round: 'x' }); engine.tick(0.33)
  assert.equal(b.x, 3)
  const c = { x: 0 }
  tweenTo(c, { x: 20, duration: 1, easing: 'linear', round: { x: 5 } }); engine.tick(0.4)
  assert.equal(c.x, 10)
})

test('control: pause, progress, reverse, timeScale, await', async () => {
  const o = { x: 0 }; let back = 0
  const t = tweenTo(o, { x: 100, duration: 1, easing: 'linear', onReverseComplete: () => back++ })
  engine.tick(0.2); t.pause(); engine.tick(0.5); near(o.x, 20)
  t.progress = 0.5; near(o.x, 50)
  t.reverse(); run(0.5); assert.equal(o.x, 0); assert.equal(back, 1)
  const p = { x: 0 }
  const u = tweenTo(p, { x: 1, duration: 1 }); u.timeScale = 2
  let resolved = false
  u.then(() => { resolved = true })
  run(0.5)
  await null
  assert.equal(p.x, 1); assert.ok(resolved)
})

test('overwrite takes the same property from a running tween', () => {
  const o = { x: 0, y: 0 }; let cut = 0
  tweenTo(o, { x: 100, y: 100, duration: 1, easing: 'linear', onInterrupt: () => cut++ })
  engine.tick(0.5)
  tweenTo(o, { x: 0, duration: 0.5, easing: 'linear' })
  run(0.5)
  assert.equal(o.x, 0); near(o.y, 100); assert.equal(cut, 1)
  const p = { x: 0 }
  tweenTo(p, { x: 100, duration: 1, easing: 'linear' }); engine.tick(0.5)
  tweenTo(p, { x: 0, duration: 1, easing: 'linear', overwrite: false }); engine.tick(0.5)
  near(p.x, 50) // both write; the second reads 100 as its start and writes last
})

test('invalidate + restart reads the start again', () => {
  const o = { x: 0 }
  const t = tweenTo(o, { x: 100, duration: 1, easing: 'linear' }); run(1)
  o.x = 50; t.invalidate(); t.restart(); engine.tick(0.5)
  near(o.x, 75)
})

test('a selector that matches nothing does not throw and completes', () => {
  let done = 0
  tweenTo('.missing', { x: 1, duration: 0.2, onComplete: () => done++ }); run(0.2)
  assert.equal(done, 1)
})

test('killing in onUpdate does not break an earlier tween', () => {
  const a = { x: 0 }, b = { x: 0 }
  tweenTo(a, { x: 100, duration: 1, easing: 'linear' })
  tweenTo(b, { x: 100, duration: 1, onUpdate: t => t.kill() })
  engine.tick(0.5); engine.tick(0.25)
  near(a.x, 75)
})

test('a tween created in onComplete starts counting on the next tick', () => {
  const o = { x: 0 }
  tweenTo({ v: 0 }, { v: 1, duration: 0.5, onComplete: () => tweenTo(o, { x: 100, duration: 1, easing: 'linear' }) })
  engine.tick(0.5); assert.equal(o.x, 0)
  engine.tick(0.5); near(o.x, 50)
})

test('set writes at once', () => {
  const o = { x: 0 }; set(o, { x: 7 }); assert.equal(o.x, 7)
})

test('a module key used without its import throws', () => {
  assert.throws(() => tweenTo({}, { trace: 1 }), { message: "Use of 'trace' needs: import 'mugitu/svg'" })
})

test('with lag, repeat replays the whole group (first target waits for the last)', () => {
  const os = [{ x: 0 }, { x: 0 }, { x: 0 }]; let reps = 0
  const t = tweenTo(os, { x: 100, duration: 1, lag: 0.2, repeat: 1, yoyo: true, easing: 'linear', onRepeat: () => reps++ })
  near(t.totalDuration, 2.8, 1e-9)
  run(1.2); assert.equal(os[0].x, 100); near(os[2].x, 80)
  run(0.2); assert.equal(os[0].x, 100); assert.equal(reps, 0)
  run(0.2); assert.equal(reps, 1); near(os[2].x, 80)
})

// ---- fast path in flat arrays (tween ligero) ----
const lin = { duration: 1, easing: 'linear' }
test('partial overwrite of a fast tween keeps the rest and revert restores all', () => {
  const o = { x: 0, y: 0, r: 0 }, a = tweenTo(o, { x: 100, y: 50, r: 360, ...lin })
  engine.tick(0.5)
  tweenTo(o, { x: -10, ...lin })
  engine.tick(0.1)
  near(o.y, 30); near(o.r, 216)
  a.revert()
  assert.deepEqual([o.x, o.y, o.r], [0, 0, 0])
})
test('tweens sharing keys: overwriting one leaves the other’s keys alone', () => {
  const p = { x: 0, y: 0 }, q = { x: 0, y: 0 }
  tweenTo(p, { x: 100, y: 100, ...lin }); tweenTo(q, { x: 100, y: 100, ...lin })
  engine.tick(0.1)
  tweenTo(p, { x: 0, ...lin })
  engine.tick(0.4)
  near(q.x, 50); near(q.y, 50); near(p.y, 50)
})
test('several targets with fast props write all of them', () => {
  const a = { x: 0 }, b = { x: 0 }
  tweenTo([a, b], { x: 10, ...lin }); engine.tick(0.5)
  near(a.x, 5); near(b.x, 5)
})
test('invalidate reads the start values again', () => {
  const o = { x: 0 }, tw = tweenTo(o, { x: 10, ...lin })
  engine.tick(1)
  o.x = 20
  tw.invalidate().restart()
  engine.tick(0.5)
  near(o.x, 15)
})

test('a named color tweens like any color', () => {
  const o = { c: 'red' }
  tweenTo(o, { c: 'blue', duration: 1, easing: 'linear' })
  engine.tick(0.5)
  assert.equal(o.c, 'rgba(128, 0, 128, 1)')
})
