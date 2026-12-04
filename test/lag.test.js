import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lagFn } from '../src/lag.js'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} ≉ ${b}`)
const list = n => Array.from({ length: n }, (_, i) => ({ i }))

test('number', () => near(lagFn(0.1)(3, null, list(5)), 0.3))
test('total spreads over the list', () => near(lagFn({ total: 1 })(4, null, list(5)), 1))
test('from center (reference spread: each × (n − 1) over the farthest)', () => {
  const f = lagFn({ each: 0.1, from: 'center' }), l = list(5)
  near(f(0, null, l), 0.4); near(f(4, null, l), 0.4); near(f(2, null, l), 0)
})
test('grid from center', () => near(lagFn({ each: 1, grid: [3, 3], from: 'center' })(0, null, list(9)), 3))
test('grid axis x', () => near(lagFn({ each: 1, grid: [3, 3], from: 0, axis: 'x' })(5, null, list(9)), 3))
test('function passes through', () => near(lagFn((i) => i * 2)(3, null, list(4)), 6))
test('single target with total is 0', () => near(lagFn({ total: 1 })(0, null, list(1)), 0))
