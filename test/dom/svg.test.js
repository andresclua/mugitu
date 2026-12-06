import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { parse, stringify, shapeToRaw, measure, pointAt, slice } from '/src/geom.js'

const NS = 'http://www.w3.org/2000/svg'
const near = (a, b, e, msg) => ok(Math.abs(a - b) <= e, `${msg}: ${a} vs ${b}`)
const PATHS = [
  'M10 10 L90 10 L90 90 Z',
  'M10 50 C10 0 90 0 90 50 S170 100 170 50',
  'M10 80 Q50 10 90 80 T170 80',
  'M20 50 A30 30 0 1 1 80 50 A30 30 0 1 1 20 50',
  'M10 10 a40 20 30 0 1 60 40 a40 20 30 1 0 -30 30',
  'M10 10 h50 v30 h-50 z m70 0 h20 v20 h-20 z',
  'M0 0 C0 0 0 0 100 0',
  'M5 5 l20 40 l20 -40 l20 40'
]
const svgOf = (stage, inner) => { stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200">${inner}</svg>`; return stage.querySelector('svg') }

test('geom: measure equals getTotalLength', stage => {
  for (const d of PATHS) {
    const p = svgOf(stage, `<path d="${d}"/>`).firstChild, L = p.getTotalLength()
    near(measure(parse(d)).total, L, L * 0.005, d)
  }
})

test('geom: pointAt equals getPointAtLength', stage => {
  for (const d of PATHS) {
    const p = svgOf(stage, `<path d="${d}"/>`).firstChild, L = p.getTotalLength(), raw = parse(d), m = measure(raw)
    for (const f of [0, 0.25, 0.5, 0.75, 1]) {
      const a = pointAt(raw, f, m), b = p.getPointAtLength(f * L)
      near(a.x, b.x, 0.5, `${d} x@${f}`); near(a.y, b.y, 0.5, `${d} y@${f}`)
    }
  }
})

test('geom: shapeToRaw equals each shape\'s own getTotalLength', stage => {
  const shapes = ['<rect x="10" y="10" width="80" height="40"/>', '<rect x="10" y="10" width="80" height="40" rx="10"/>',
    '<rect x="10" y="10" width="80" height="40" rx="10" ry="5"/>', '<circle cx="50" cy="50" r="30"/>', '<ellipse cx="60" cy="50" rx="40" ry="20"/>',
    '<line x1="10" y1="10" x2="90" y2="60"/>', '<polyline points="10,10 50,60 90,10"/>', '<polygon points="10,10 50,60 90,10"/>']
  for (const s of shapes) {
    const el = svgOf(stage, s).firstChild, L = el.getTotalLength()
    near(measure(shapeToRaw(el)).total, L, L * 0.005, s)
    // the same drawn shape: its points along the outline land on the element's own
    const raw = shapeToRaw(el), m = measure(raw), a = pointAt(raw, 0.5, m), b = el.getPointAtLength(L / 2)
    near(a.x, b.x, 0.75, s + ' x'); near(a.y, b.y, 0.75, s + ' y')
  }
})

test('geom: slice keeps the piece between a and b', stage => {
  const d = PATHS[1], raw = parse(d), m = measure(raw), piece = slice(raw, 0.25, 0.75)
  const pm = measure(piece)
  near(pm.total, m.total / 2, m.total * 0.005, 'half the length')
  const s = pointAt(piece, 0, pm), e = pointAt(piece, 1, pm), A = pointAt(raw, 0.25, m), B = pointAt(raw, 0.75, m)
  near(s.x, A.x, 0.5, 'start x'); near(e.x, B.x, 0.5, 'end x'); near(e.y, B.y, 0.5, 'end y')
  eq(typeof stringify(piece), 'string')
})
