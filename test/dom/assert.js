import { engine } from '/src/index.js'

export const tests = []
// each test gets #stage emptied, and the engine in manual mode
export const test = (name, fn) => tests.push({ name, fn: async stage => { engine.manual = true; await fn(stage) } })
export const ok = (v, msg = 'expected truthy') => { if (!v) throw new Error(msg) }
export const eq = (a, b, msg) => { if (a !== b) throw new Error(`${msg ? msg + ': ' : ''}${JSON.stringify(a)} !== ${JSON.stringify(b)}`) }
export const near = (a, b, e = 0.01) => { if (!(Math.abs(a - b) <= e)) throw new Error(`${a} ≉ ${b}`) }
export const html = (stage, s) => { stage.innerHTML = s; return stage.firstElementChild }
export function run(s) { let t = 0; while (s - t > 1e-9) { const d = Math.min(1 / 60, s - t); engine.tick(d); t += d } }
