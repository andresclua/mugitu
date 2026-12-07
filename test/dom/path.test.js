import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'

const NS = 'http://www.w3.org/2000/svg'
const P = 'M10 10 C60 -40 160 60 210 10 A50 50 0 0 1 210 110 L10 110 Z'

const P2 = 'M10 10 L110 10 A40 40 0 0 1 110 90 M150 150 C180 100 220 200 250 150'
import { tweenTo, tweenFrom, kill, read, set } from '/src/index.js'
import '/src/path.js'

// the same along / motionPath on two twins, read with the reference's own reader
async function same(stage, { along, ref, at = [0, 0.25, 0.5, 0.75, 1], tol = 0.5, keys = ['x', 'y'], easing = 'linear', ease = 'none' }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div style="position:relative"><svg xmlns="${NS}" width="300" height="220"><path id="p" d="${P}" fill="none" stroke="#000"/><path id="p2" d="${P2}" fill="none" stroke="#000"/></svg>` +
    `<div class="m" style="position:absolute;left:0;top:0;width:20px;height:10px"></div><div class="r" style="position:absolute;left:0;top:0;width:20px;height:10px"></div></div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { along: typeof along === 'function' ? along(stage) : along, duration: 1, easing }), b = gsap.to(r, { motionPath: ref, duration: 1, ease, paused: true })
  a.pause()
  for (const p of at) {
    a.progress = p; b.progress(p)
    // mugitu's twin read from its drawn matrix (the reference caches what it read once from an element it does not move)
    const M = new DOMMatrix(getComputedStyle(m).transform), mine = { x: M.e, y: M.f, rotate: Math.atan2(M.b, M.a) * 180 / Math.PI }
    for (const k of keys) {
      const u = mine[k], v = +gsap.getProperty(r, k === 'rotate' ? 'rotation' : k), d = k === 'rotate' ? ((u - v) % 360 + 540) % 360 - 180 : u - v
      ok(Math.abs(d) <= tol, `${k} at ${p}: ${u} vs ${v}`)
    }
  }
  return { a, b, m, r, gsap }
}

test('along: a selector, an element and a d string, like the reference', async stage => {
  await same(stage, { along: '#p', ref: { path: '#p' } })
  await same(stage, { along: s => s.querySelector('#p'), ref: { path: '#p' } })
  await same(stage, { along: P, ref: { path: P } })
})

test('along: constant speed on a path with arcs and two subpaths', stage => same(stage, { along: '#p2', ref: { path: '#p2' }, at: [0, 0.1, 0.3, 0.45, 0.6, 0.8, 1] }))

test('along: span reversed, past 1 and negative, like the reference', async stage => {
  for (const [s, e] of [[0.2, 0.8], [0.8, 0.2], [0, 2], [-0.5, 0.5], [0.3, 1.7]])
    await same(stage, { along: { path: '#p', span: { start: s, end: e } }, ref: { path: '#p', start: s, end: e }, at: [0, 0.25, 0.5, 0.75, 0.999, 1] })
})

test('along: offset and samples', async stage => {
  await same(stage, { along: { path: '#p', offset: { x: 5, y: -3 } }, ref: { path: '#p', offsetX: 5, offsetY: -3 } })
  await same(stage, { along: { path: '#p', samples: 4 }, ref: { path: '#p', resolution: 4 }, tol: 1 })
})

test('along: revert and kill(el) put x and y back', async stage => {
  stage.innerHTML = `<div class="m" style="width:20px;height:10px;transform:translate(7px, 3px)"></div>`
  const m = stage.querySelector('.m'), before = m.style.transform
  const a = tweenTo(m, { along: 'M0 0 L100 0', duration: 1 }); a.pause(); a.progress = 0.5
  ok(m.style.transform !== before, 'moved')
  kill(m); ok(m.style.transform !== before, 'kill leaves it where it is')
  a.revert(); eq(m.style.transform, before)
})

// ---- alignTo, pivot, face: compared on screen (the two twins sit at the same place)
async function onScreen(stage, { along, ref, at = [0, 0.3, 0.5, 0.8, 1], rot = false, pre }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div style="height:60px"></div><div style="position:relative;padding:30px"><svg xmlns="${NS}" width="600" height="440" viewBox="0 0 300 220" style="margin-left:40px"><path id="p" d="${P}" fill="none" stroke="#000"/></svg>` +
    `<div class="m" style="position:absolute;left:5px;top:12px;width:24px;height:12px;background:blue"></div><div class="r" style="position:absolute;left:5px;top:12px;width:24px;height:12px;background:red"></div></div>`
  scrollTo(0, 25)
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  if (pre) { set(m, pre); gsap.set(r, { x: pre.x, y: pre.y, rotation: pre.rotate }) }
  const a = tweenTo(m, { along, duration: 1, easing: 'linear' }), b = gsap.to(r, { motionPath: ref, duration: 1, ease: 'none', paused: true })
  a.pause()
  const c = el => { const q = el.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2, q.width, q.height] }
  for (const p of at) {
    a.progress = p; b.progress(p)
    const u = c(m), v = c(r)
    for (let k = 0; k < (rot ? 4 : 2); k++) ok(Math.abs(u[k] - v[k]) <= 0.6, `${['cx', 'cy', 'w', 'h'][k]} at ${p}: ${u[k]} vs ${v[k]}`)
  }
  scrollTo(0, 0)
}

test('along alignTo: the element\'s pivot sits on the path on screen, like the reference', async stage => {
  await onScreen(stage, { along: { path: '#p', alignTo: '#p', pivot: { x: 0.5, y: 0.5 } }, ref: { path: '#p', align: '#p', alignOrigin: [0.5, 0.5] } })
  await onScreen(stage, { along: { path: '#p', alignTo: '#p' }, ref: { path: '#p', align: '#p' } })
})

test('along alignTo \'self\' and pivot { x: 0, y: 0 }', async stage => {
  await onScreen(stage, { along: { path: '#p', alignTo: 'self' }, ref: { path: '#p', align: 'self' } })
  await onScreen(stage, { along: { path: '#p', alignTo: 'self', pivot: { x: 0.5, y: 0.5 } }, ref: { path: '#p', align: 'self', alignOrigin: [0.5, 0.5] } })
})

test('along face: true and face: 90, like the reference', async stage => {
  await same(stage, { along: { path: '#p', face: true }, ref: { path: '#p', autoRotate: true }, keys: ['x', 'y', 'rotate'] })
  await same(stage, { along: { path: '#p', face: 90 }, ref: { path: '#p', autoRotate: 90 }, keys: ['x', 'y', 'rotate'] })
  await onScreen(stage, { along: { path: '#p', alignTo: '#p', pivot: { x: 0.5, y: 0.5 }, face: true }, ref: { path: '#p', align: '#p', alignOrigin: [0.5, 0.5], autoRotate: true }, rot: true })
})
// ---- bend: keyframes joined by a curve
async function sameBend(stage, { xs, ys, bend = 1, relative = false }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div class="m" style="width:20px;height:10px"></div><div class="r" style="width:20px;height:10px"></div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { x: xs, y: ys, bend, relative, duration: 1, easing: 'linear' })
  const b = gsap.to(r, { motionPath: { path: xs.map((x, i) => ({ x, y: ys[i] })), curviness: bend, relative, fromCurrent: false }, duration: 1, ease: 'none', paused: true })
  a.pause()
  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    a.progress = p; b.progress(p)
    const M = new DOMMatrix(getComputedStyle(m).transform)
    ok(Math.abs(M.e - gsap.getProperty(r, 'x')) <= 0.5 && Math.abs(M.f - gsap.getProperty(r, 'y')) <= 0.5, `at ${p}: ${M.e},${M.f} vs ${gsap.getProperty(r, 'x')},${gsap.getProperty(r, 'y')}`)
  }
}

test('bend: x and y arrays follow the reference\'s curve through the points', async stage => {
  await sameBend(stage, { xs: [0, 120, 240], ys: [0, -80, 0] })
  await sameBend(stage, { xs: [0, 120, 240], ys: [0, -80, 0], bend: 2 })
  await sameBend(stage, { xs: [0, 100, 100, 300], ys: [0, 0, 100, 50] })
})

test('bend: relative points', stage => sameBend(stage, { xs: [0, 100, -100], ys: [0, 0, 100], relative: true }))

test('bend: a 1D array (scale) goes through every value on a smooth curve', stage => {
  const o = { s: 0 }
  const a = tweenTo(o, { s: [0, 10, 4, 8], bend: 1, duration: 1, easing: 'linear' }); a.pause()
  const at = p => { a.progress = p; return o.s }
  for (const [p, v] of [[0, 0], [1 / 3, 10], [2 / 3, 4], [1, 8]]) ok(Math.abs(at(p) - v) < 1e-6, `through ${v} at ${p}: ${at(p)}`)
  // no corner at a keyframe: the slope just before equals the slope just after
  const h = 1e-4, k = 2 / 3, l = (at(k) - at(k - h)) / h, r = (at(k + h) - at(k)) / h
  ok(Math.abs(l - r) < 0.05 * Math.max(1, Math.abs(l)), `slope ${l} vs ${r}`)
  ok(at(0.5) !== 7, 'curved, not straight')
})

test('bend: 0 or absent leaves arrays as straight keyframes', () => {
  for (const vars of [{}, { bend: 0 }]) {
    const o = { s: 0 }, a = tweenTo(o, { s: [0, 10, 4], duration: 1, easing: 'linear', ...vars }); a.pause(); a.progress = 0.25
    ok(Math.abs(o.s - 5) < 1e-6, `${JSON.stringify(vars)}: ${o.s}`)
  }
})

// ---- review fixes
test('bend: two tweens on the same key keep their own curves', () => {
  const o1 = { s: 0 }, o2 = { s: 0 }
  const a = tweenTo(o1, { s: [0, 10, 0], bend: 1, duration: 1, easing: 'linear' }), b = tweenTo(o2, { s: [0, 50, 0], bend: 1, duration: 1, easing: 'linear' })
  a.pause(); b.pause(); a.progress = 0.5; b.progress = 0.5
  ok(Math.abs(o1.s - 10) < 1e-6 && Math.abs(o2.s - 50) < 1e-6, `${o1.s}, ${o2.s}`)
})

test('along: a span that starts or ends on a whole number, like the reference', async stage => {
  // (a whole length other than [0, 1] or [1, 0] on a path of several subpaths: the reference runs a different part, not followed)
  const open = 'M10 10 C60 -40 160 60 210 10'
  for (const [path, s, e] of [['#p2', 1, 0], [open, 1, 2], [open, 2, 1], [open, 0, -1], [open, -1, 0]])
    await same(stage, { along: { path, span: { start: s, end: e } }, ref: { path, start: s, end: e }, at: [0, 0.5, 1] })
      .catch(er => { throw new Error(`${s},${e}: ${er.message}`) })
})

test('along: an easing past 1 or below 0 stays at the end, like the reference', async stage => {
  await same(stage, { along: '#p', ref: { path: '#p' }, easing: 'outBack', ease: 'back.out', at: [0.5, 0.7, 0.9] })
  await same(stage, { along: '#p', ref: { path: '#p' }, easing: 'inBack', ease: 'back.in', at: [0.1, 0.2] })
})

test('bend: a 1D curve with an easing below 0 gives numbers', () => {
  const o = { s: 0 }, a = tweenTo(o, { s: [0, 10, 4], bend: 1, duration: 1, easing: 'inBack' }); a.pause(); a.progress = 0.1
  ok(Number.isFinite(o.s), String(o.s))
})

test('along: two circles in a row each follow their own', stage => {
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="100"><circle id="c1" cx="50" cy="50" r="20"/><circle id="c2" cx="150" cy="50" r="20"/></svg>`
  const o1 = { x: 0, y: 0 }, o2 = { x: 0, y: 0 }
  const a = tweenTo(o1, { along: '#c1', duration: 1 }), b = tweenTo(o2, { along: '#c2', duration: 1 })
  a.pause(); b.pause(); a.progress = 0; b.progress = 0
  ok(Math.abs(o2.x - o1.x - 100) < 1e-6, `${o1.x} → ${o2.x}`)
})

test('along alignTo: an SVG element\'s pivot counts its own x and y, like the reference', async stage => {
  const { gsap } = await loadRef()
  stage.innerHTML = `<svg xmlns="${NS}" width="300" height="220"><path id="p" d="${P}" fill="none" stroke="#000"/>` +
    `<rect class="m" x="20" y="30" width="10" height="6"/><rect class="r" x="20" y="30" width="10" height="6"/></svg>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { along: { path: '#p', alignTo: '#p', pivot: { x: 0.5, y: 0.5 } }, duration: 1, easing: 'linear' })
  const b = gsap.to(r, { motionPath: { path: '#p', align: '#p', alignOrigin: [0.5, 0.5] }, duration: 1, ease: 'none', paused: true })
  a.pause()
  const c = el => { const q = el.getBoundingClientRect(); return [q.left + q.width / 2, q.top + q.height / 2] }
  for (const p of [0, 0.4, 1]) {
    a.progress = p; b.progress(p)
    const u = c(m), v = c(r)
    ok(Math.abs(u[0] - v[0]) <= 0.6 && Math.abs(u[1] - v[1]) <= 0.6, `at ${p}: ${u} vs ${v}`)
  }
})

test('along alignTo on an element already moved and turned, like the reference', async stage => {
  const pre = { x: 40, y: 20, rotate: 30 }
  await onScreen(stage, { pre, along: { path: '#p', alignTo: '#p', pivot: { x: 0.5, y: 0.5 }, face: true }, ref: { path: '#p', align: '#p', alignOrigin: [0.5, 0.5], autoRotate: true }, rot: true })
  await onScreen(stage, { pre, along: { path: '#p', alignTo: '#p', pivot: { x: 0.5, y: 0.5 } }, ref: { path: '#p', align: '#p', alignOrigin: [0.5, 0.5] }, rot: true })
  await onScreen(stage, { pre, along: { path: '#p', alignTo: '#p' }, ref: { path: '#p', align: '#p' }, rot: true })
  await onScreen(stage, { pre, along: { path: '#p', alignTo: '#p', face: true }, ref: { path: '#p', align: '#p', autoRotate: true }, rot: true })
})

test('along face with alignTo and no pivot keeps the transform origin, like the reference', stage =>
  onScreen(stage, { along: { path: '#p', alignTo: '#p', face: true }, ref: { path: '#p', align: '#p', autoRotate: true }, rot: true }))

test('along face with a corner pivot turns round the pivot, like the reference', stage =>
  onScreen(stage, { along: { path: '#p', alignTo: '#p', pivot: { x: 0, y: 0 }, face: true }, ref: { path: '#p', align: '#p', alignOrigin: [0, 0], autoRotate: true }, rot: true }))

test('overwrite: a later x tween takes x from a running along, and an along takes x from an x tween', stage => {
  stage.innerHTML = `<div class="m" style="width:20px;height:10px"></div>`
  const m = stage.querySelector('.m')
  const a = tweenTo(m, { along: 'M0 0 L100 100', duration: 10, easing: 'linear' }); a.progress = 0.5
  const b = tweenTo(m, { x: 500, duration: 10, easing: 'linear' }); b.progress = 0.1
  const x = parseFloat(read(m, 'x')); a.progress = 0.6
  eq(parseFloat(read(m, 'x')), x)
  kill(m)
  const c = tweenTo(m, { x: 300, duration: 10, easing: 'linear' }); c.progress = 0.5
  const d = tweenTo(m, { along: 'M0 0 L100 100', duration: 10, easing: 'linear' }); d.progress = 0.5
  const x2 = parseFloat(read(m, 'x')); c.progress = 0.9
  eq(parseFloat(read(m, 'x')), x2)
  kill(m)
})

test('bend on tweenFrom: revert puts back what was there', stage => {
  const o = { s: 5 }, a = tweenFrom(o, { s: [0, 10, 0], bend: 1, duration: 1 })
  a.revert(); eq(o.s, 5)
  stage.innerHTML = `<div class="m" style="width:20px;height:10px"></div>`
  const m = stage.querySelector('.m'); tweenTo(m, { x: 7, y: 9, duration: 0 }).progress = 1
  const before = m.style.transform, b = tweenFrom(m, { x: [0, 100, 200], y: [0, -50, 0], bend: 1, duration: 1 })
  b.revert(); eq(m.style.transform, before)
})

test('a property named relative still animates with path imported', () => {
  const o = { relative: 0 }, a = tweenTo(o, { relative: 10, duration: 1 }); a.pause(); a.progress = 1
  eq(o.relative, 10)
})
