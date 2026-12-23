// Measures typical imports of the built package (dist/), as a user's bundler sees it:
// esbuild --minify (ESM, tree-shaken) + gzip -9. kB = 1000 bytes. Run npm run build first.
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'

const root = new URL('../dist/', import.meta.url).pathname
const UTILS = ['clamp', 'mapRange', 'normalize', 'interpolate', 'random', 'snap', 'wrap', 'toArray', 'onScreen', 'screenPosition', 'damp', 'pointer', 'ease']
// interpolate shares the core's value parser (colors, units): free when the core is imported
const BUDGET = { interpolate: 1.2, toArray: 0.3, pointer: 0.4, ease: 1 } // interpolate 1 → 1.2: the 18 color names (2026-12-07)
const CORE = `export { tweenTo, tweenFrom, tweenFromTo, set, sequence } from '${root}index.mjs'`
const cases = [
  { name: 'core', code: CORE, budget: 10.8 }, // 10.6 → 10.8: "<15%" positions, a sequence child's own timeScale and isActive() (2026-12-23); 10.01 → 10.6: ten GSAP-migration fixes (clearProps composition, invalidate() state, callback-vs-flush ordering, inline % transform recovery…) (2026-12-15); 10 → 10.01: engine._jobs, the hook mugitu/devtools reads (2026-12-10); 9.8 → 10: the 18 color names the reference knows, so 'red' tweens (2026-12-07)
  { name: 'tweenTo only', code: `export { tweenTo } from '${root}index.mjs'` },
  { name: 'everything in mugitu', code: `export * from '${root}index.mjs'` },
  // modules: what each adds on top of what it needs (minus = the import it is measured against)
  { name: 'core + scroll', code: `${CORE}; export * from '${root}scroll.mjs'` },
  { name: '  scroll (adds)', minus: 'core', of: 'core + scroll', budget: 3.7 }, // 3.6 → 3.7: a queued refresh waits for the scroll to be still (2026-12-23)
  { name: 'core + scroll + pin', code: `${CORE}; export * from '${root}scroll.mjs'; import '${root}pin.mjs'`, budget: 15.4 }, // 15.3 → 15.4: the window's height measured as 100vh (2026-12-23); 15.2 → 15.3: carries the core's own bump (2026-12-23); 15.1 → 15.2: carries the #14 pin-refresh fix (2026-12-16)
  { name: '  pin (adds)', minus: 'core + scroll', of: 'core + scroll + pin', budget: 2 },
  { name: 'core + scroll + markers', code: `${CORE}; export * from '${root}scroll.mjs'; import '${root}markers.mjs'` },
  { name: '  markers (adds)', minus: 'core + scroll', of: 'core + scroll + markers', budget: 0.6 },
  { name: 'core + scroll + snap', code: `${CORE}; export * from '${root}scroll.mjs'; import '${root}snap.mjs'` },
  { name: '  snap (adds)', minus: 'core + scroll', of: 'core + scroll + snap', budget: 1.2 },
  { name: 'core + split', code: `${CORE}; export { split } from '${root}split.mjs'` },
  { name: '  split (adds)', minus: 'core', of: 'core + split', budget: 2 },
  { name: 'core + alter', code: `${CORE}; export { alter } from '${root}alter.mjs'` },
  { name: '  alter (adds)', minus: 'core', of: 'core + alter', budget: 4.5 },
  { name: 'core + svg', code: `${CORE}; export { svg } from '${root}svg.mjs'` },
  { name: '  svg (adds)', minus: 'core', of: 'core + svg', budget: 6.2 },
  { name: 'core + svg + even', code: `${CORE}; export { svg } from '${root}svg.mjs'; import '${root}svg-even.mjs'` },
  { name: '  svg-even (adds)', minus: 'core + svg', of: 'core + svg + even', budget: 2 },
  { name: 'core + path', code: `${CORE}; import '${root}path.mjs'` },
  { name: '  path (adds)', minus: 'core', of: 'core + path', budget: 3.95 }, // 3.9 → 3.95: alignTo on an element already moved or turned lands like the reference (2026-12-07)
  { name: 'core + svg + path', code: `${CORE}; export { svg } from '${root}svg.mjs'; import '${root}path.mjs'` },
  { name: '  path (adds over svg)', minus: 'core + svg', of: 'core + svg + path' },
  { name: 'core + text', code: `${CORE}; import '${root}text.mjs'` },
  { name: '  text (adds)', minus: 'core', of: 'core + text', budget: 2.5 },
  { name: 'core + fling', code: `${CORE}; export * from '${root}fling.mjs'` },
  { name: '  fling (adds)', minus: 'core', of: 'core + fling', budget: 1.2 },
  { name: 'core + fling + drag', code: `${CORE}; export * from '${root}fling.mjs'; export * from '${root}drag.mjs'` },
  { name: '  drag (adds)', minus: 'core + fling', of: 'core + fling + drag', budget: 5 },
  { name: 'core + gesture', code: `${CORE}; export * from '${root}gesture.mjs'` },
  { name: '  gesture (adds)', minus: 'core', of: 'core + gesture', budget: 2 },
  { name: 'core + launch', code: `${CORE}; import '${root}launch.mjs'` },
  { name: '  launch (adds)', minus: 'core', of: 'core + launch', budget: 1.2 },
  { name: 'core + react', code: `${CORE}; export * from '${root}react.mjs'` },
  { name: '  react (adds)', minus: 'core', of: 'core + react', budget: 0.3 },
  { name: 'core + bridge', code: `${CORE}; export * from '${root}bridge.mjs'` },
  { name: '  bridge (adds)', minus: 'core', of: 'core + bridge', budget: 1 },
  { name: 'core + physics', code: `${CORE}; export * from '${root}physics.mjs'` },
  { name: '  world (adds over bridge)', minus: 'core + bridge', of: 'core + physics', budget: 7.25 }, // 7 → 7.1: one hidden class per body; → 7.2: geometry with no garbage and kept contacts (2026-12-06); → 7.21: same code, gzip shifts a few bytes when the core grows (2026-12-07); → 7.25: again, the core's own bump (2026-12-23)
  { name: 'core + split + scroll + physics', code: `${CORE}; export * from '${root}split.mjs'; export * from '${root}scroll.mjs'; export * from '${root}physics.mjs'` },
  { name: 'core + split + scroll + physics + auto', code: `${CORE}; export * from '${root}split.mjs'; export * from '${root}scroll.mjs'; export * from '${root}physics.mjs'; export * from '${root}auto.mjs'` },
  { name: '  auto (adds)', minus: 'core + split + scroll + physics', of: 'core + split + scroll + physics + auto', budget: 1.2 },
  { name: 'core + devtools', code: `${CORE}; import '${root}devtools.mjs'` }, // informational, no budget
  ...UTILS.map(f => ({ name: `utils.${f}`, code: `export { ${f} } from '${root}utils.mjs'`, budget: BUDGET[f] ?? 0.2 }))
]

let over = 0
const rows = []
const got = {}
for (const c of cases) {
  let kB
  if (c.minus) kB = Math.round((got[c.of] - got[c.minus]) * 1000) / 1000 // in whole bytes: no float residue
  else {
    const r = await build({ stdin: { contents: c.code, resolveDir: root }, bundle: true, external: ['react'], minify: true, format: 'esm', target: 'es2020', write: false, logLevel: 'error' })
    kB = got[c.name] = gzipSync(r.outputFiles[0].contents, { level: 9 }).length / 1000
  }
  const bad = c.budget != null && kB > c.budget
  if (bad) over++
  rows.push([c.name, kB.toFixed(2), c.budget != null ? `≤ ${c.budget}` : '', bad ? 'OVER' : ''])
}
const w = [0, 1, 2].map(i => Math.max(...rows.map(r => r[i].length)))
for (const r of rows) console.log(`${r[0].padEnd(w[0])}  ${r[1].padStart(w[1])} kB  ${r[2].padEnd(w[2])}  ${r[3]}`)
process.exit(over ? 1 : 0)
