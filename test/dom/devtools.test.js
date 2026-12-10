import { test, ok, eq } from './assert.js'
import { devtools } from '/src/devtools.js'

test('devtools: the entry imports and exposes the API', () => {
  ok(typeof devtools.list === 'function')
  ok(typeof devtools.frame === 'function')
  ok(typeof devtools.warnings === 'function')
  eq(devtools.isOpen, false)
})
