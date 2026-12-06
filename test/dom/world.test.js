import { test, ok, eq } from './assert.js'
import { engine, kill, scope, read, set, tweenTo } from '/src/index.js'
import { physics } from '/src/world.js'

const run = s => { for (let i = 0; i < Math.round(s * 60); i++) engine.tick(1 / 60) }
const body = (W, el) => W.bodies.find(b => b.el === el || b.obj === el)
const STAGE = 'position:relative;width:400px;height:600px'

test('world: a stack of 10 boxes stays still', async stage => {
  stage.innerHTML = `<div style="${STAGE}">${Array.from({ length: 10 }, (_, i) => `<div class="b" style="position:absolute;left:170px;top:${600 - 30 * (i + 1)}px;width:60px;height:30px"></div>`).join('')}</div>`
  const st = stage.firstChild, els = [...st.children], W = physics({ stage: st, bodies: els })
  run(4)
  for (const el of els) {
    ok(Math.abs(+read(el, 'x')) < 1, `x drift ${read(el, 'x')}`)
    ok(Math.abs(+read(el, 'y')) < 6, `y sink ${read(el, 'y')}`)
    ok(Math.abs(+read(el, 'rotate')) < 1, `turn ${read(el, 'rotate')}`)
  }
  eq(W.stats.awake, 0, 'asleep'); W.kill()
})

test('world: a ball at 3000 px/s does not pass a 14 px wall', async stage => {
  stage.innerHTML = `<div style="position:relative;width:800px;height:400px"><div class="ball" style="position:absolute;left:90px;top:190px;width:20px;height:20px;border-radius:50%"></div><div class="wall" style="position:absolute;left:400px;top:0;width:14px;height:400px"></div></div>`
  const st = stage.firstChild, ball = st.querySelector('.ball'), W = physics({ stage: st, bodies: ball, statics: '.wall', gravity: { y: 0 } })
  body(W, ball).vx = 3000
  for (let i = 0; i < 60; i++) { engine.tick(1 / 60); ok(body(W, ball).x < 400, `crossed at ${body(W, ball).x}`) }
  W.kill()
})

test('world: border-radius ≥ 50 % is a circle, shape and inset change the collision shape', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="c" style="position:absolute;width:40px;height:40px;border-radius:50%"></div><div class="p" style="position:absolute;top:100px;width:80px;height:40px;border-radius:20px"></div><div class="s" style="position:absolute;top:200px;width:40px;height:40px;border-radius:50%"></div></div>`
  const st = stage.firstChild, [c, p, s] = st.children
  const W = physics({ stage: st, bodies: [c, p], inset: 2 })
  eq(body(W, c).r, 18, 'circle, radius less the inset'); eq(body(W, p).r, 0, 'a pill is a box'); eq(body(W, p).w, 76, 'box width less the inset')
  W.add(s, { shape: 'box' }); eq(body(W, s).r, 0, 'shape: box')
  W.kill()
})

test('world: bodies start where the layout puts them in a scrolled page and an offset stage', async stage => {
  stage.innerHTML = `<div style="height:300px"></div><div style="${STAGE};margin-left:37px"><div class="a" style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div></div><div style="height:2000px"></div>`
  scrollTo(0, 200)
  const st = stage.children[1], a = st.firstChild
  set(a, { x: 20 })
  const W = physics({ stage: st, bodies: a, gravity: { y: 0 } })
  eq(body(W, a).x, 50 + 20 + 15, 'center in stage coordinates, with its translation')
  run(0.1)
  eq(+read(a, 'x'), 20, 'no jump in x'); eq(+read(a, 'y'), 0, 'no jump in y')
  W.kill(); scrollTo(0, 0)
})

test('world: writes x/y/rotate through the transform cache', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="a" style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a })
  run(0.3)
  const b = body(W, a)
  ok(+read(a, 'y') > 50, `fell: ${read(a, 'y')}`); ok(Math.abs(+read(a, 'y') - (b.y - b.oy)) < 1e-3, 'y is the body less its origin')
  ok(/translate/.test(a.style.transform), a.style.transform)
  W.kill()
})

test('world: kill(el) takes the body out and leaves its transform', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="a" style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a })
  run(0.2); kill(a)
  const y = read(a, 'y')
  ok(!body(W, a), 'out of the world'); run(0.2)
  eq(read(a, 'y'), y, 'stays where it was'); W.kill()
})

test('world: hit fires on a hard first contact, rest when all sleep, not before any body', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="a" style="position:absolute;left:50px;top:20px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, a = st.firstChild, hits = [], rests = []
  const W = physics({ stage: st, on: { hit: h => hits.push(h), rest: () => rests.push(1) } })
  run(1); eq(rests.length, 0, 'no rest with no bodies')
  W.add(a); run(4)
  ok(hits.length >= 1 && hits[0].speed > 500 && hits[0].b === a || hits[0].a === a, `hit: ${hits.length}`)
  eq(rests.length, 1, 'rest once'); W.kill()
})

test('world: objects with map and scale', async () => {
  const o = { pos: { x: 10, y: 5 }, radius: 1, rot: 0 }
  const W = physics({ stage: { width: 400, height: 300 }, bodies: [o], map: { x: 'pos.x', y: 'pos.y', rotate: 'rot' }, scale: 0.1 })
  const b = body(W, o)
  eq(b.x, 100, 'x in px'); eq(b.r, 10, 'radius in px')
  run(0.3)
  ok(o.pos.y > 5, `fell: ${o.pos.y}`); ok(Math.abs(o.pos.y - b.y * 0.1) < 1e-9, 'written in units')
  W.kill()
})

test('world: pause/play, kill(world) and scope() stop it', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="a" style="position:absolute;left:50px;top:20px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, a = st.firstChild
  const W = physics({ stage: st, bodies: a })
  W.pause(); run(0.3); eq(+read(a, 'y') || 0, 0, 'paused')
  W.play(); run(0.1); ok(+read(a, 'y') > 0, 'plays'); W.kill()
  const y = read(a, 'y'); run(0.2); eq(read(a, 'y'), y, 'killed')
  set(a, { y: 0 })
  const s = scope(() => physics({ stage: st, bodies: a })); s.revert()
  run(0.2); eq(+read(a, 'y'), 0, 'reverted with its scope')
})

test('world: tweenTo(world, { gravity.y: -2200 }) wakes the bodies', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="a" style="position:absolute;left:50px;top:540px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a })
  run(2); eq(W.stats.awake, 0, 'asleep on the floor')
  tweenTo(W, { 'gravity.y': -2200, duration: 0.1 }); run(0.5)
  ok(+read(a, 'y') < -100, `rose: ${read(a, 'y')}`); W.kill()
})
