// Frame-by-frame comparison against the reference library (dev only). Tolerance: 0.01 on positions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import * as api from '../../src/index.js'
import { _reset } from '../../src/engine.js'
import { cases } from './cases.js'

const { gsap } = createRequire(import.meta.url)('gsap')
gsap.ticker.lagSmoothing(0)
gsap.ticker.sleep()
let gTime = 0
const FPS = 60, TOL = 0.01

for (const c of cases) {
  test(c.name, { todo: c.diff && `by design, see DIFERENCIAS.md (${c.diff})` }, () => {
    _reset(); api.engine.manual = true
    gsap.globalTimeline.clear()
    const mo = c.init(), go = c.init()
    c.m(api, mo); c.g(gsap, go)
    const frames = Math.round(c.duration * FPS)
    for (let f = 1; f <= frames; f++) {
      api.engine.tick(1 / FPS)
      gTime += 1 / FPS; gsap.updateRoot(gTime)
      for (let i = 0; i < mo.length; i++)
        for (const k in mo[i]) {
          const a = mo[i][k], b = go[i][k]
          if (!(Math.abs(a - b) <= TOL)) assert.fail(`frame ${f} (${(f / FPS).toFixed(3)} s) target ${i}.${k}: mugitu ${a} vs reference ${b}`)
        }
    }
  })
}
