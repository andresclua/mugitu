import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { tweenTo, wait, scope, responsive, engine } from '../src/index.js'
import { fresh, run } from './helpers.js'

beforeEach(fresh)

test('revert undoes tweens, waits and engine jobs created inside', () => {
  const o = { x: 0 }; let calls = 0, ticks = 0
  const s = scope(() => {
    tweenTo(o, { x: 100, duration: 1 })
    wait(1, () => calls++)
    engine.add(() => { ticks++ })
  })
  run(0.5)
  const before = ticks
  s.revert()
  assert.equal(o.x, 0)
  run(1)
  assert.equal(calls, 0); assert.equal(ticks, before)
})

test('wrap collects what is created later; add runs inside', () => {
  const a = { x: 0 }, b = { x: 0 }
  const s = scope(() => {})
  const onClick = s.wrap(() => tweenTo(a, { x: 10, duration: 1 }))
  onClick()
  s.add(() => tweenTo(b, { x: 10, duration: 1 }))
  run(0.5)
  s.revert()
  assert.equal(a.x, 0); assert.equal(b.x, 0)
})

test('responsive without matchMedia does nothing and does not throw', () => {
  let ran = 0
  const r = responsive({ conditions: { isDesktop: '(min-width: 800px)' } }, () => { ran++ })
  responsive({ '(min-width: 800px)': () => { ran++ } })
  assert.equal(ran, 0)
  r.revert()
})

test('responsive({ conditions }) runs once when two of its queries flip together (issue #3)', () => {
  const lists = [], prev = globalThis.matchMedia
  globalThis.matchMedia = () => { const l = Object.assign(new EventTarget(), { matches: false }); lists.push(l); return l }
  try {
    const seen = []
    const r = responsive({ conditions: { full: 'a', plain: 'b' } }, c => { seen.push(c.full) })
    assert.deepEqual(seen, []) // nothing matches yet
    // the browser updates every list first, then fires one change event per list
    lists[0].matches = true; lists[1].matches = false
    lists.forEach(l => l.dispatchEvent(new Event('change')))
    assert.deepEqual(seen, [true])
    lists[0].matches = false; lists[1].matches = true
    lists.forEach(l => l.dispatchEvent(new Event('change')))
    assert.deepEqual(seen, [true, false])
    r.revert()
  } finally { globalThis.matchMedia = prev }
})
