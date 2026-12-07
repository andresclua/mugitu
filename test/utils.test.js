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
