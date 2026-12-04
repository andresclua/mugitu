import { build } from 'esbuild'

const entries = ['index', 'utils']
const common = { bundle: true, minify: true, target: 'es2020', logLevel: 'warning' }

await Promise.all(entries.flatMap(name => [
  build({ ...common, entryPoints: [`src/${name}.js`], format: 'esm', outfile: `dist/${name}.mjs` }),
  build({ ...common, entryPoints: [`src/${name}.js`], format: 'cjs', outfile: `dist/${name}.cjs` })
]))
await build({ ...common, entryPoints: ['src/index.js'], format: 'iife', globalName: 'mugitu', outfile: 'dist/mugitu.iife.js' })
console.log('built', entries.join(', '), '+ iife')
