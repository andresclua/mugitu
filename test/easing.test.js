import { test } from 'node:test'
import assert from 'node:assert/strict'
import { getEasing, spring, back, elastic, steps } from '../src/easing.js'

const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`)

test('linear and powers', () => {
  assert.equal(getEasing('linear')(0.3), 0.3)
  near(getEasing('in2')(0.5), 0.125)
  near(getEasing('out2')(0.5), 0.875)
  near(getEasing('inOut1')(0.25), 0.125)
})

test('every named easing goes from 0 to 1', () => {
  for (const dir of ['in', 'out', 'inOut'])
    for (const k of ['1', '2', '3', '4', '5', 'Sine', 'Expo', 'Circ', 'Back', 'Elastic', 'Bounce']) {
      const f = getEasing(dir + k)
      near(f(0), 0, 1e-3); near(f(1), 1, 1e-3)
    }
  assert.equal(getEasing('outBounce')(1), 1)
})

test('cubic-bezier array', () => near(getEasing([0.25, 0.1, 0.25, 1])(0.5), 0.8024, 1e-3))

test('unknown easing throws', () => assert.throws(() => getEasing('nope'), /Unknown easing: nope/))

test('factories', () => {
  const s = spring()
  assert.ok(s.duration >= 0.5 && s.duration <= 3, String(s.duration))
  assert.equal(s(1), 1)
  assert.equal(steps(4)(0.3), 0.25)
  assert.equal(back(1.7)(1), 1)
  near(elastic(1, 0.3)(1), 1)
  near(elastic(1, 0.3)(0), 0)
})

test('inOutElastic uses the standard 0.45 period', () => {
  const f = getEasing('inOutElastic')
  near(f(0.5), 0.5, 1e-9)
  near(f(0.25), 0.0120, 1e-3)
  near(f(0.4), -0.1175, 1e-3)
})
