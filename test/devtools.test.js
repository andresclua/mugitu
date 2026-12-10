import { test } from 'node:test'
import assert from 'node:assert/strict'
import { codeFor } from '../src/devtools-code.js'

test('codeFor: a tween', () => {
  assert.equal(codeFor({ mode: 'to', target: '.a', vars: { x: 10, duration: 0.6 }, inSequence: false }), "tweenTo('.a', { x: 10, duration: 0.6 })")
})
test('codeFor: in a sequence, with a position', () => {
  assert.equal(codeFor({ mode: 'fromTo', target: '#b', vars: { y: [24, 0] }, pos: 'cards', inSequence: true }), ".tweenFromTo('#b', { y: [24, 0] }, 'cards')")
  assert.equal(codeFor({ mode: 'from', target: '.c', vars: { opacity: 0 }, pos: 0.5, inSequence: true }), ".tweenFrom('.c', { opacity: 0 }, 0.5)")
})
test('codeFor: rounds numbers, quotes strings, hides functions', () => {
  assert.equal(codeFor({ mode: 'to', target: '.a', vars: { x: 1.23456, easing: 'out3', onUpdate() {} }, inSequence: false }), "tweenTo('.a', { x: 1.235, easing: 'out3', onUpdate: /* function */ })")
})
test('codeFor: a circular value prints a comment, keys with quotes are escaped', () => {
  const o = { a: 1 }; o.self = o
  const code = codeFor({ mode: 'to', target: '.a', vars: { x: 1, data: o, "it's": [o] }, inSequence: false })
  assert.ok(code.includes('/* circular */'), code)
  assert.equal(code, "tweenTo('.a', { x: 1, data: { a: 1, self: /* circular */ }, 'it\\'s': [{ a: 1, self: /* circular */ }] })")
  let deep = {}; const top = deep; for (let i = 0; i < 50; i++) deep = deep.d = {}
  assert.ok(codeFor({ mode: 'to', target: '.a', vars: { top }, inSequence: false }).includes('/* … */'))
})
