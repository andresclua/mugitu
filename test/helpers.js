import { engine, _reset } from '../src/engine.js'

export function fresh() { _reset(); engine.manual = true; engine.timeScale = 1 }
// advance s seconds in 1/60 steps; the last step lands exactly on s
export function run(s) {
  const step = 1 / 60
  let t = 0
  while (s - t > 1e-9) { const d = Math.min(step, s - t); engine.tick(d); t += d }
}
export const near = (assert, a, b, e = 1e-3) => assert.ok(Math.abs(a - b) <= e, `${a} ≉ ${b}`)
