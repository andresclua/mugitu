// The package as a user's bundler sees it (by its name, through package.json): a module imported only for its side
// effect (import 'mugitu/scroll') must stay in the bundle. Needs npm run build first.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { existsSync } from 'node:fs'

const root = new URL('../', import.meta.url).pathname
const kB = async code => {
  const r = await build({ stdin: { contents: code, resolveDir: root }, bundle: true, minify: true, format: 'esm', write: false, logLevel: 'silent' })
  return gzipSync(r.outputFiles[0].contents, { level: 9 }).length / 1000
}
const BASE = `import { tweenTo } from 'mugitu'; tweenTo('.a', { x: 1 });`
// each side-effect module and the least it adds (its measured size, rounded down)
const MODS = { scroll: 3, pin: 0.8, snap: 3.5, svg: 5.5, 'svg-even': 6, path: 3.5, text: 1.7, fling: 0.15, 'physics/launch': 0.4, physics: 6.5, auto: 12 }

test('package: side-effect imports stay in a bundle', { skip: !existsSync(`${root}dist/index.mjs`) && 'run npm run build first' }, async () => {
  const base = await kB(BASE)
  for (const [m, least] of Object.entries(MODS)) {
    const add = await kB(`${BASE} import 'mugitu/${m}';`) - base
    assert.ok(add >= least, `import 'mugitu/${m}' adds ${add.toFixed(2)} kB, expected ≥ ${least}`)
  }
})
