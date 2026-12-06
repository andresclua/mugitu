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

// ---- morph: the same start and end as the reference, and a halfway frame close to its
const STAR = 'M50 5 L61 39 L97 39 L68 61 L79 95 L50 74 L21 95 L32 61 L3 39 L39 39 Z'
const CIRC = 'M50 20 A30 30 0 1 1 49.99 20 Z'
const RING = 'M50 10 A40 40 0 1 1 49.99 10 Z M50 30 A20 20 0 1 0 50.01 30 Z'
const bbox = el => { const b = el.getBBox(); return [b.x, b.y, b.width, b.height] }
const nearBox = (a, b, e, msg) => a.forEach((v, i) => near(v, b[i], e, `${msg} [${i}]`))
async function sameMorph(stage, { from = STAR, to, vars = {}, rvars = {}, extra = '' }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path class="m" d="${from}"/><path class="r" d="${from}"/>${extra}</svg>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { morph: typeof to === 'function' ? to('m') : { to, ...vars }, duration: 1, easing: 'linear' })
  const b = gsap.to(r, { morphSVG: typeof to === 'function' ? to('r') : { shape: to, ...rvars }, duration: 1, ease: 'none', paused: true })
  a.pause()
  return { a, b, m, r }
}

test('morph: ends with the target\'s d and starts with its own', async stage => {
  const { a, b, m, r } = await sameMorph(stage, { to: CIRC })
  a.progress = 0; b.progress(0)
  nearBox(bbox(m), bbox(r), 0.5, 'p0')
  near(m.getTotalLength(), r.getTotalLength(), 0.5, 'p0 length')
  a.progress = 1; b.progress(1)
  eq(m.getAttribute('d'), r.getAttribute('d'), 'p1')
})

test('morph: to a selector, an element, a string and a shape', async stage => {
  for (const to of [k => k === 'm' ? '#c' : '#c', k => document.querySelector('#c'), () => CIRC, () => '#rc']) {
    const { a, b, m, r } = await sameMorph(stage, { to, extra: `<path id="c" d="${CIRC}"/><rect id="rc" x="10" y="10" width="60" height="40"/>` })
    a.progress = 1; b.progress(1)
    nearBox(bbox(m), bbox(r), 0.5, 'p1 box')
    near(m.getTotalLength(), r.getTotalLength(), 0.5, 'p1 length')
  }
})

test('morph: star to circle, halfway has no jump', async stage => {
  const { a, b, m, r } = await sameMorph(stage, { to: CIRC })
  a.progress = 0.5; b.progress(0.5)
  nearBox(bbox(m), bbox(r), 3, 'p.5 box')
  // no point flies off: every point within 1.5× the bigger shape's reach of the center
  const raw = parse(m.getAttribute('d'))
  for (const s of raw) for (let i = 0; i < s.length; i += 2) ok(Math.hypot(s[i] - 50, s[i + 1] - 50) < 1.5 * 47, `point ${s[i]},${s[i + 1]}`)
})

test('morph: different numbers of subpaths (a ring to a circle)', async stage => {
  for (const [from, to] of [[STAR, RING], [RING, CIRC]]) {
    const { a, b, m, r } = await sameMorph(stage, { from, to })
    a.progress = 0.5; b.progress(0.5)
    eq(parse(m.getAttribute('d')).length, parse(r.getAttribute('d')).length, 'subpaths halfway')
    nearBox(bbox(m), bbox(r), 3, `${from === STAR ? 'star→ring' : 'ring→circle'} p.5 box`)
    a.progress = 1; b.progress(1)
    eq(m.getAttribute('d'), r.getAttribute('d'), 'p1')
  }
})

test('morph: startPoint auto picks the rotation with the least travel; reverse only without fill', () => {
  const [A, B] = svg.match(STAR, CIRC), k = B.startPoint
  ok(Number.isInteger(k), 'startPoint is the chosen rotation')
  // (travel with the two centres laid on each other)
  const ctr = s => { let x = 0, y = 0, n = 0; for (let i = 0; i < s.length; i += 6) { x += s[i]; y += s[i + 1]; n++ } return [x / n, y / n] }
  const cost = (a, b) => { const [ax, ay] = ctr(a), [bx, by] = ctr(b); let c = 0; for (let i = 0; i < a.length; i += 6) c += (a[i] - b[i] - ax + bx) ** 2 + (a[i + 1] - b[i + 1] - ay + by) ** 2; return c }
  // the same B rotated by every other start: none costs less
  const b = B[0], best = cost(A[0], b), n = (b.length - 2) / 6
  for (let j = 1; j < n; j++) {
    const rot = b.slice(2 + j * 6).concat(b.slice(2, 2 + j * 6)), alt = [rot[rot.length - 2], rot[rot.length - 1], ...rot]
    ok(cost(A[0], alt) >= best - 1e-6, `rotation ${j} costs less`)
  }
  eq(svg.match(STAR, CIRC, { startPoint: 3 })[1].startPoint, 3)
})

test('morph: decimals, updatePath false and on.frame', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path d="${STAR}"/></svg>`
  const el = stage.querySelector('path')
  const a = tweenTo(el, { morph: { to: CIRC, decimals: 1 }, duration: 1 }); a.pause(); a.progress = 0.5
  ok(!/\.\d\d/.test(el.getAttribute('d')), 'one decimal: ' + el.getAttribute('d').slice(0, 60))
  a.revert()
  let got = null
  const b = tweenTo(el, { morph: { to: CIRC, updatePath: false, on: { frame: (p, t) => { got = [p, t] } } }, duration: 1 }); b.pause(); b.progress = 0.5
  eq(el.getAttribute('d'), STAR, 'the path is left alone')
  ok(got && Array.isArray(got[0][0]) && got[1] === el, 'frame gets the raw path and the element')
  b.revert()
})

test('morph: revert and kill(el) put the d back', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path d="${STAR}"/></svg>`
  const el = stage.querySelector('path')
  const a = tweenTo(el, { morph: CIRC, duration: 1 }); a.pause(); a.progress = 0.5
  kill(el)
  ok(el.getAttribute('d') !== STAR, 'kill leaves the last frame')
  a.revert()
  eq(el.getAttribute('d'), STAR)
})

// ---- rotational morph: points travel round a pivot, so a turned shape keeps its size halfway
const BAR = 'M20 45 L80 45 L80 55 L20 55 Z', BAR90 = 'M55 20 L55 80 L45 80 L45 20 Z'
const LEAF = 'M20 50 C20 20 80 20 80 50 C80 80 20 80 20 50 Z', LEAF90 = 'M50 20 C80 20 80 80 50 80 C20 80 20 20 50 20 Z'
test('morph rotational: a shape turned 90° keeps its size halfway', async stage => {
  const { a, b, m, r } = await sameMorph(stage, { from: BAR, to: BAR90, vars: { mode: 'rotational' }, rvars: { type: 'rotational' } })
  a.progress = 0.5; b.progress(0.5)
  nearBox(bbox(m), bbox(r), 2, `p.5 box ${bbox(m).map(Math.round)} vs ${bbox(r).map(Math.round)}`)
  ok(bbox(m)[2] > 40, 'linear would shrink it')
  // the reference does not land on the target at p = 1 in this mode (it shows the start or the last frame): mugitu does
  a.progress = 1
  eq(m.getAttribute('d'), BAR90, 'p1')
})

test('morph rotational: pivot "0% 0%" and { from, to }', async stage => {
  for (const [pivot, origin] of [['0% 0%', '0% 0%'], [{ from: '0% 0%', to: '100% 100%' }, '0% 0%, 100% 100%']]) {
    const { a, b, m, r } = await sameMorph(stage, { from: BAR, to: BAR90, vars: { mode: 'rotational', pivot }, rvars: { type: 'rotational', origin } })
    for (const p of [0.25, 0.5, 0.75]) { a.progress = p; b.progress(p); nearBox(bbox(m), bbox(r), 2, `${origin} p${p} box ${bbox(m).map(Math.round)} vs ${bbox(r).map(Math.round)}`) }
  }
})

test('morph rotational: handles angle and linear', async stage => {
  for (const [handles, curveMode] of [['angle', true], ['linear', false]]) {
    const { a, b, m, r } = await sameMorph(stage, { from: LEAF, to: LEAF90, vars: { mode: 'rotational', handles }, rvars: { type: 'rotational', curveMode } })
    for (const p of [0.25, 0.5]) {
      a.progress = p; b.progress(p)
      // (on curves the reference's pivot sits off its box's centre, by 2 px here: an open difference, so 2.5)
      nearBox(bbox(m), bbox(r), 2.5, `${handles} p${p} box ${bbox(m).map(Math.round)} vs ${bbox(r).map(Math.round)}`)
      near(m.getTotalLength(), r.getTotalLength(), 3, `${handles} p${p} length`)
    }
  }
})
test('morph rotational: handles linear turns the handles round the pivot, not round their anchor', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path d="${LEAF}"/></svg>`
  const el = stage.querySelector('path'), at = handles => { const t = tweenTo(el, { morph: { to: CIRC, mode: 'rotational', handles }, duration: 1 }); t.pause(); t.progress = 0.5; const d = el.getAttribute('d'); t.revert(); return d }
  ok(at('angle') !== at('linear'), 'the two differ')
})

// ---- module functions
test('svg.toPath: same look as the reference convertToPath', async stage => {
  const { MorphSVGPlugin } = await loadRef()
  const shapes = ['<rect x="10" y="10" width="80" height="40" rx="8"/>', '<rect x="10" y="10" width="80" height="40"/>', '<circle cx="50" cy="50" r="30"/>', '<ellipse cx="50" cy="50" rx="40" ry="20"/>', '<line x1="10" y1="10" x2="90" y2="60"/>', '<polygon points="10,10 90,10 50,80"/>', '<polyline points="10,10 90,10 50,80"/>']
  for (const s of shapes) {
    const attrs = ' class="k" fill="red" stroke-width="3" data-x="1"'
    stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><g>${s.replace('/>', attrs + ' id="m"/>')}</g><g>${s.replace('/>', attrs + ' id="r"/>')}</g></svg>`
    const m = svg.toPath(stage.querySelector('#m')), r = MorphSVGPlugin.convertToPath(stage.querySelector('#r'))[0]
    eq(m.tagName, 'path', s)
    near(m.getTotalLength(), r.getTotalLength(), r.getTotalLength() * 0.005, s + ' length')
    for (const k of ['class', 'fill', 'stroke-width', 'data-x']) eq(m.getAttribute(k), r.getAttribute(k), `${s} ${k}`)
    eq(m.id, 'm', 'keeps the id')
    eq(stage.querySelector('svg > g').firstElementChild, m, 'takes its place')
  }
  stage.innerHTML = `<svg xmlns="${NS}"><circle cx="5" cy="5" r="3"/></svg>`
  const c = stage.querySelector('circle'), p = svg.toPath(c, { replace: false })
  ok(c.isConnected && !p.isConnected, 'replace: false leaves the shape')
})

test('svg.defaults changes morph\'s defaults', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path d="${STAR}"/></svg>`
  const el = stage.querySelector('path')
  svg.defaults({ decimals: 0 })
  try {
    const a = tweenTo(el, { morph: CIRC, duration: 1 }); a.pause(); a.progress = 0.5
    ok(!/\./.test(el.getAttribute('d')), 'no decimals: ' + el.getAttribute('d').slice(0, 60))
    a.revert()
  } finally { svg.defaults({ decimals: 2 }) }
})

test('svg.pointAt / measure / slice on an element and on a d string', stage => {
  const D = 'M10 50 C10 0 90 0 90 50 S170 100 170 50'
  stage.innerHTML = `<svg xmlns="${NS}"><path d="${D}"/></svg>`
  const el = stage.querySelector('path'), L = el.getTotalLength()
  for (const src of [el, D]) {
    near(svg.measure(src).total, L, L * 0.002, 'total')
    ok(Array.isArray(svg.measure(src).segs), 'segs')
    for (const p of [0, 0.3, 0.75, 1]) {
      const q = svg.pointAt(src, p), b = el.getPointAtLength(p * L)
      near(q.x, b.x, 0.5, `x at ${p}`); near(q.y, b.y, 0.5, `y at ${p}`)
      ok(!('angle' in q), 'no angle unless asked')
    }
    const t = svg.pointAt(src, 0.5, { angle: true }), b1 = el.getPointAtLength(0.5 * L - 0.1), b2 = el.getPointAtLength(0.5 * L + 0.1)
    near(t.angle, Math.atan2(b2.y - b1.y, b2.x - b1.x) * 180 / Math.PI, 1, 'angle')
    const s = svg.slice(src, 0.2, 0.7)
    eq(typeof s, 'string')
    stage.querySelector('svg').insertAdjacentHTML('beforeend', `<path class="s" d="${s}"/>`)
    near(stage.querySelector('.s').getTotalLength(), 0.5 * L, L * 0.005, 'slice length')
    stage.querySelector('.s').remove()
  }
})

test('svg.alignMatrix maps one element\'s box onto another\'s', async stage => {
  const { MotionPathPlugin } = await loadRef()
  stage.innerHTML = `<div style="position:relative;width:400px;height:300px"><div id="a" style="position:absolute;left:20px;top:30px;width:50px;height:40px;transform:rotate(10deg)"></div>
    <svg xmlns="${NS}" width="300" height="200" style="position:absolute;left:100px;top:50px"><g transform="translate(20 10) scale(1.5)"><rect id="b" x="10" y="10" width="30" height="20"/></g></svg></div>`
  const a = stage.querySelector('#a'), b = stage.querySelector('#b')
  for (const [f, t] of [[a, b], [b, a]]) {
    const m = svg.alignMatrix(f, t), r = MotionPathPlugin.getAlignMatrix(f, t)
    for (const k of ['a', 'b', 'c', 'd', 'e', 'f']) near(m[k], r[k], 0.05, `${f.id}→${t.id} ${k}`)
  }
  // a pivot (fractions of each box): set as from's transform, from's pivot lands on to's
  for (const pivot of [{ x: 0.5, y: 0.5 }, { x: 1, y: 0.25 }]) {
    a.style.transform = 'none'
    const m = svg.alignMatrix(a, b, { pivot })
    a.style.transformOrigin = '0 0'; a.style.transform = m.toString()
    const ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect()
    near(ra.left + ra.width * pivot.x, rb.left + rb.width * pivot.x, 0.5, `pivot ${pivot.x} x`)
    near(ra.top + ra.height * pivot.y, rb.top + rb.height * pivot.y, 0.5, `pivot ${pivot.y} y`)
  }
})

// ---- even (mugitu/svg-even): both shapes resampled to evenly spaced points
const chords = s => { const o = []; for (let i = 6; i < s.length; i += 6) o.push(Math.hypot(s[i] - s[i - 6], s[i + 1] - s[i - 5])); return o }
test('even: resamples both shapes to evenly spaced points', async stage => {
  await import('/src/svg-even.js')
  const [A, B] = svg.match(LEAF, CIRC, { even: true })
  for (const s of [A[0], B[0]]) {
    const c = chords(s), mean = c.reduce((a, b) => a + b) / c.length
    for (const v of c) ok(Math.abs(v - mean) < mean * 0.05, `chord ${v} vs ${mean}`)
  }
  // like the reference: a point every 4 px of the longer shape
  eq((A[0].length - 2) / 6, Math.ceil(Math.max(svg.measure(LEAF).total, svg.measure(CIRC).total) / 4))
  eq((B[0].length - 2) / 6, (A[0].length - 2) / 6)
  // the outline is kept: the resampled leaf measures as the leaf
  near(svg.measure([A[0]]).total, svg.measure(LEAF).total, 0.5, 'same length')
})

test('even: n points and keepCorners', async stage => {
  await import('/src/svg-even.js')
  const [A] = svg.match(STAR, CIRC, { even: 37 })
  eq((A[0].length - 2) / 6, 37)
  const [K] = svg.match(STAR, CIRC, { even: { points: 37, keepCorners: true } })
  const pts = []; for (let i = 0; i < K[0].length; i += 6) pts.push(K[0][i] + ',' + K[0][i + 1])
  for (const c of ['50,5', '61,39', '97,39', '68,61', '79,95', '50,74', '21,95', '32,61', '3,39', '39,39']) ok(pts.some(p => { const [x, y] = p.split(',').map(Number), [a, b] = c.split(',').map(Number); return Math.hypot(x - a, y - b) < 0.01 }), 'corner ' + c)
  // curviness 0: straight pieces (the handles sit on the points)
  const [Z] = svg.match(LEAF, CIRC, { even: { points: 12, curviness: 0 } }), z = Z[0]
  for (let i = 0; i + 8 <= z.length; i += 6) { near(z[i + 2], z[i], 0.001, 'handle x'); near(z[i + 5], z[i + 7], 0.001, 'handle y') }
})

test('even: ends with the target\'s exact d', async stage => {
  await import('/src/svg-even.js')
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path d="${STAR}"/></svg>`
  const el = stage.querySelector('path'), a = tweenTo(el, { morph: { to: CIRC, even: true }, duration: 1 }); a.pause()
  a.progress = 0.5; ok(parse(el.getAttribute('d'))[0].length > 100, 'resampled halfway')
  a.progress = 1; eq(el.getAttribute('d'), CIRC)
  a.revert()
})

test('even without the import throws a clear error', () => {
  const h = svg._even
  delete svg._even
  try {
    let err = ''
    try { svg.match(STAR, CIRC, { even: true }) } catch (e) { err = e.message }
    eq(err, "import 'mugitu/svg-even' to use even")
  } finally { if (h) svg._even = h }
})


// ---- review fixes
test('morph: tweenFrom starts at the target and ends with the element\'s own d', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200"><path class="m" d="${CIRC}"/><path class="r" d="${CIRC}"/></svg>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenFrom(m, { morph: STAR, duration: 1, easing: 'linear' }), b = gsap.from(r, { morphSVG: STAR, duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of [0, 0.5]) { a.progress = p; b.progress(p); nearBox(bbox(m), bbox(r), p ? 3 : 0.5, `p${p}`) }
  a.progress = 1; eq(m.getAttribute('d'), CIRC, 'p1')
  a.revert(); eq(m.getAttribute('d'), CIRC, 'revert')
})

test('trace live: the drawn part follows a new length', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="200" viewBox="0 0 300 200"><path class="m" d="M10 10 L110 10" vector-effect="non-scaling-stroke" stroke="black"/><path class="r" d="M10 10 L110 10" vector-effect="non-scaling-stroke" stroke="black"/></svg>`
  const s = stage.querySelector('svg'), m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenFromTo(m, { trace: [0, 1], duration: 1, easing: 'linear' }), b = gsap.fromTo(r, { drawSVG: 0 }, { drawSVG: '100%', duration: 1, ease: 'none', paused: true })
  a.pause(); a.progress = 0.5; b.progress(0.5)
  s.setAttribute('width', 600); s.setAttribute('height', 400)
  a.progress = 1; b.progress(1)
  eq(getComputedStyle(m).strokeDasharray, getComputedStyle(r).strokeDasharray, 'p1 after resize')
})

test('morph: shapes of about the same size pair by position, like the reference', async stage => {
  const A = 'M10 50 A10 10 0 1 1 10.01 50 Z M70 50 A10.2 10.2 0 1 1 70.01 50 Z', B = 'M10 120 A10.2 10.2 0 1 1 10.01 120 Z M70 120 A10 10 0 1 1 70.01 120 Z'
  const { a, b, m, r } = await sameMorph(stage, { from: A, to: B })
  a.progress = 0.5; b.progress(0.5)
  const xs = el => parse(el.getAttribute('d')).map(s => Math.round(box(s)[0])).sort((p, q) => p - q)
  const box = s => { let x = Infinity; for (let i = 0; i < s.length; i += 2) x = Math.min(x, s[i]); return [x] }
  eq(xs(m).join(), xs(r).join(), 'each circle goes straight down')
})
