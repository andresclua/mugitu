import { build } from 'esbuild'
import { readFile, writeFile } from 'node:fs/promises'

// private "_x" properties get short names; the cache keeps them stable between builds and entries
const cacheFile = new URL('./mangle-cache.json', import.meta.url)
const mangleCache = JSON.parse(await readFile(cacheFile, 'utf8').catch(() => '{}'))
const common = { bundle: true, minify: true, target: 'es2020', logLevel: 'warning', mangleProps: /^_[a-z]/i, mangleCache }
const entries = ['index', 'utils', 'scroll', 'pin', 'snap']

// ESM: shared chunks, so every entry uses one engine and one scope
const esm = await build({ ...common, entryPoints: entries.map(n => `src/${n}.js`), format: 'esm', splitting: true,
  outdir: 'dist', outExtension: { '.js': '.mjs' }, chunkNames: 'chunks/[hash]' })
await Promise.all(entries.map(n =>
  build({ ...common, entryPoints: [`src/${n}.js`], format: 'cjs', outfile: `dist/${n}.cjs` })))
const iife = await build({ ...common, entryPoints: ['src/index.js'], format: 'iife', globalName: 'mugitu', outfile: 'dist/mugitu.iife.js' })
await writeFile(cacheFile, JSON.stringify({ ...esm.mangleCache, ...iife.mangleCache }, null, 1))
console.log('built', entries.join(', '), '+ iife')
