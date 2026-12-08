import { test } from 'node:test'
import assert from 'node:assert/strict'
import { edge, parseSpec } from '../src/scroll.js'

test('edge: words, percent, px and offsets', () => {
  assert.equal(edge('top', 500), 0)
  assert.equal(edge('center', 500), 250)
  assert.equal(edge('bottom', 500), 500)
  assert.equal(edge('80%', 500), 400)
  assert.equal(edge('bottom-=100', 500), 400)
  assert.equal(edge('top+=10%', 500), 50)
  assert.equal(edge(120, 500), 120)
  assert.equal(edge('120px', 500), 120)
})
test('parseSpec: short form, distance, objects', () => {
  assert.deepEqual(parseSpec('top 80%'), { element: 'top', screen: '80%' })
  assert.deepEqual(parseSpec('+=600'), { distance: '600', sign: 1 })
  assert.deepEqual(parseSpec('-=50%'), { distance: '50%', sign: -1 }) // % of the screen, resolved on refresh
  assert.deepEqual(parseSpec({ element: 'center' }, true), { element: 'center', screen: 'bottom' })
  assert.deepEqual(parseSpec(undefined, false), { element: 'bottom', screen: 'top' })
  assert.deepEqual(parseSpec('clamp(top bottom)'), { element: 'top', screen: 'bottom', clamp: true })
})

test('pin without its import throws a clear error', async () => {
  const { scrollZone } = await import('../src/scroll.js')
  assert.throws(() => scrollZone({ el: null, pin: true }), /Use of 'pin' needs: import 'mugitu\/pin'/)
})

test('markers without its import throws a clear error', async () => {
  const { scrollZone } = await import('../src/scroll.js')
  assert.throws(() => scrollZone({ el: null, markers: true }), /Use of 'markers' needs: import 'mugitu\/markers'/)
})
