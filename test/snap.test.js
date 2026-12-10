import { test } from 'node:test'
import assert from 'node:assert/strict'
import { snapTarget } from '../src/snap.js'

test('snapTarget: step, array, labels and function go to the nearest point (ties go up)', () => {
  assert.equal(snapTarget(0.25, 0.3), 0.25)
  assert.equal(snapTarget(0.25, 0.4), 0.5)
  assert.equal(snapTarget([0, 0.5, 1], 0.7), 0.5)
  assert.equal(snapTarget([0, 0.25, 0.75], 0.5), 0.75)
  assert.equal(snapTarget('labels', 0.3, { labels: { a: 0, b: 1, c: 3 }, totalDuration: 4 }), 0.25)
  assert.equal(snapTarget(v => Math.round(v * 10) / 10, 0.33), 0.3)
})

test('snapTarget directional: the next point the way the scroll went, the same point when on it, the nearest when none is left', () => {
  const pts = [0, 0.25, 0.5, 0.75, 1]
  assert.equal(snapTarget(pts, 0.33, null, null, 1), 0.5)
  assert.equal(snapTarget(pts, 0.33, null, null, -1), 0.25)
  assert.equal(snapTarget(pts, 0.7, null, null, -1), 0.5)
  assert.equal(snapTarget(pts, 0.25, null, null, 1), 0.25)
  assert.equal(snapTarget(pts, 0.2502, null, null, -1), 0.25)
  assert.equal(snapTarget([0.2, 0.6], 0.9, null, null, 1), 0.6)
  assert.equal(snapTarget([0.2, 0.6], 0.1, null, null, -1), 0.2)
  assert.equal(snapTarget([1, 0, 0.5], 0.3, null, null, 1), 0.5)
  assert.equal(snapTarget(0.25, 0.33, null, null, 1), 0.5)
  assert.equal(snapTarget(0.25, 0.45, null, null, -1), 0.25)
  assert.equal(snapTarget(0.25, 0.45, null, null, 1), 0.5)
  assert.equal(snapTarget(0.25, 0.25, null, null, -1), 0.25)
  assert.equal(snapTarget('labelsDirectional', 0.3, { labels: { a: 0, b: 1, c: 3 }, totalDuration: 4 }, null, 1), 0.75)
  assert.equal(snapTarget(v => Math.round(v * 10) / 10, 0.33, null, null, 1), 0.3)
})
