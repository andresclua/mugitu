import test from 'node:test'
import assert from 'node:assert/strict'
import { cells, markSvg, T0 } from '../site/brand/mark.mjs'

const area = p => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2
const centroid = p => p.reduce((c, q) => [c[0] + q[0] / p.length, c[1] + q[1] / p.length], [0, 0])
const inside = ([x, y], p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const [xi, yi] = p[i], [xj, yj] = p[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c } return c }

test('brand: the still mark has 4 cells inside the 100 box', () => {
  const cs = cells(T0)
  assert.equal(cs.length, 4)
  for (const p of cs) { assert.ok(p.length >= 3); for (const [x, y] of p) assert.ok(x >= 0 && x <= 100 && y >= 0 && y <= 100) }
})

test('brand: cells do not overlap', () => {
  const cs = cells(T0)
  for (let i = 0; i < cs.length; i++) for (let j = 0; j < cs.length; j++) if (i !== j) assert.ok(!inside(centroid(cs[i]), cs[j]))
})

test('brand: any instant gives finite cells, none a sliver', () => {
  for (let t = 0; t < 200; t += 0.37) for (const p of cells(t)) {
    assert.ok(area(p) >= 1)
    for (const q of p) assert.ok(Number.isFinite(q[0]) && Number.isFinite(q[1]))
  }
})

test('brand: markSvg is deterministic, with tile and small variants', () => {
  assert.equal(markSvg({ t: 2 }), markSvg({ t: 2 }))
  assert.match(markSvg({ bg: '#050505', radius: 22 }), /<rect[^>]*rx="22"/)
  assert.notEqual(markSvg({ small: true }), markSvg({}))
  assert.match(markSvg({}), /^<svg[^>]*viewBox="0 0 100 100"/)
})
