import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { tweenTo, sequence, read } from '/src/index.js'
import '/src/launch.js'

const AT = [0.1, 0.25, 0.5, 0.77, 1]
const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`)
const R2 = { speed: 'velocity', angle: 'angle', gravity: 'gravity', accel: 'acceleration', accelAngle: 'accelerationAngle', air: 'friction' }
const RP = { speed: 'velocity', accel: 'acceleration', air: 'friction' }
const ren = (o, m) => Object.fromEntries(Object.entries(o).map(([k, v]) => [m[k], v]))

// the same launch on two plain objects, 2 s long, both paused; every sampled value like the reference's
async function same(launch, start = {}) {
  const { gsap } = await loadRef()
  const per = Object.values(launch).every(v => typeof v === 'object')
  const m = { x: 0, y: 0, rotate: 0, ...start }, r = { x: 0, y: 0, rotate: 0, ...start }
  const a = tweenTo(m, { launch, duration: 2, paused: true })
  const b = gsap.to(r, { duration: 2, paused: true, ease: 'none', ...(per ? { physicsProps: Object.fromEntries(Object.entries(launch).map(([k, v]) => [k, ren(v, RP)])) } : { physics2D: ren(launch, R2) }) })
  for (const p of AT) { a.progress = p; b.progress(p); for (const k of ['x', 'y', 'rotate']) near(m[k], r[k], 1e-3, `${k} at ${p}`) }
  a.kill(); b.kill()
}

test('launch: speed, angle and gravity like Physics2D', async () => {
  await same({ speed: 800, angle: -60, gravity: 980 })
  await same({ speed: 300, angle: 45, gravity: 0 })
  await same({ speed: 500, angle: 180, gravity: -200 }, { x: 40, y: -10 })
})

test('launch: accel with accelAngle like Physics2D', async () => {
  await same({ speed: 800, angle: 0, accel: 200, accelAngle: 90 })
  await same({ speed: 0, angle: 0, accel: 500, accelAngle: 30 })
  await same({ speed: 400, angle: -30, accel: 300, accelAngle: 180, gravity: 600 })
})

test('launch: air like Physics2D friction', async () => {
  for (const air of [0.1, 0.5, 0.02]) {
    await same({ speed: 800, angle: 0, air })
    await same({ speed: 800, angle: -60, gravity: 980, air })
  }
})

test('launch: per prop like PhysicsProps', async () => {
  await same({ x: { speed: 300, air: 0.2 } })
  await same({ rotate: { speed: 360, accel: -180 } })
  await same({ y: { speed: -400, accel: 980, air: 0.05 }, x: { speed: 120 } })
})

test('launch: easing is ignored and a seek back gives the same values', async () => {
  const m = { x: 0, y: 0 }, a = tweenTo(m, { launch: { speed: 800, angle: 0, air: 0.1 }, duration: 2, easing: 'out3', paused: true })
  a.progress = 0.25; const x1 = m.x
  a.progress = 1; a.progress = 0.25
  eq(m.x, x1, 'same after a seek back')
  const n = { x: 0, y: 0 }, b = tweenTo(n, { launch: { speed: 800, angle: 0 }, duration: 2, paused: true }); b.progress = 0.25
  eq(n.x, 400, 'linear time: 800 px/s for 0.5 s'); a.kill(); b.kill()
})

test('launch: function values per element, in a sequence with repeat and yoyo', async () => {
  const os = [{ x: 0, y: 0 }, { x: 0, y: 0 }]
  const s = sequence({ paused: true }).add(tweenTo(os, { launch: { speed: i => 100 * (i + 1), angle: 0 }, duration: 1, repeat: 1, yoyo: true }))
  s.time = 0.5; near(os[0].x, 50, 1e-6, 'first'); near(os[1].x, 100, 1e-6, 'second')
  s.time = 1.5; near(os[1].x, 100, 1e-6, 'yoyo back at 1.5 s')
  s.kill()
})

test('launch: an element is moved through x/y transforms', async stage => {
  stage.innerHTML = '<div style="width:10px;height:10px"></div>'
  const el = stage.firstChild, a = tweenTo(el, { launch: { speed: 100, angle: 90 }, duration: 1, paused: true })
  a.progress = 1
  eq(+read(el, 'y'), 100, 'y'); eq(+read(el, 'x'), 0, 'x'); a.kill()
})

test('launch: with a target value on the same prop, launch wins and it warns', async () => {
  const warn = console.warn, said = []; console.warn = m => said.push(m)
  for (const vars of [{ x: 500, launch: { speed: 100, angle: 0 } }, { launch: { speed: 100, angle: 0 }, x: 500 }]) {
    const o = { x: 0, y: 0 }, a = tweenTo(o, { ...vars, duration: 1, paused: true }); a.progress = 1
    eq(o.x, 100, 'launch wins'); a.kill()
  }
  console.warn = warn
  ok(said.length >= 2 && /launch/.test(said[0]), said.join())
})

test('launch: launch wins on an element too, in either order', async stage => {
  const warn = console.warn; console.warn = () => {}
  for (const vars of [{ x: 500, launch: { speed: 100, angle: 0 } }, { launch: { speed: 100, angle: 0 }, x: 500 }]) {
    stage.innerHTML = '<div style="width:10px;height:10px"></div>'
    const el = stage.firstChild, a = tweenTo(el, { ...vars, duration: 1, paused: true }); a.progress = 1
    eq(+read(el, 'x'), 100, `launch wins: ${Object.keys(vars)}`); a.kill()
  }
  console.warn = warn
})
