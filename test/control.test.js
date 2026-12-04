import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { tweenTo, kill, isAnimating, wait, read, setter, follow, engine } from '../src/index.js'
import { fresh, run, near as n } from './helpers.js'

const near = (a, b, e) => n(assert, a, b, e)
beforeEach(fresh)
const lin = { duration: 1, easing: 'linear' }

test('kill stops and runs cleanups; isAnimating follows', () => {
  const o = { x: 0 }; let cleaned = 0
  const t = tweenTo(o, { x: 100, ...lin }); t.addCleanup(() => cleaned++)
  engine.tick(0.5)
  assert.ok(isAnimating(o))
  kill(o)
  assert.equal(cleaned, 1); assert.ok(!isAnimating(o))
  run(1); near(o.x, 50)
})

test('kill with complete jumps to the end', () => {
  const o = { x: 0 }
  tweenTo(o, { x: 100, ...lin }); engine.tick(0.2)
  kill(o, { complete: true })
  assert.equal(o.x, 100)
})

test('wait calls after the time, can be killed and awaited', async () => {
  let n = 0
  wait(1, () => n++); run(0.9); assert.equal(n, 0); run(0.1); assert.equal(n, 1)
  const w = wait(1, () => n++); w.kill(); run(1); assert.equal(n, 1)
  const p = wait(0.1); let ok = false; p.then(() => { ok = true }); run(0.1); await null; await null
  assert.ok(ok)
})

test('read and setter write without tweens', () => {
  const o = { x: 3 }
  assert.equal(read(o, 'x'), 3)
  setter(o, 'x')(5)
  assert.equal(o.x, 5); assert.ok(!isAnimating(o))
})

test('follow uses one engine job and arrives', () => {
  const o = { x: 0 }
  const go = follow(o, 'x', { duration: 0.3 })
  let jobs = 0
  const realAdd = engine.add
  engine.add = (...a) => { jobs++; return realAdd.apply(engine, a) }
  try { for (let i = 0; i < 10; i++) go(100) } finally { engine.add = realAdd }
  assert.equal(jobs, 1)
  run(2); assert.equal(o.x, 100)
  engine.add = (...a) => { jobs++; return realAdd.apply(engine, a) }
  try { go(50) } finally { engine.add = realAdd }
  assert.equal(jobs, 2) // the old job was removed once it arrived
})

test('one, two, one, no tweens on a target: isAnimating and kill follow', () => {
  const o = { x: 0, y: 0 }
  const a = tweenTo(o, { x: 1, duration: 1 })
  assert.ok(isAnimating(o))
  tweenTo(o, { y: 1, duration: 1 })
  kill(o)
  assert.ok(!isAnimating(o))
  const c = tweenTo(o, { x: 2, duration: 0.5 })
  assert.ok(isAnimating(o) && a.paused)
  engine.tick(0.6)
  assert.ok(!isAnimating(o) && c.progress === 1)
})
