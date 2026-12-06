import { test } from 'node:test'
import assert from 'node:assert/strict'
import { parse, stringify, split, cubicAt } from '../src/geom.js'

const near = (a, b, e = 0.001, m = '') => assert.ok(Math.abs(a - b) <= e, `${m} ${a} vs ${b}`)
// the last point of each subpath
const ends = raw => raw.map(s => [s[s.length - 2], s[s.length - 1]])

test('geom: parse turns every command into cubics', () => {
  const raw = parse('M10 10 L20 10 H30 V20 C30 30 40 30 40 20 S50 10 50 20 Q60 30 70 20 T90 20 A10 10 0 0 1 110 20 Z m5 5 l10 0 h5 v5 z')
  assert.equal(raw.length, 2)
  for (const s of raw) assert.equal((s.length - 2) % 6, 0, 'x0,y0 then groups of 6')
  // the arc ends at 110,20, then Z closes back to 10,10
  const a = raw[0]
  near(a[a.length - 2], 10); near(a[a.length - 1], 10)
  assert.ok(a.some((v, i) => i % 2 === 0 && Math.abs(v - 110) < 1e-6 && Math.abs(a[i + 1] - 20) < 1e-6), 'the arc end is a point')
  // relative moveto starts from the closed subpath's start (10,10) → 15,15
  near(raw[1][0], 15); near(raw[1][1], 15)
  assert.deepEqual(ends(raw)[1].map(Math.round), [15, 15])
})

test('geom: a line is a cubic with its controls on the line', () => {
  const [s] = parse('M0 0 L30 0')
  assert.equal(s.length, 8)
  near(s[2], 10); near(s[3], 0); near(s[4], 20); near(s[5], 0); near(s[6], 30)
})

test('geom: stringify(parse(d)) round-trips', () => {
  const d = 'M10 10 C20 0 30 0 40 10 L40 40 Q25 55 10 40 Z'
  const a = parse(d), b = parse(stringify(a))
  assert.equal(a.length, b.length)
  a.forEach((s, i) => s.forEach((v, j) => near(v, b[i][j], 0.001)))
  assert.match(stringify(a, 1), /^M10,10 C/)
})

test('geom: split at 0.5 halves a cubic', () => {
  const seg = [0, 0, 0, 10, 10, 10, 10, 0]
  const [l, r] = split(seg, 0.5)
  const m = cubicAt(seg, 0.5)
  near(l[6], m.x); near(l[7], m.y); near(r[0], m.x); near(r[1], m.y)
  near(cubicAt(l, 1).x, cubicAt(r, 0).x)
})

test('geom: arc flags written together (0 1080 0) parse like the browser', () => {
  const a = parse('M10 50a40 40 0 1080 0a40 40 0 10-80 0z'), b = parse('M10 50a40 40 0 1 0 80 0a40 40 0 1 0 -80 0z')
  assert.equal(a.length, 1); assert.equal(a[0].length, b[0].length)
  a[0].forEach((v, i) => near(v, b[0][i], 1e-9))
})

test('geom: an arc that ends where it starts is left out, and a lone moveto makes no subpath', () => {
  const s = stringify(parse('M10 10A5 5 0 0 1 10 10L20 20'))
  assert.ok(!/NaN/.test(s), s)
  const r = parse('M0 0M10 10L20 20')
  assert.equal(r.length, 1); assert.equal(r[0][0], 10)
})
