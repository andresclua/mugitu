import { test, ok, eq } from './assert.js'
import { engine, read, scope } from '/src/index.js'
import { bridge } from '/src/bridge.js'

const run = s => { for (let i = 0; i < Math.round(s * 60); i++) engine.tick(1 / 60) }
let M
const matter = () => M ||= new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src: '/node_modules/matter-js/build/matter.min.js', onload: () => ok(window.Matter), onerror: no })))

test('bridge: Matter moves elements and kill/scope stop it', async stage => {
  const { Engine, Bodies, Composite, Body } = await matter()
  stage.innerHTML = '<div style="position:relative;width:400px;height:600px"><div style="position:absolute;left:50px;top:60px;width:30px;height:30px"></div></div>'
  const el = stage.firstChild.firstChild, r = el.getBoundingClientRect(), s = stage.firstChild.getBoundingClientRect()
  const eng = Engine.create(), box = Bodies.rectangle(r.left - s.left + 15, r.top - s.top + 15, 30, 30)
  Composite.add(eng.world, box); Body.setAngularVelocity(box, 0.05)
  let steps = 0
  const read0 = b => ({ x: b.position.x, y: b.position.y, rotate: b.angle })
  const B = bridge({ step: dt => { steps++; Engine.update(eng, dt * 1000) }, pairs: [[box, el]], read: read0 })
  eq(+read(el, 'x'), 0, 'starts where the layout puts it')
  run(0.5)
  eq(steps, 60, 'a fixed step of 1/120 s')
  ok(Math.abs(+read(el, 'y') - (box.position.y - 75)) < 1e-6, `y follows the body: ${read(el, 'y')} vs ${box.position.y - 75}`)
  ok(+read(el, 'y') > 20, 'it fell'); ok(Math.abs(+read(el, 'rotate') - box.angle * 180 / Math.PI) < 1e-6, 'rotate in degrees')
  B.pause(); const y = read(el, 'y'); run(0.2); eq(read(el, 'y'), y, 'paused')
  B.play(); run(0.1); ok(read(el, 'y') !== y, 'plays again')
  B.kill(); const y2 = read(el, 'y'); run(0.2); eq(read(el, 'y'), y2, 'killed')
  let B2
  const sc = scope(() => { B2 = bridge({ step: dt => Engine.update(eng, dt * 1000), pairs: [[box, el]], read: read0 }) })
  sc.revert(); const y3 = read(el, 'y'); run(0.2); eq(read(el, 'y'), y3, 'scope reverts it')
})

test('bridge: objects through map and scale', async stage => {
  const body = { x: 10, y: 20, a: 0.5 }, obj = { pos: { x: 0, y: 0 }, angle: 0 }
  const B = bridge({ step: dt => { body.y += 100 * dt }, pairs: [[body, obj]], read: b => ({ x: b.x, y: b.y, rotate: b.a }), scale: 2, map: { x: 'pos.x', y: 'pos.y', rotate: 'angle' } })
  run(1)
  eq(obj.pos.x, 20, 'x scaled'); ok(Math.abs(obj.pos.y - 240) < 1e-6, `y scaled: ${obj.pos.y}`); eq(obj.angle, 0.5, 'rotate in radians for objects')
  B.kill()
})
