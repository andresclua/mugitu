import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { engine, addRoot, addFlusher, _reset } from '../src/engine.js'

beforeEach(() => { _reset(); engine.manual = true; engine.timeScale = 1 })

test('phases run in order', () => {
  const log = []
  engine.add(() => { log.push('render') }, 'render')
  engine.add(() => { log.push('update') })
  engine.add(() => { log.push('read') }, 'read')
  const off = addFlusher(() => log.push('flush'))
  addRoot({ _root: true, _advance() { log.push('root'); this._root = false } })
  engine.tick(1 / 60)
  off()
  assert.deepEqual(log, ['read', 'root', 'update', 'flush', 'render', 'flush'])
})

test('job returning false is removed', () => {
  let n = 0
  engine.add(() => { n++; return false })
  engine.tick(1 / 60); engine.tick(1 / 60)
  assert.equal(n, 1)
})

test('off() removes job', () => {
  let n = 0
  const off = engine.add(() => { n++ })
  off()
  engine.tick(1 / 60)
  assert.equal(n, 0)
})

test('timeScale scales dt', () => {
  engine.timeScale = 2
  const t0 = engine.time
  engine.tick(0.1)
  assert.ok(Math.abs(engine.time - t0 - 0.2) < 1e-9)
})

test('lagSmoothing: a 2 s gap advances 1/60 s', () => {
  let got = 0
  engine.add(dt => { got = dt })
  engine._frame(1000)
  engine._frame(3000)
  assert.ok(Math.abs(got - 1 / 60) < 1e-9)
})
