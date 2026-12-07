import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, mix, relative } from '../src/parse.js'

test('colors mix in rgba', () => {
  assert.equal(mix(parse('#000'), parse('#fff'), 0.5), 'rgba(128, 128, 128, 1)')
  assert.equal(mix(parse('rgb(0,0,0)'), parse('hsl(0, 100%, 50%)'), 1), 'rgba(255, 0, 0, 1)')
  assert.equal(mix(parse('#00000000'), parse('#000000ff'), 0.25), 'rgba(0, 0, 0, 0.25)')
})

test('transparent is white at alpha 0, like the reference', () => {
  assert.equal(mix(parse('transparent'), parse('transparent'), 0), 'rgba(255, 255, 255, 0)')
})

test('multi-number strings', () => {
  assert.equal(mix(parse('0px 0px'), parse('10px 20px'), 0.5), '5px 10px')
  const p = parse('0px 4px 10px rgba(0,0,0,.5)')
  assert.equal(p.nums.length, 7)
})

test('a plain number mixes to a number', () => {
  assert.equal(mix(parse(0), parse(10), 0.25), 2.5)
  assert.equal(parse('12.5px').unit, 'px')
})

test('relative values', () => {
  assert.equal(relative('+=50', 10), 60)
  assert.equal(relative('-=5', 10), 5)
  assert.equal(relative('*=2', 10), 20)
  assert.equal(relative('50', 10), null)
})
