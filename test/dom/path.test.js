import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'

const NS = 'http://www.w3.org/2000/svg'
const P = 'M10 10 C60 -40 160 60 210 10 A50 50 0 0 1 210 110 L10 110 Z'

const P2 = 'M10 10 L110 10 A40 40 0 0 1 110 90 M150 150 C180 100 220 200 250 150'
import { tweenTo, kill } from '/src/index.js'
import '/src/path.js'

// the same along / motionPath on two twins, read with the reference's own reader
async function same(stage, { along, ref, at = [0, 0.25, 0.5, 0.75, 1], tol = 0.5, keys = ['x', 'y'] }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div style="position:relative"><svg xmlns="${NS}" width="300" height="220"><path id="p" d="${P}" fill="none" stroke="#000"/><path id="p2" d="${P2}" fill="none" stroke="#000"/></svg>` +
    `<div class="m" style="position:absolute;left:0;top:0;width:20px;height:10px"></div><div class="r" style="position:absolute;left:0;top:0;width:20px;height:10px"></div></div>`
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = tweenTo(m, { along: typeof along === 'function' ? along(stage) : along, duration: 1, easing: 'linear' }), b = gsap.to(r, { motionPath: ref, duration: 1, ease: 'none', paused: true })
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
async function onScreen(stage, { along, ref, at = [0, 0.3, 0.5, 0.8, 1], rot = false }) {
  const { gsap } = await loadRef()
  stage.innerHTML = `<div style="height:60px"></div><div style="position:relative;padding:30px"><svg xmlns="${NS}" width="600" height="440" viewBox="0 0 300 220" style="margin-left:40px"><path id="p" d="${P}" fill="none" stroke="#000"/></svg>` +
    `<div class="m" style="position:absolute;left:5px;top:12px;width:24px;height:12px;background:blue"></div><div class="r" style="position:absolute;left:5px;top:12px;width:24px;height:12px;background:red"></div></div>`
  scrollTo(0, 25)
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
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
