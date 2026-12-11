import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clamp, mapRange, normalize, interpolate, random, snap, wrap, toArray } from '../src/utils.js'

test('clamp', () => { assert.equal(clamp(0, 10, 15), 10); assert.equal(clamp(0, 10)(-1), 0) })
test('mapRange and normalize', () => {
  assert.equal(mapRange(0, 10, 0, 100, 5), 50); assert.equal(mapRange(0, 10, 0, 100)(2), 20)
  assert.equal(normalize(0, 10, 5), 0.5); assert.equal(normalize(0, 10)(1), 0.1)
})
test('interpolate numbers, colors, objects', () => {
  assert.equal(interpolate(0, 10, 0.5), 5)
  assert.equal(interpolate('#000', '#fff', 0.5), 'rgba(128, 128, 128, 1)')
  assert.deepEqual(interpolate({ a: 0, c: '0px' }, { a: 10, c: '10px' }, 0.5), { a: 5, c: '5px' })
  assert.equal(interpolate(0, 10)(0.2), 2)
})
test('random', () => {
  for (let i = 0; i < 50; i++) { const v = random(0, 100, 5); assert.ok(v % 5 === 0 && v >= 0 && v <= 100) }
  assert.ok(['a', 'b'].includes(random(['a', 'b'])))
  const f = random(0, 1, true); assert.equal(typeof f, 'function'); assert.ok(f() >= 0 && f() <= 1)
})
test('snap', () => { assert.equal(snap(5, 12), 10); assert.equal(snap([0, 10, 25], 20), 25); assert.equal(snap(5)(13), 15) })
test('wrap', () => { assert.equal(wrap(0, 10, 12), 2); assert.equal(wrap(0, 10, -1), 9); assert.equal(wrap(['a', 'b', 'c'], 4), 'b'); assert.equal(wrap(0, 10)(25), 5) })
test('toArray', () => assert.equal(toArray([{}, [{}]]).length, 2))

// the reference knows 18 color names (and transparent is white at alpha 0); values measured from it
test('interpolate: named colors, like the reference', () => {
  const C = [['red', 'blue', 'rgba(128, 0, 128, 1)'], ['white', 'black', 'rgba(128, 128, 128, 1)'], ['orange', '#000', 'rgba(128, 83, 0, 1)'],
    ['red', 'rgb(0,0,255)', 'rgba(128, 0, 128, 1)'], ['transparent', 'red', 'rgba(255, 128, 128, 0.5)'], ['cyan', 'pink', 'rgba(128, 224, 229, 1)'],
    ['gray', 'navy', 'rgba(64, 64, 128, 1)'], ['aqua', 'lime', 'rgba(0, 255, 128, 1)'], ['silver', 'maroon', 'rgba(160, 96, 96, 1)'],
    ['teal', 'olive', 'rgba(64, 128, 64, 1)'], ['yellow', 'purple', 'rgba(192, 128, 64, 1)'], ['green', 'red', 'rgba(128, 64, 0, 1)']]
  for (const [a, b, want] of C) assert.equal(interpolate(a, b, 0.5), want, `${a} → ${b}`)
})

test('damp: the same result at any frame rate, and leaving out dt gives a function', async () => {
  const { damp } = await import('../src/utils.js')
  let a = 0, b = 0
  for (let i = 0; i < 60; i++) a = damp(a, 100, 5, 1 / 60)
  for (let i = 0; i < 144; i++) b = damp(b, 100, 5, 1 / 144)
  assert.ok(Math.abs(a - damp(0, 100, 5, 1)) < 1e-9 && Math.abs(b - a) < 1e-9)
  assert.equal(damp(0, 100, 5, 0), 0); assert.equal(damp(0, 100, 5)(0), 0)
})

test('pointer: position, velocity in px/s, speed, angle, 0 once still, kill removes the listener', async () => {
  const { pointer } = await import('../src/utils.js')
  const ls = new Set(), g = globalThis, add = g.addEventListener, rm = g.removeEventListener, now = performance.now
  g.addEventListener = (n, f) => ls.add(f); g.removeEventListener = (n, f) => ls.delete(f)
  let clock = 1000; performance.now = () => clock
  try {
    const p = pointer(), move = (x, y) => { clock += 10; for (const f of ls) f({ clientX: x, clientY: y, timeStamp: clock }) }
    for (let i = 0; i <= 30; i++) move(i * 10, 0)  // 10 px every 10 ms: 1000 px/s to the right
    assert.equal(p.x, 300); assert.equal(p.y, 0)
    assert.ok(Math.abs(p.vx - 1000) < 5, 'vx ' + p.vx); assert.equal(p.vy, 0)
    assert.ok(Math.abs(p.speed - 1000) < 5); assert.equal(Math.round(p.angle), 0)
    clock += 200; assert.equal(p.speed, 0)
    p.kill(); assert.equal(ls.size, 0)
  } finally { g.addEventListener = add; g.removeEventListener = rm; performance.now = now }
})

test('ease: a name, a cubic-bezier or a function as a function of t', async () => {
  const { ease } = await import('../src/utils.js')
  assert.equal(ease('out2')(0.5), 0.875); assert.equal(ease('in1')(0.5), 0.25); assert.equal(ease('linear')(0.3), 0.3)
  assert.ok(Math.abs(ease([0.25, 0.1, 0.25, 1])(0.5) - 0.8024) < 1e-3)
  const f = t => t; assert.equal(ease(f), f)
})
