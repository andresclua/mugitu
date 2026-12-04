// Memory per tween: the per-frame data of thousands of tweens must fit the cache (the reference: ~1200 B).
// Run: npm run test:perf (needs --expose-gc)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tweenTo, engine } from '../../src/index.js'

test('a simple tween (3 numbers, one object) uses ≤ 1000 bytes', () => {
  const N = 20000, objs = Array.from({ length: N }, () => ({ x: 0, y: 0, r: 0 }))
  engine.manual = true
  globalThis.gc()
  const h0 = process.memoryUsage().heapUsed
  const tws = objs.map(o => tweenTo(o, { x: 100, y: 50, r: 360, duration: 10 }))
  engine.tick(1 / 60); engine.tick(1 / 60)
  globalThis.gc()
  const perTween = Math.round((process.memoryUsage().heapUsed - h0) / N)
  tws.forEach(t => t.kill()); engine.tick(1 / 60)
  console.log(`# ${perTween} B per tween`)
  assert.ok(perTween <= 1000, `${perTween} B per tween`)
})
