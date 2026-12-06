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

// ---- trace: mugitu's element and the reference's, side by side; the dash styles compared at each progress
import { tweenTo, tweenFrom, tweenFromTo, kill } from '/src/index.js'
import { svg } from '/src/svg.js'

const dash = el => {
  const s = getComputedStyle(el), n = v => v === 'none' ? 'none' : v.split(/[ ,]+/).map(x => (+parseFloat(x).toFixed(2))).join(' ')
  return n(s.strokeDasharray) + ' / ' + (+parseFloat(s.strokeDashoffset).toFixed(2))
}
// trace value → the reference's drawSVG value (mugitu numbers are fractions)
const ref = v => typeof v === 'number' ? v * 100 + '%' : v && typeof v === 'object' && !Array.isArray(v)
  ? `${typeof v.start === 'number' ? v.start * 100 + '%' : v.start} ${typeof v.end === 'number' ? v.end * 100 + '%' : v.end}${v.wrap === false ? ' nowrap' : ''}${v.live ? ' live' : ''}` : v
async function sameTrace(stage, { shape = '<path d="M10 10 L110 10 L110 60"/>', css = '', from, to, mode = 'fromTo', at = [0, 0.5, 1], before }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200" style="${css}"><g class="m">${shape}</g><g class="r">${shape}</g></svg>`
  const m = stage.querySelector('.m').firstElementChild, r = stage.querySelector('.r').firstElementChild
  for (const e of [m, r]) { e.setAttribute('stroke', 'black'); e.setAttribute('fill', 'none'); before && before(e) }
  const lin = { duration: 1, easing: 'linear' }, rl = { duration: 1, ease: 'none', paused: true }
  const a = mode === 'fromTo' ? tweenFromTo(m, { trace: [from, to], ...lin }) : mode === 'from' ? tweenFrom(m, { trace: from, ...lin }) : tweenTo(m, { trace: to, ...lin })
  const b = mode === 'fromTo' ? gsap.fromTo(r, { drawSVG: ref(from) }, { drawSVG: ref(to), ...rl }) : mode === 'from' ? gsap.from(r, { drawSVG: ref(from), ...rl }) : gsap.to(r, { drawSVG: ref(to), ...rl })
  a.pause()
  for (const p of at) { a.progress = p; b.progress(p); eq(dash(m), dash(r), `at ${p}`) }
  return { a, b, m, r }
}

test('trace: [0, 1] on a path, like the reference', stage => sameTrace(stage, { from: 0, to: 1, at: [0, 0.25, 0.5, 0.999, 1] }))

test('trace: start/end objects and the "20% 80%" and "40px" strings', async stage => {
  await sameTrace(stage, { from: 0, to: { start: 0.2, end: 0.8 } })
  await sameTrace(stage, { from: '20% 80%', to: '40px 100%' })
  await sameTrace(stage, { from: '10%', to: '30px' })
  await sameTrace(stage, { from: '50% 50%', to: { start: -0.2, end: 0.4 } })
  await sameTrace(stage, { from: '80% 20%', to: { start: 0.3, end: 1 } })
})

test('trace: every shape (circle, ellipse, line, polyline, polygon, rect)', async stage => {
  for (const shape of ['<circle cx="50" cy="50" r="30"/>', '<ellipse cx="60" cy="50" rx="40" ry="20"/>', '<line x1="10" y1="10" x2="90" y2="60"/>',
    '<polyline points="10,10 50,60 90,10"/>', '<polygon points="10,10 50,60 90,10"/>', '<rect x="10" y="10" width="80" height="40"/>'])
    await sameTrace(stage, { shape, from: 0, to: { start: 0.1, end: 0.7 } })
})

test('trace: rect with rx is measured with its corners', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><rect x="10" y="10" width="80" height="40" rx="10" stroke="black"/></svg>`
  const el = stage.querySelector('rect')
  ok(Math.abs(svg.length(el) - el.getTotalLength()) < el.getTotalLength() * 0.005, `${svg.length(el)} vs ${el.getTotalLength()}`)
})

test('trace: tweenFrom and an interrupted trace start from what is drawn', async stage => {
  await sameTrace(stage, { from: { start: 0.2, end: 0.6 }, mode: 'from' })
  await sameTrace(stage, { to: 1, mode: 'to', before: e => { e.style.strokeDasharray = '30 70'; e.style.strokeDashoffset = '-10' } })
  await sameTrace(stage, { to: { start: 0.5, end: 0.5 }, mode: 'to' }) // from a plain stroke
  await sameTrace(stage, { to: 1, mode: 'to', css: '', before: e => e.setAttribute('style', 'stroke-dasharray: 20px 200px') })
})

test('trace: wrap false and live', async stage => {
  await sameTrace(stage, { from: 0, to: { start: 0.8, end: 0.2, wrap: false } })
  await sameTrace(stage, { from: 0, to: { start: 0, end: 0.5, live: true } })
  await sameTrace(stage, { css: 'transform:scale(2);transform-origin:0 0', shape: '<path d="M10 10 L110 10" vector-effect="non-scaling-stroke"/>', from: 0, to: { start: 0, end: 0.5 } })
})

test('trace: revert and kill(el) put the dash styles back', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path d="M10 10 L110 10" stroke="black" style="stroke-dasharray: 5 5"/></svg>`
  const el = stage.querySelector('path'), was = el.style.cssText
  const a = tweenTo(el, { trace: 0.5, duration: 1 }); a.pause(); a.progress = 0.5
  a.revert()
  eq(el.style.cssText, was)
  const b = tweenFromTo(el, { trace: [0, 1], duration: 1 }); b.pause(); b.progress = 0.5
  kill(el)
  ok(el.style.strokeDashoffset, 'kill leaves the last frame, like any property')
  b.revert()
  eq(el.style.cssText, was, 'revert after kill')
})

test('svg.length and svg.traced equal getLength and getPosition', async stage => {
  const { DrawSVGPlugin } = await loadRef()
  for (const shape of ['<path d="M10 10 C 40 80 80 -40 110 10"/>', '<circle cx="50" cy="50" r="30"/>', '<ellipse cx="60" cy="50" rx="40" ry="20"/>', '<polyline points="10,10 50,60 90,10"/>', '<line x1="10" y1="10" x2="90" y2="60"/>']) {
    stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200">${shape}</svg>`
    const el = stage.querySelector('svg').firstElementChild
    ok(Math.abs(svg.length(el) - DrawSVGPlugin.getLength(el)) < 0.01, `${shape}: ${svg.length(el)} vs ${DrawSVGPlugin.getLength(el)}`)
    const [s, e] = DrawSVGPlugin.getPosition(el), t = svg.traced(el)
    ok(Math.abs(t.start - s) < 0.01 && Math.abs(t.end - e) < 0.01, `${shape} plain: ${JSON.stringify(t)} vs ${s},${e}`)
    el.style.strokeDasharray = '30 70'; el.style.strokeDashoffset = '-10'
    const [s2, e2] = DrawSVGPlugin.getPosition(el), t2 = svg.traced(el)
    ok(Math.abs(t2.start - s2) < 0.01 && Math.abs(t2.end - e2) < 0.01, `${shape} dashed: ${JSON.stringify(t2)} vs ${s2},${e2}`)
  }
})
