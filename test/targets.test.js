import { test } from 'node:test'
import assert from 'node:assert/strict'
import { toArray } from '../src/targets.js'
import { adapter, adapterFor } from '../src/adapters.js'
import { requireModule, registerOption, optionHandler } from '../src/plugins.js'

test('toArray flattens and drops null', () => {
  const a = {}, b = {}, c = {}
  assert.equal(toArray([a, [b, c]]).length, 3)
  assert.deepEqual(toArray(null), [])
  assert.deepEqual(toArray(a), [a])
})

test('selector without document is empty', () => assert.deepEqual(toArray('.x'), []))

test('object adapter resolves dot paths', () => {
  const o = { position: { y: 0 } }
  const ad = adapterFor(o)
  ad.set(o, 'position.y', 2)
  assert.equal(o.position.y, 2)
  assert.equal(ad.get(o, 'position.y'), 2)
})

test('a registered adapter wins over the object one', () => {
  const t = { kind: 'p', v: 0 }
  adapter({ test: x => x.kind === 'p', get: x => x.v * 10, set: (x, k, v) => { x.v = v / 10 } })
  assert.equal(adapterFor(t).get(t, 'any'), 0)
  adapterFor(t).set(t, 'any', 50)
  assert.equal(t.v, 5)
})

test('known plugin key without its import throws a clear error', () => {
  assert.throws(() => requireModule('trace'), { message: "Use of 'trace' needs: import 'mugitu/svg'" })
  assert.equal(requireModule('unknownThing'), null)
})

test('registered option is found', () => {
  const fn = () => {}
  registerOption('demoKey', fn)
  assert.equal(optionHandler('demoKey'), fn)
})
