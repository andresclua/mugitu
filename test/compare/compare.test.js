// Frame-by-frame comparison against the reference library (dev only). Tolerance: 0.01 on positions.
// The reference animation is moved by hand inside a paused timeline: no real-time clock involved.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import * as api from '../../src/index.js'
import { _reset } from '../../src/engine.js'
import { cases } from './cases.js'

const { gsap } = createRequire(import.meta.url)('gsap')
gsap.ticker.sleep()
const FPS = 60, TOL = 0.01

for (const c of cases) {
  test(c.name, { todo: c.diff && `by design, see DIFERENCIAS.md (${c.diff})` }, () => {
    _reset(); api.engine.manual = true
    const mo = c.init(), go = c.init()
    c.m(api, mo)
    const holder = gsap.timeline({ paused: true })
    holder.add(c.g(gsap, go), 0)
    const frames = Math.round(c.duration * FPS)
    for (let f = 1; f <= frames; f++) {
      api.engine.tick(1 / FPS)
      holder.totalTime(f / FPS)
      for (let i = 0; i < mo.length; i++)
        for (const k in mo[i]) {
          const a = mo[i][k], b = go[i][k]
          if (!(Math.abs(a - b) <= TOL)) assert.fail(`frame ${f} (${(f / FPS).toFixed(3)} s) target ${i}.${k}: mugitu ${a} vs reference ${b}`)
        }
    }
  })
}

// follow ↔ quickTo: calls mid-way start again from the current value. The reference's tween is moved by hand, restarted on each call.
test('follow: calls mid-way, after arriving, and after a kill', () => {
  _reset(); api.engine.manual = true
  const mo = { x: 0 }, go = { x: 0 }
  const m = api.follow(mo, 'x', { duration: 0.3 }), g = gsap.quickTo(go, 'x', { duration: 0.3 })
  const calls = { 0: 100, 6: 50, 10: -20, 40: 30, 44: 80 }
  let since = 0
  for (let f = 0; f <= 70; f++) {
    if (f === 42) api.kill(mo) // killing the target stops the follower; the next call starts it again
    if (f in calls) { m(calls[f]); g(calls[f]); since = 0 }
    if (f === 42) { g.tween.pause(); var frozen = true }
    if (f === 44) frozen = false
    api.engine.tick(1 / FPS)
    if (!frozen) { since += 1 / FPS; g.tween.totalTime(since) }
    if (!(Math.abs(mo.x - go.x) <= TOL)) assert.fail(`frame ${f}: mugitu ${mo.x} vs reference ${go.x}`)
  }
  assert.equal(mo.x, 80)
})
