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
