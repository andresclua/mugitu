// Measures typical imports of the built package (dist/), as a user's bundler sees it:
// esbuild --minify (ESM, tree-shaken) + gzip -9. kB = 1000 bytes. Run npm run build first.
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'

const root = new URL('../dist/', import.meta.url).pathname
const UTILS = ['clamp', 'mapRange', 'normalize', 'interpolate', 'random', 'snap', 'wrap', 'toArray', 'onScreen', 'screenPosition']
// interpolate shares the core's value parser (colors, units): free when the core is imported
const BUDGET = { interpolate: 1, toArray: 0.3 }
const cases = [
  { name: 'core', code: `export { tweenTo, tweenFrom, tweenFromTo, set, sequence } from '${root}index.mjs'`, budget: 8.5 },
  { name: 'tweenTo only', code: `export { tweenTo } from '${root}index.mjs'` },
  { name: 'everything in mugitu', code: `export * from '${root}index.mjs'` },
  ...UTILS.map(f => ({ name: `utils.${f}`, code: `export { ${f} } from '${root}utils.mjs'`, budget: BUDGET[f] ?? 0.2 }))
]

let over = 0
const rows = []
for (const c of cases) {
  const r = await build({ stdin: { contents: c.code, resolveDir: root }, bundle: true, minify: true, format: 'esm', target: 'es2020', write: false })
  const kB = gzipSync(r.outputFiles[0].contents, { level: 9 }).length / 1000
  const bad = c.budget != null && kB > c.budget
  if (bad) over++
  rows.push([c.name, kB.toFixed(2), c.budget != null ? `≤ ${c.budget}` : '', bad ? 'OVER' : ''])
}
const w = [0, 1, 2].map(i => Math.max(...rows.map(r => r[i].length)))
for (const r of rows) console.log(`${r[0].padEnd(w[0])}  ${r[1].padStart(w[1])} kB  ${r[2].padEnd(w[2])}  ${r[3]}`)
process.exit(over ? 1 : 0)
