import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { sequence, tweenTo, engine } from '../src/index.js'
import { fresh, run, near as n } from './helpers.js'

const near = (a, b, e) => n(assert, a, b, e)
beforeEach(fresh)
const o = () => ({ x: 0 })
const starts = s => s.children.map(c => +c._start.toFixed(6))
const lin = { duration: 1, easing: 'linear' }

test('positions', () => {
  const s = sequence({ paused: true })
    .tweenTo(o(), { x: 1, ...lin })
    .tweenTo(o(), { x: 1, ...lin })
    .tweenTo(o(), { x: 1, ...lin }, '-=0.5')
    .tweenTo(o(), { x: 1, ...lin }, '+=1')
    .tweenTo(o(), { x: 1, ...lin }, '<')
    .tweenTo(o(), { x: 1, ...lin }, '>')
    .tweenTo(o(), { x: 1, ...lin }, '<0.2')
    .tweenTo(o(), { x: 1, ...lin }, '>-0.1')
    .tweenTo(o(), { x: 1, ...lin }, 3)
  assert.deepEqual(starts(s), [0, 1, 1.5, 3, 3.5, 3.5, 4.5, 4.7, 5.6]) // children are kept sorted by start
  assert.equal(s.duration, 6.6)
})

test('labels in positions; unknown label is created at the end', () => {
  const s = sequence({ paused: true })
    .tweenTo(o(), { x: 1, ...lin })
    .label('fin')
    .tweenTo(o(), { x: 1, ...lin }, 'fin+=1')
    .tweenTo(o(), { x: 1, ...lin }, 'nuevo')
  assert.deepEqual(starts(s), [0, 2, 3])
  assert.equal(s.labels.nuevo, 3)
})

test('defaults apply to children', () => {
  const s = sequence({ defaults: { duration: 2 }, paused: true }).tweenTo(o(), { x: 1 })
  assert.equal(s.duration, 2)
})

test('the sequence plays its children', () => {
  const a = o(), b = o()
  sequence().tweenTo(a, { x: 100, ...lin }).tweenTo(b, { x: 100, ...lin }, '-=0.5')
  run(1.25)
  near(a.x, 100); near(b.x, 75)
})

test('repeat + yoyo of the sequence', () => {
  const a = o()
  const s = sequence({ repeat: 1, yoyo: true }).tweenTo(a, { x: 100, ...lin })
  assert.equal(s.totalDuration, 2)
  run(1.5); near(a.x, 50)
  run(0.5); near(a.x, 0)
})

test('addPause stops there; play() goes on', () => {
  const a = o()
  const s = sequence().tweenTo(a, { x: 100, ...lin }).addPause().tweenTo(a, { x: 200, ...lin })
  run(1.5); near(a.x, 100); assert.ok(s.paused)
  s.play(); run(1); near(a.x, 200)
})

test('playTo with from', () => {
  const a = o()
  const s = sequence({ paused: true }).label('a').tweenTo(a, { x: 100, ...lin }).label('b').tweenTo(a, { x: 200, ...lin })
  s.playTo('b', { from: 'a' })
  run(2); near(a.x, 100); assert.ok(s.paused)
})

test('currentLabel, nextLabel, prevLabel', () => {
  const s = sequence({ paused: true }).label('a').tweenTo(o(), { x: 1, ...lin }).label('b').tweenTo(o(), { x: 1, ...lin }).label('c')
  s.seek(1.5)
  assert.equal(s.currentLabel, 'b'); assert.equal(s.nextLabel(), 'c'); assert.equal(s.prevLabel(), 'a')
})

test('remove, removeLabel, clear recompute the duration', () => {
  const t1 = tweenTo(o(), { x: 1, ...lin, paused: true })
  const s = sequence({ paused: true }).tweenTo(o(), { x: 1, ...lin }).add(t1).label('z')
  assert.equal(s.duration, 2)
  s.remove(t1); assert.equal(s.duration, 1)
  s.removeLabel('z'); assert.equal(s.labels.z, undefined)
  s.clear(); assert.equal(s.duration, 0)
})

test('seek back over a set restores the value', () => {
  const a = { x: 0 }
  const s = sequence({ paused: true }).tweenTo({ v: 0 }, { v: 1, duration: 2 }).set(a, { x: 5 }, 1)
  s.seek(1.5); assert.equal(a.x, 5)
  s.seek(0.5); assert.equal(a.x, 0)
})

test('call fires once forward and once backward', () => {
  let n = 0
  const s = sequence().tweenTo({ v: 0 }, { v: 1, duration: 2 }).call(() => n++, 1)
  run(2); assert.equal(n, 1)
  s.reverse(); run(2); assert.equal(n, 2)
})

test('a tween added to a sequence stops running on its own', () => {
  const a = o()
  const t = tweenTo(a, { x: 100, ...lin })
  sequence({ paused: true }).add(t, 1)
  run(0.5); assert.equal(a.x, 0)
})

test('scroll without its module throws', () => {
  assert.throws(() => sequence({ scroll: {} }), { message: "Use of 'scroll' needs: import 'mugitu/scroll'" })
})
