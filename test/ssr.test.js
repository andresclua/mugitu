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
