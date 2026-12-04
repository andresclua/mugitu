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

test('finished tweens leave nothing growing: a second round with new keys and target counts keeps no more', async () => {
  engine.manual = true
  // one round: 5 000 tweens with key names never seen before, and tweens on 100 new target counts
  const round = r => {
    for (let i = 0; i < 5000; i++) { const k = `k${r}_${i}`; tweenTo({ [k]: 0 }, { [k]: 1, duration: 0.01 }) }
    for (let n = 1; n <= 100; n++) tweenTo(Array.from({ length: n + r * 100 }, () => ({ x: 0 })), { x: 1, duration: 0.01 })
    engine.tick(1); engine.tick(1)
  }
  const settle = async () => { await new Promise(r => setTimeout(r, 20)); globalThis.gc(); return process.memoryUsage().heapUsed }
  round(0); round(1)
  const h1 = await settle()
  round(2)
  const kept = (await settle()) - h1
  console.log(`# ${Math.round(kept / 1024)} KB kept by a new round`)
  assert.ok(kept < 300 * 1024, `${Math.round(kept / 1024)} KB kept by a new round`)
})
