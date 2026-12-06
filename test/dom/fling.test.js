import { test, ok, eq } from './assert.js'
import { loadRef, frame } from './ref.js'
import { kill, engine } from '/src/index.js'
import { fling, track, velocity } from '/src/fling.js'

const AT = [0, 0.02, 0.1, 0.25, 0.5, 0.75, 0.9, 1]
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`)

// (the engine is manual in tests: a tick after each frame)
const tick = async () => { await frame(); engine.tick(1 / 60) }

// the same fling on two plain objects: duration and every sampled value like the reference's
// (the reference renders its first frame with a default duration: primed before reading)
async function same(props, { decay, duration, start = {} } = {}) {
  const { gsap } = await loadRef()
  const m = { x: 0, y: 0, ...start }, r = { x: 0, y: 0, ...start }
  const inertia = {}
  for (const k in props) {
    const { velocity: v, land, min, max } = props[k]
    inertia[k] = { velocity: v, ...(land !== undefined && { end: land }), ...(min != null && { min }), ...(max != null && { max }) }
  }
  const a = fling(m, { ...props, ...(decay && { decay }), ...(duration && { duration }) })
  const b = gsap.to(r, { inertia: { ...inertia, ...(decay && { resistance: decay }), ...(duration && { duration }) }, paused: true })
  a.pause(); b.progress(0.00001)
  near(a.duration, b.duration(), 1e-3, 'duration')
  for (const p of AT) {
    a.progress = p; b.progress(p)
    for (const k in props) near(m[k], r[k], 0.01, `${k} at ${p}`)
  }
  b.kill(); a.kill()
  return { a } // (a tween is thenable: await would unwrap it)
}

test('fling: natural landing, like the reference', async () => {
  await same({ x: { velocity: 1000 } })
  await same({ x: { velocity: -300 } })
  await same({ x: { velocity: 300 }, y: { velocity: 700 } })
  await same({ x: { velocity: 5 } })
})

test('fling: land as a function gets the natural end and the velocity', async () => {
  const got = []
  await same({ x: { velocity: 1000, land: (...a) => (got.push(a), 1000) } }, { start: { x: 5 } })
  near(got[0][0], 2700.5086, 1e-3, 'natural end'); eq(got[0][1], 1000)
  await same({ x: { velocity: 1000, land: () => 300 } })
  await same({ x: { velocity: 1000, land: () => -500 } })
  await same({ x: { velocity: 200, land: () => 100 } })
  await same({ x: { velocity: 50, land: () => 100 } })
})

test('fling: land as a number and as values (the closest to the natural end)', async () => {
  await same({ x: { velocity: 1000, land: 700 } })
  await same({ x: { velocity: 1000, land: [0, 600, 2000] } })
  await same({ x: { velocity: -1000, land: [0, -600, -2000] } })
})

test('fling: min and max, with overshoot past the bound', async () => {
  await same({ x: { velocity: 1000, max: 100 } })
  await same({ x: { velocity: -1000, min: -100 } })
})

test('fling: slow velocity (below 15 toward, 45 away) and zero velocity out of bounds', async () => {
  await same({ x: { velocity: 0, max: -50 } })
  await same({ x: { velocity: 14, land: () => 100 } })
  await same({ x: { velocity: 16, land: () => 100 } })
  await same({ x: { velocity: 44, land: () => -100 } })
  await same({ x: { velocity: 46, land: () => -100 } })
  await same({ x: { velocity: 0, land: () => 100 } }, { duration: { min: 2, max: 3 } })
  const { a } = await same({ x: { velocity: 0, max: 50 } })
  eq(a.duration, 0.2, 'nothing to do: the minimum duration')
})

test('fling: several props share one duration', async () => {
  await same({ x: { velocity: 1000, land: () => 1000 }, y: { velocity: 500, land: () => 100 } })
  await same({ x: { velocity: 300 }, y: { velocity: 1000, land: () => 1000 } })
  await same({ x: { velocity: 100, land: () => 50 }, y: { velocity: 1000 } })
  await same({ x: { velocity: 5, land: () => 100 }, y: { velocity: 1000, land: () => 1000 } })
})

test('fling: decay and duration', async () => {
  await same({ x: { velocity: 1000 } }, { decay: 300 })
  await same({ x: { velocity: 200, land: () => 100 } }, { decay: 300 })
  await same({ x: { velocity: 10 } }, { duration: { min: 0.5, max: 3 } })
  await same({ x: { velocity: 1000 } }, { duration: 2 })
})

test('fling: moves an element and kill(el) stops it', async stage => {
  stage.innerHTML = '<div class="b" style="width:20px;height:20px"></div>'
  const el = stage.firstChild, a = fling(el, { x: { velocity: 1000, land: () => 300 } })
  a.pause(); a.progress = 1
  ok(/translate\(300px/.test(el.style.transform) || /translateX\(300px/.test(el.style.transform), el.style.transform)
  a.progress = 0.5; kill(el)
  ok(!a.isActive(), 'killed')
})

test('track and velocity: close to the reference while moving, falling after it stops', async () => {
  const { gsap, InertiaPlugin } = await loadRef()
  const m = { x: 0 }, r = { x: 0 }
  const t = track(m, 'x'); InertiaPlugin.track(r, 'x')
  const t0 = performance.now()
  for (let i = 0; i < 20; i++) { await tick(); m.x = r.x = (performance.now() - t0) * 0.8 }
  await tick()
  near(velocity(m, 'x'), 800, 80, 'moving at 800 px/s')
  near(velocity(m, 'x'), InertiaPlugin.getVelocity(r, 'x'), 120, 'like the reference')
  for (let i = 0; i < 8; i++) await tick()
  ok(velocity(m, 'x') < 400, `falls after it stops: ${velocity(m, 'x')}`)
  const auto = fling(m, { x: { velocity: 'auto' } })
  ok(auto.duration > 0.2 && auto.duration < 4, `auto uses the tracked velocity: ${auto.duration}`)
  auto.kill(); t.kill(); InertiaPlugin.untrack(r)
  eq(velocity(m, 'x'), 0, 'untracked: 0')
})
