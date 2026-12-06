import { test, ok, eq } from './assert.js'
import { engine, kill, scope, read, set, tweenTo } from '/src/index.js'
import { physics } from '/src/world.js'
import '/src/launch.js'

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

const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))
const one = (css = 'left:50px;top:60px;width:30px;height:30px') => `<div style="${STAGE}"><div class="a" style="position:absolute;${css}"></div></div>`

test('world: drop inherits the velocity of the tween that was moving it', async stage => {
  stage.innerHTML = one()
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, gravity: { y: 0 }, air: 0 })
  tweenTo(a, { x: 400, duration: 1, easing: 'linear' }); run(0.5)
  W.drop(a); run(0.1)
  const b = body(W, a)
  ok(b && Math.abs(b.vx - 400) < 40, `vx ${b && b.vx}`)
  const x = +read(a, 'x'); run(0.2)
  ok(+read(a, 'x') > x + 60, 'keeps flying; the tween no longer writes'); W.kill()
})

test('world: home brings bodies back to their layout place with a tween, and kill(el) stops it', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="a" style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div><div class="b" style="position:absolute;left:150px;top:60px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, [a, c] = st.children, W = physics({ stage: st, bodies: [a, c] })
  run(1); W.home(a); W.home(c); run(0.1)
  ok(!body(W, a) && !body(W, c), 'out of the world')
  kill(c); const y = read(c, 'y')
  run(2)
  ok(Math.abs(+read(a, 'x')) < 0.5 && Math.abs(+read(a, 'y')) < 0.5 && Math.abs(+read(a, 'rotate')) < 0.5, `home: ${read(a, 'x')},${read(a, 'y')},${read(a, 'rotate')}`)
  eq(read(c, 'y'), y, 'killed: stays'); W.kill()
})

test('world: push, and link as a spring and as a rope', async stage => {
  stage.innerHTML = one()
  const st = stage.firstChild, a = st.firstChild
  let W = physics({ stage: st, bodies: a, gravity: { y: 0 }, air: 0 })
  W.push(a, { x: 500 }); ok(Math.abs(body(W, a).vx - 500) < 1e-9, 'push adds velocity')
  W.kill(); set(a, { x: 0, y: 0 })
  W = physics({ stage: st, bodies: a, gravity: { y: 0 } })
  W.link([200, 300], a, { length: 100, stiffness: 60, damping: 4 }); run(5)
  const b = body(W, a), d = Math.hypot(b.x - 200, b.y - 300)
  ok(Math.abs(d - 100) < 3, `spring rests at its length: ${d}`); W.kill(); set(a, { x: 0, y: 0 })
  W = physics({ stage: st, bodies: a })
  const L = W.link([65, 75], a, { length: 120, rigid: true })
  for (let i = 0; i < 120; i++) { engine.tick(1 / 60); const q = body(W, a); ok(Math.hypot(q.x - 65, q.y - 75) <= 121.5, 'rope never stretches') }
  W.unlink(L); run(1); ok(Math.hypot(body(W, a).x - 65, body(W, a).y - 75) > 200, 'unlinked: falls'); W.kill()
})

test('world: sensor counts bodies inside', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="cup" style="position:absolute;left:0;top:500px;width:400px;height:100px"></div><div class="a" style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div><div class="b" style="position:absolute;left:250px;top:60px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, [cup, a, c] = st.children, seen = []
  const W = physics({ stage: st, bodies: [a, c] })
  W.sensor(cup, { on: { change: n => seen.push(n) } }); run(2)
  eq(seen[seen.length - 1], 2, `counts: ${seen}`); W.kill()
})

test('world: pointer grab hangs the body from the pressed point', async stage => {
  stage.innerHTML = one('left:150px;top:500px;width:80px;height:20px')
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a, pointer: { grab: true } })
  run(1)
  const r = a.getBoundingClientRect(), x = r.right - 5, y = r.top + 10
  pe(a, 'pointerdown', x, y)
  for (let i = 1; i <= 30; i++) { pe(a, 'pointermove', x, y - i * 8); engine.tick(1 / 60) }
  run(0.5)
  ok(Math.abs(body(W, a).angle) > 0.5, `hangs and turns: ${body(W, a).angle}`)
  ok(body(W, a).y < 480, `lifted: ${body(W, a).y}`)
  pe(a, 'pointerup', x, y - 240); W.kill()
})

test('world: a tween to x makes a body kinematic, then dynamic with its velocity', async stage => {
  stage.innerHTML = one()
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a, gravity: { y: 0 }, air: 0 })
  tweenTo(a, { x: 100, duration: 0.5, easing: 'linear' }); run(0.25)
  const b = body(W, a)
  ok(b.kin, 'kinematic while the tween runs'); ok(Math.abs(b.x - b.ox - +read(a, 'x')) < 1e-6, 'the body follows the element')
  run(0.3)
  ok(!b.kin, 'dynamic after it'); ok(Math.abs(b.vx - 200) < 30, `keeps the tween's velocity: ${b.vx}`); W.kill()
})

test('world: drop/home as a sequence step: forward drops, backward homes', async stage => {
  stage.innerHTML = one()
  const { sequence } = await import('/src/index.js')
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st })
  const s = sequence().add(tweenTo(a, { x: 50, duration: 0.2 })).add(W.drop(a))
  run(0.5); ok(body(W, a), 'dropped going forward')
  s.reverse(); run(0.5); ok(!body(W, a), 'homed going backward')
  s.kill(); W.kill()
})

test('world: refresh after a resize keeps dynamic bodies in place and inside, and moves walls and statics', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div class="shelf" style="position:absolute;left:0;top:300px;width:200px;height:10px"></div><div class="a" style="position:absolute;left:50%;top:550px;width:30px;height:30px"></div><div class="b" style="position:absolute;left:360px;top:550px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, [shelf, a, c] = st.children, W = physics({ stage: st, bodies: [a, c], statics: shelf })
  run(1)
  const at = () => a.getBoundingClientRect().left - st.getBoundingClientRect().left, before = at()
  st.style.width = '300px'; shelf.style.top = '200px'
  W.refresh(); run(0.05)
  ok(Math.abs(at() - before) < 1, `no jump when its layout place moves: ${at()} vs ${before}`)
  eq(body(W, shelf).y, 205, 'the shelf moved')
  ok(body(W, c).x <= 285 + 1e-6, `pulled inside the new walls: ${body(W, c).x}`)
  W.push(a, { x: 3000 }); run(1)
  ok(body(W, a).x <= 285 + 1e-6, `stays inside: ${body(W, a).x}`); W.kill()
})

test('world: drag(el, { world }) throws the body with the release velocity', async stage => {
  stage.innerHTML = one('left:150px;top:300px;width:40px;height:40px')
  const { drag } = await import('/src/drag.js')
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a, gravity: { y: 0 }, air: 0 })
  const d = drag(a, { world: W }), r = a.getBoundingClientRect(), x = r.left + 20, y = r.top + 20
  pe(a, 'pointerdown', x, y)
  for (let i = 1; i <= 6; i++) { pe(document, 'pointermove', x + i * 10, y); engine.tick(1 / 60) }
  ok(body(W, a).kin, 'kinematic while dragged')
  pe(document, 'pointerup', x + 60, y); engine.tick(1 / 60)
  ok(!body(W, a).kin && body(W, a).vx > 300, `thrown: ${body(W, a).vx}`)
  d.kill(); W.kill()
})

test('world: adding a body leaves its drag alive', async stage => {
  stage.innerHTML = one()
  const { drag } = await import('/src/drag.js')
  const st = stage.firstChild, a = st.firstChild, d = drag(a), W = physics({ stage: st })
  W.add(a); ok(d.enabled, 'drag still enabled after add')
  W.home(a); run(0.1); W.drop(a); run(0.1); ok(d.enabled, 'and after home and drop')
  d.kill(); W.kill()
})

test('world: a tween waiting in its delay leaves the body falling', async stage => {
  stage.innerHTML = one()
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a })
  run(0.1); const y = body(W, a).y
  tweenTo(a, { x: 100, delay: 0.5, duration: 0.2 }); run(0.25)
  ok(!body(W, a).kin && body(W, a).y > y + 20, `falls during the delay: kin ${body(W, a).kin}, y ${body(W, a).y}`); W.kill()
})

test('world: with lag, each body turns dynamic when its own part ends, with its velocity', async stage => {
  stage.innerHTML = `<div style="${STAGE}"><div style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div><div style="position:absolute;left:150px;top:300px;width:30px;height:30px"></div></div>`
  const st = stage.firstChild, [a, c] = st.children, W = physics({ stage: st, bodies: [a, c], gravity: { y: 0 }, air: 0 })
  tweenTo([a, c], { x: 60, duration: 0.3, lag: 0.5, easing: 'linear' }); run(0.4)
  ok(!body(W, a).kin, 'the first is free'); ok(Math.abs(body(W, a).vx - 200) < 30, `with its velocity: ${body(W, a).vx}`)
  ok(!body(W, c).kin, 'the second waits its turn, free'); run(0.25); ok(body(W, c).kin, 'and is moved in its own part'); W.kill()
})

test('world: a tween inside a sequence moves the body too', async stage => {
  stage.innerHTML = one()
  const { sequence } = await import('/src/index.js')
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a, gravity: { y: 0 } })
  const s = sequence().add(tweenTo(a, { x: 100, duration: 0.5, easing: 'linear' })); run(0.25)
  ok(Math.abs(+read(a, 'x') - 50) < 5, `the sequence writes x: ${read(a, 'x')}`); ok(body(W, a).kin, 'kinematic'); s.kill(); W.kill()
})

test('world: a launch tween moves the body', async stage => {
  stage.innerHTML = one()
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a, gravity: { y: 0 } })
  tweenTo(a, { launch: { x: { speed: 200 } }, duration: 0.5 }); run(0.25)
  ok(Math.abs(+read(a, 'x') - 50) < 5, `launch writes x: ${read(a, 'x')}`); W.kill()
})

test('world: a rotated element keeps its own size as its collision box', async stage => {
  stage.innerHTML = one('left:150px;top:300px;width:80px;height:20px')
  const st = stage.firstChild, a = st.firstChild; set(a, { rotate: 45 })
  const W = physics({ stage: st, bodies: a })
  ok(Math.abs(body(W, a).w - 80) < 0.5 && Math.abs(body(W, a).h - 20) < 0.5, `80×20: ${body(W, a).w}×${body(W, a).h}`); W.kill()
})

test('world: a window world does not jump on refresh after a scroll', async stage => {
  stage.innerHTML = `<div style="height:300px"></div><div class="a" style="width:30px;height:30px"></div><div style="height:2000px"></div>`
  const a = stage.querySelector('.a'), W = physics({ bodies: a, gravity: { y: 0 } }), top = () => a.getBoundingClientRect().top + scrollY
  run(0.1); const t0 = top()
  scrollTo(0, 250); W.refresh(); run(0.1)
  ok(Math.abs(top() - t0) < 1, `no jump: ${top()} vs ${t0}`); W.kill(); scrollTo(0, 0)
})

test('world: kill(world) stops it', async stage => {
  stage.innerHTML = one()
  const st = stage.firstChild, a = st.firstChild, W = physics({ stage: st, bodies: a })
  run(0.1); kill(W); const y = read(a, 'y'); run(0.3)
  eq(read(a, 'y'), y, 'stopped')
})

test('world: debug without a stage element does not throw', async () => {
  const o = { x: 50, y: 50, width: 10, height: 10 }, W = physics({ stage: { width: 200, height: 200 }, bodies: o, debug: true })
  run(0.1); ok(o.y > 50, 'still runs'); W.kill()
})
