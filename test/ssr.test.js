import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'

test('importing the source in Node does not touch window/document', async () => {
  assert.equal(typeof globalThis.window, 'undefined')
  const m = await import('../src/index.js')
  assert.equal(typeof m.engine.tick, 'function')
})

test('the CJS build loads in Node', { skip: !existsSync(new URL('../dist/index.cjs', import.meta.url)) && 'run npm run build first' }, () => {
  const m = createRequire(import.meta.url)('../dist/index.cjs')
  assert.equal(typeof m.engine.tick, 'function')
})

test('scroll, pin and snap load in Node without touching window', async () => {
  await import('../src/scroll.js'); await import('../src/pin.js'); await import('../src/snap.js')
  assert.equal(typeof globalThis.window, 'undefined')
})

test('the CJS build shares one core: mugitu/pin registers where mugitu/scroll looks', { skip: !existsSync(new URL('../dist/pin.cjs', import.meta.url)) && 'run npm run build first' }, () => {
  const req = createRequire(import.meta.url)
  const { scrollZone } = req('../dist/scroll.cjs')
  req('../dist/pin.cjs')
  // with the pin registered the zone gets past the check and fails later, on the missing DOM
  assert.throws(() => scrollZone({ pin: true }), e => !/needs: import/.test(e.message))
})
