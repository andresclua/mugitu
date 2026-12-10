import { build, transform } from 'esbuild'
import { readFile, writeFile, readdir, rm } from 'node:fs/promises'

// private "_x" properties get short names; the cache keeps them stable between builds and entries
const cacheFile = new URL('./mangle-cache.json', import.meta.url)
const mangleCache = JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}'))
const common = { bundle: true, external: ['react'], minify: true, target: 'es2020', logLevel: 'warning', mangleProps: /^_[a-z]/i, mangleCache }
const entries = ['index', 'utils', 'scroll', 'pin', 'snap', 'markers', 'split', 'alter', 'svg', 'svg-even', 'path', 'text', 'fling', 'drag', 'gesture', 'launch', 'physics', 'bridge', 'auto', 'react', 'devtools']

await rm('dist', { recursive: true, force: true }) // old chunk hashes would pile up

// ESM: shared chunks, so every entry uses one engine, one scope and one plugin registry
const esm = await build({ ...common, entryPoints: entries.map(n => `src/${n}.js`), format: 'esm', splitting: true,
  outdir: 'dist', outExtension: { '.js': '.mjs' }, chunkNames: 'chunks/[hash]' })

// CJS: each ESM file (entries and chunks) turned into CommonJS, so require() shares the same chunks too
const chunks = (await readdir('dist/chunks')).filter(f => f.endsWith('.mjs')).map(f => `chunks/${f}`)
for (const f of [...entries.map(n => `${n}.mjs`), ...chunks]) {
  const { code } = await transform(await readFile(`dist/${f}`, 'utf8'), { format: 'cjs', target: 'es2020', minify: true })
  await writeFile(`dist/${f.replace(/\.mjs$/, '.cjs')}`, code.replace(/(require\("[^"]+)\.mjs"\)/g, '$1.cjs")'))
}

// IIFE (a <script> without a bundler): global `mugitu`; the scroll file carries the core, scroll, pin and snap
const iife = await build({ ...common, entryPoints: ['src/index.js'], format: 'iife', globalName: 'mugitu', outfile: 'dist/mugitu.iife.js' })
const iifeScroll = await build({ ...common, format: 'iife', globalName: 'mugitu', outfile: 'dist/mugitu-scroll.iife.js',
  stdin: { contents: "export * from './index.js'; export { scrollZone, scrollTo } from './scroll.js'; import './pin.js'; import './snap.js'; import './markers.js'", resolveDir: 'src' } })
// auto without a bundler: everything auto uses, and auto itself, in one <script>
const iifeAuto = await build({ ...common, format: 'iife', globalName: 'mugitu', outfile: 'dist/mugitu-auto.iife.js',
  stdin: { contents: "export * from './index.js'; export { scrollZone, scrollTo } from './scroll.js'; export { split } from './split.js'; export { physics, bridge } from './physics.js'; import './launch.js'; export { auto } from './auto.js'", resolveDir: 'src' } })
await writeFile(cacheFile, JSON.stringify({ ...esm.mangleCache, ...iife.mangleCache, ...iifeScroll.mangleCache, ...iifeAuto.mangleCache }, null, 1))
console.log('built', entries.join(', '), '+ iife')
