// CPU time to advance N plain objects × 3 props for 600 frames, both engines in manual mode.
// Median of 5 runs per library and N. Run: node bench/node.mjs   (each run in a fresh process)
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const me = fileURLToPath(import.meta.url)
const [, , lib, n] = process.argv

if (lib) {
  const N = +n, objs = Array.from({ length: N }, () => ({ x: 0, y: 0, r: 0 }))
  let ms
  if (lib === 'mugitu') {
    const { tweenTo, engine } = await import('../dist/index.mjs')
    engine.manual = true
    for (const o of objs) tweenTo(o, { x: 100, y: 50, r: 360, duration: 10, easing: 'out2' })
    const t0 = performance.now()
    for (let f = 0; f < 600; f++) engine.tick(1 / 60)
    ms = performance.now() - t0
  } else {
    const { gsap } = (await import('node:module')).createRequire(me)('gsap')
    gsap.ticker.lagSmoothing(0); gsap.ticker.sleep()
    for (const o of objs) gsap.to(o, { x: 100, y: 50, r: 360, duration: 10, ease: 'power2.out' })
    let t = 0
    const t0 = performance.now()
    for (let f = 0; f < 600; f++) gsap.updateRoot(t += 1 / 60)
    ms = performance.now() - t0
  }
  process.stdout.write(String(ms))
} else {
  const median = a => a.sort((x, y) => x - y)[a.length >> 1]
  console.log('N        mugitu ms   reference ms   ratio')
  let slower = 0
  for (const N of [1000, 10000, 50000]) {
    const r = { mugitu: [], gsap: [] }
    for (let i = 0; i < 5; i++) for (const l of ['mugitu', 'gsap']) r[l].push(+execFileSync(process.execPath, [me, l, N]))
    const a = median(r.mugitu), b = median(r.gsap), ratio = a / b
    if (ratio > 1.05) slower++
    console.log(`${String(N).padEnd(8)} ${a.toFixed(1).padStart(9)}   ${b.toFixed(1).padStart(12)}   ${ratio.toFixed(2)}${ratio > 1.05 ? '  SLOWER' : ''}`)
  }
  process.exit(slower ? 1 : 0)
}
