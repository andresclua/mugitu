import { test, ok, eq } from './assert.js'
import { loadRef, frame } from './ref.js'
import { kill, engine, set } from '/src/index.js'
import { drag } from '/src/drag.js'

const near = (a, b, tol, msg) => ok(Math.abs(a - b) <= tol, `${msg}: ${a} vs ${b}`)
export const pe = (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o }))
// a frame for the reference, a tick for mugitu (manual engine in tests)
export const step = async () => { await frame(); engine.tick(1 / 60) }
// one press, the moves, and (unless up: false) the release, on mugitu's and the reference's element
async function gesture(els, pts, up = true) {
  for (const el of els) pe(el, 'pointerdown', ...pts[0])
  for (const p of pts.slice(1)) { pe(document, 'pointermove', ...p); await step() }
  if (up) { pe(document, 'pointerup', ...pts[pts.length - 1]); await step() }
}
const LOG = ['press', 'start', 'drag', 'move', 'release', 'end', 'click']
const REF = { press: 'onPress', start: 'onDragStart', drag: 'onDrag', move: 'onMove', release: 'onRelease', end: 'onDragEnd', click: 'onClick' }
const logger = (log, ref) => Object.fromEntries(LOG.map(n => ref ? [REF[n], () => { log.push(n) }] : [n, () => { log.push(n) }]))

// two copies side by side: mugitu's .m and the reference's .r, each in its own parent
function two(stage, css = '', parent = '') {
  stage.innerHTML = ['m', 'r'].map((c, i) => `<div style="position:absolute;left:${100 + i * 300}px;top:100px;width:200px;height:200px;${parent}"><div class="${c}" style="width:50px;height:50px;${css}"><a href="#x">a</a></div></div>`).join('')
  return [stage.querySelector('.m'), stage.querySelector('.r')]
}

test('drag: follows the pointer on each axis, like the reference', async stage => {
  const { Draggable } = await loadRef()
  for (const [axis, type] of [['x', 'x'], ['y', 'y'], ['xy', 'x,y']]) {
    const [m, r] = two(stage), a = drag(m, { axis }), b = Draggable.create(r, { type })[0]
    for (const el of [m, r]) pe(el, 'pointerdown', 120, 120)
    for (const [x, y] of [[125, 122], [160, 150], [90, 200]]) { pe(document, 'pointermove', x, y); await step(); near(a.x, b.x, 1e-6, `${axis} x`); near(a.y, b.y, 1e-6, `${axis} y`) }
    pe(document, 'pointerup', 90, 200); await step()
    a.kill(); b.kill()
  }
})

test('drag: rotate turns around the center and keeps counting past a turn', async stage => {
  stage.innerHTML = '<div class="m" style="position:absolute;left:200px;top:200px;width:100px;height:100px"></div>'
  const m = stage.firstChild, r = m.getBoundingClientRect(), cx = r.x + 50, cy = r.y + 50, a = drag(m, { axis: 'rotate' })
  const seq = [[cx + 40, cy], [cx + 40, cy + 40], [cx, cy + 40], [cx - 40, cy], [cx, cy - 40], [cx + 40, cy]], got = []
  pe(m, 'pointerdown', ...seq[0])
  for (const p of seq.slice(1)) { pe(document, 'pointermove', ...p); await step(); got.push(+a.rotate.toFixed(3)) }
  pe(document, 'pointerup', ...seq[5])
  eq(JSON.stringify(got), JSON.stringify([45, 90, 180, 270, 360]))
  a.kill()
})

test('drag: inside a rotated and scaled parent the element stays under the pointer', async stage => {
  const { Draggable } = await loadRef()
  const [m, r] = two(stage, '', 'transform:rotate(45deg) scale(0.5)'), a = drag(m), b = Draggable.create(r)[0]
  const rm = m.getBoundingClientRect()
  pe(m, 'pointerdown', rm.x + 5, rm.y + 25); pe(r, 'pointerdown', rm.x + 5, rm.y + 25)
  for (const dx of [50, 100]) { pe(document, 'pointermove', rm.x + 5 + dx, rm.y + 25); await step() }
  near(a.x, b.x, 1e-3, 'x'); near(a.y, b.y, 1e-3, 'y')
  const r1 = m.getBoundingClientRect()
  near(r1.x - rm.x, 100, 0.5, 'moved with the pointer'); near(r1.y - rm.y, 0, 0.5, 'not across it')
  pe(document, 'pointerup', 0, 0); a.kill(); b.kill()
})

test('drag: under 2 px is a click; the callbacks in the reference order', async stage => {
  const { Draggable } = await loadRef()
  const [m, r] = two(stage), lm = [], lr = []
  const a = drag(m, { on: logger(lm) }), b = Draggable.create(r, logger(lr, true))[0]
  // a click: 1.9 px, and 1.5 px on both axes
  pe(m, 'pointerdown', 120, 120); pe(r, 'pointerdown', 120, 120)
  pe(document, 'pointermove', 121.9, 120); pe(document, 'pointermove', 121.5, 121.5); await step()
  pe(document, 'pointerup', 121.5, 121.5); await step()
  eq(lm.join(), lr.join(), 'click'); eq(lm.join(), 'press,release,click'); eq(a.x, 0)
  lm.length = lr.length = 0
  await new Promise(r => setTimeout(r, 300)) // (the reference ignores a press right after a release)
  // a drag: 2.1 px starts it, the x right away the pointer's
  pe(m, 'pointerdown', 120, 120); pe(r, 'pointerdown', 120, 120)
  pe(document, 'pointermove', 122.1, 120); near(a.x, 2.1, 1e-9, 'no jump'); pe(document, 'pointermove', 150, 130); await step()
  pe(document, 'pointerup', 150, 130); await step()
  eq(lm.join(), lr.join(), 'drag'); eq(lm.join(), 'press,move,start,move,drag,release,end')
  a.kill(); b.kill()
})

test('drag: the click after a drag stops in the capture phase; a plain click goes through', async stage => {
  const [m] = two(stage), a = drag(m), link = m.querySelector('a')
  let n = 0; link.addEventListener('click', e => { n++; e.preventDefault() })
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step(); pe(document, 'pointerup', 160, 120)
  link.click(); eq(n, 0, 'stopped after a drag')
  pe(m, 'pointerdown', 160, 120); pe(document, 'pointerup', 160, 120)
  link.click(); eq(n, 1, 'a click goes through')
  a.kill()
})

test('drag: false from on.move or on.drag undoes that move', async stage => {
  const [m] = two(stage)
  let block = 'move'
  const a = drag(m, { on: { move() { return block === 'move' && this.pointer.x > 150 ? false : undefined }, drag() { return block === 'drag' && this.x > 50 ? false : undefined } } })
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 140, 120); await step(); eq(a.x, 20)
  pe(document, 'pointermove', 170, 120); await step(); eq(a.x, 20, 'move refused')
  block = 'drag'; pe(document, 'pointermove', 180, 120); await step()
  eq(a.x, 20, 'drag refused'); ok(/translate\(20px/.test(m.style.transform), m.style.transform)
  pe(document, 'pointermove', 160, 120); await step(); eq(a.x, 40)
  pe(document, 'pointerup', 160, 120); a.kill()
})

test('drag: the element is written in the engine flush, not in the event', async stage => {
  const [m] = two(stage), a = drag(m)
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120)
  eq(m.style.transform, '', 'nothing in the event')
  engine.tick(1 / 60); ok(/translate\(40px/.test(m.style.transform), m.style.transform)
  pe(document, 'pointerup', 160, 120); a.kill()
})

test('drag: handle, cursor, raise and touch-action like the reference', async stage => {
  const { Draggable } = await loadRef()
  const [m, r] = two(stage)
  for (const [axis, type] of [['xy', 'x,y'], ['x', 'x'], ['y', 'y'], ['rotate', 'rotation']]) {
    const a = drag(m, { axis }), b = Draggable.create(r, { type })[0]
    eq(m.style.touchAction, r.style.touchAction, axis); a.kill(); b.kill()
  }
  eq(drag(m, { axis: 'x', nativeScroll: false }).kill() ?? m.style.touchAction, '', 'killed: touch-action back')
  const a = drag(m), b = Draggable.create(r)[0]
  eq(m.style.cursor, 'grab'); pe(m, 'pointerdown', 120, 120); pe(r, 'pointerdown', 120, 120)
  eq(m.style.cursor, r.style.cursor, 'active cursor'); ok(+m.style.zIndex >= 1000, 'raised')
  const z = +m.style.zIndex; pe(document, 'pointerup', 120, 120); pe(m, 'pointerdown', 120, 120); eq(+m.style.zIndex, z + 1, 'raised above the last')
  pe(document, 'pointerup', 120, 120); a.kill(); b.kill()
  const c = drag(m, { raise: false, cursor: { idle: 'move', active: 'crosshair' } }); m.style.zIndex = ''
  eq(m.style.cursor, 'move'); pe(m, 'pointerdown', 120, 120); eq(m.style.cursor, 'crosshair'); eq(m.style.zIndex, '')
  pe(document, 'pointerup', 120, 120); c.kill()
  const d = drag(m, { cursor: false }); eq(m.style.cursor, ''); d.kill()
  // handle: pressing it drags the element; pressing the element elsewhere does not
  stage.innerHTML = '<div class="k" style="position:absolute;left:100px;top:100px;width:100px;height:100px"><div class="h" style="width:20px;height:20px"></div></div>'
  const k = stage.querySelector('.k'), h = stage.querySelector('.h'), e = drag(k, { handle: '.h' })
  eq(h.style.touchAction, 'none'); eq(k.style.touchAction, '')
  pe(k, 'pointerdown', 180, 180); pe(document, 'pointermove', 200, 180); await step(); pe(document, 'pointerup', 200, 180); eq(e.x, 0, 'not from the element')
  pe(h, 'pointerdown', 110, 110); pe(document, 'pointermove', 130, 110); await step(); pe(document, 'pointerup', 130, 110); eq(e.x, 20, 'from the handle')
  e.kill()
})

test('drag: enable, disable, drag.get, kill and kill(el)', async stage => {
  const [m] = two(stage), a = drag(m)
  eq(drag.get(m), a)
  a.disable(); eq(m.style.touchAction, ''); eq(m.style.cursor, '')
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step(); pe(document, 'pointerup', 160, 120); eq(a.x, 0, 'disabled')
  a.enable(); eq(m.style.cursor, 'grab')
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step(); pe(document, 'pointerup', 160, 120); eq(a.x, 40, 'enabled')
  kill(m); eq(drag.get(m), undefined, 'kill(el) kills the drag'); eq(m.style.cursor, '')
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 180, 120); await step(); pe(document, 'pointerup', 180, 120); eq(a.x, 40, 'no listeners left')
  const many = drag([m, m.parentNode.nextSibling.firstChild]); ok(Array.isArray(many) && many.length === 2, 'one per element'); many.forEach(d => d.kill())
})

// ---- Task 3: within, stretch, weight, snap, lock and methods
const wait = ms => new Promise(r => setTimeout(r, ms))
// the same gesture on mugitu's drag and the reference's, inside a 300×200 box: x, y after each move and after the release
async function sameIn(stage, mv, rv, pts) {
  const { Draggable } = await loadRef()
  stage.innerHTML = ['m', 'r'].map(c => `<div class="b${c}" style="position:absolute;left:100px;top:100px;width:300px;height:200px"><div class="${c}" style="width:50px;height:50px"></div></div>`).join('')
  const m = stage.querySelector('.m'), r = stage.querySelector('.r')
  const a = drag(m, { within: stage.querySelector('.bm'), ...mv }), b = Draggable.create(r, { bounds: stage.querySelector('.br'), ...rv })[0]
  for (const el of [m, r]) pe(el, 'pointerdown', ...pts[0])
  for (const p of pts.slice(1)) { pe(document, 'pointermove', ...p); await step(); near(a.x, b.x, 1e-3, `x at ${p}`); near(a.y, b.y, 1e-3, `y at ${p}`) }
  pe(document, 'pointerup', ...pts.at(-1)); await step(); await step()
  near(a.x, b.x, 1e-3, 'x released'); near(a.y, b.y, 1e-3, 'y released')
  a.kill(); b.kill(); await wait(320) // (the reference ignores a press right after a release)
  return a
}
const OUT = [[110, 110], [200, 110], [143.37, 121.61], [400.37, 121.61], [500, 300], [60, 60]]

test('drag: within an element and stretch past its edges, like the reference', async stage => {
  await sameIn(stage, {}, {}, OUT)
  await sameIn(stage, { stretch: 0.5 }, { edgeResistance: 0.5 }, OUT)
  await sameIn(stage, { stretch: 0.25 }, { edgeResistance: 0.75 }, OUT)
})

test('drag: within ranges, and weight', async stage => {
  await sameIn(stage, { within: { x: { min: -20, max: 100 }, y: { min: 0, max: 50 } } }, { bounds: { minX: -20, maxX: 100, minY: 0, maxY: 50 } }, OUT)
  await sameIn(stage, { weight: 0.5 }, { dragResistance: 0.5 }, OUT)
  await sameIn(stage, { weight: 0.3, stretch: 0.5 }, { dragResistance: 0.3, edgeResistance: 0.5 }, OUT)
})

test('drag: snap while dragging (a step, a function, values, points with a radius)', async stage => {
  const P = [[110, 110], [130, 117], [150, 140], [190, 190], [220, 200]]
  await sameIn(stage, { snap: { x: 50, y: 50, live: true } }, { liveSnap: true, snap: v => Math.round(v / 50) * 50 }, P)
  await sameIn(stage, { snap: { x: [0, 100, 200], live: true } }, { liveSnap: true, snap: { x: [0, 100, 200] } }, P)
  await sameIn(stage, { snap: { points: [{ x: 0, y: 0 }, { x: 100, y: 100 }], radius: 30, live: true } }, { liveSnap: { points: [{ x: 0, y: 0 }, { x: 100, y: 100 }], radius: 30 } }, P)
  // a function for both axes; without fling, snap is live
  await sameIn(stage, { snap: v => Math.round(v / 40) * 40 }, { liveSnap: true, snap: v => Math.round(v / 40) * 40 }, P)
})

test('drag: lock keeps the first direction and calls on.lock', async stage => {
  let axis
  const a = await sameIn(stage, { lock: true, on: { lock(ax) { axis = ax } } }, { lockAxis: true }, [[110, 110], [111, 110], [113, 111], [150, 160], [200, 210]])
  eq(axis, 'x', 'locked to x'); eq(a.locked, 'x')
  await sameIn(stage, { lock: true }, { lockAxis: true }, [[110, 110], [111, 113], [150, 160], [200, 210]])
})

test('drag: press options (passthrough, contextMenu, grabClickables, isClickable)', async stage => {
  const [m] = two(stage)
  let a = drag(m), ev = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 120, clientY: 120, pointerId: 1 })
  m.dispatchEvent(ev); ok(ev.defaultPrevented, 'press default prevented'); pe(document, 'pointerup', 120, 120)
  let cm = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); m.dispatchEvent(cm); ok(cm.defaultPrevented, 'no context menu'); a.kill()
  a = drag(m, { passthrough: true, contextMenu: true }); ev = new PointerEvent('pointerdown', { bubbles: true, cancelable: true, clientX: 120, clientY: 120, pointerId: 1 })
  m.dispatchEvent(ev); ok(!ev.defaultPrevented, 'passthrough'); pe(document, 'pointerup', 120, 120)
  cm = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); m.dispatchEvent(cm); ok(!cm.defaultPrevented, 'context menu allowed'); a.kill()
  const link = m.querySelector('a')
  a = drag(m, { grabClickables: false })
  pe(link, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step(); pe(document, 'pointerup', 160, 120); eq(a.x, 0, 'not from a link'); a.kill()
  a = drag(m, { grabClickables: false, isClickable: () => false })
  pe(link, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step(); pe(document, 'pointerup', 160, 120); eq(a.x, 40, 'isClickable says no'); a.kill()
})

test('drag: refresh and setWithin take new bounds', async stage => {
  stage.innerHTML = '<div class="b" style="position:absolute;left:100px;top:100px;width:300px;height:200px"><div class="m" style="width:50px;height:50px"></div></div>'
  const b = stage.querySelector('.b'), m = stage.querySelector('.m'), a = drag(m, { within: b })
  b.style.width = '150px'; a.refresh()
  pe(m, 'pointerdown', 110, 110); pe(document, 'pointermove', 400, 110); await step(); pe(document, 'pointerup', 400, 110); eq(a.x, 100, 'refreshed bounds')
  a.setWithin({ x: { min: 0, max: 20 } }); eq(a.x, 20, 'moved inside the new bounds')
  a.kill()
})

test('drag: grab, drop, direction and sinceDrag', async stage => {
  const { Draggable } = await loadRef()
  stage.innerHTML = '<div class="o" style="position:absolute;left:300px;top:300px;width:50px;height:50px"></div><div class="m" style="position:absolute;left:100px;top:100px;width:50px;height:50px"></div>'
  const m = stage.querySelector('.m'), a = drag(m)
  eq(a.sinceDrag(), Infinity, 'never dragged')
  a.grab(new PointerEvent('pointerdown', { clientX: 10, clientY: 10, pointerId: 1 }), { center: true })
  ok(a.pressed, 'grabbed'); near(a.x, -115, 1e-6, 'center under the pointer x'); near(a.y, -115, 1e-6, 'y')
  a.drop(); ok(!a.pressed, 'dropped')
  for (const [dx, dy, want] of [[40, -10, 'right'], [40, -20, 'right'], [40, -21, 'right-up'], [21, 40, 'right-down'], [-40, 0, 'left'], [0, 40, 'down']]) {
    pe(m, 'pointerdown', 110, 110); pe(document, 'pointermove', 110 + dx, 110 + dy); await step()
    eq(a.direction('start'), want, `${dx},${dy}`); eq(a.direction(), want, 'start is the default')
    eq(a.sinceDrag(), 0, 'dragging'); pe(document, 'pointerup', 110 + dx, 110 + dy)
    set(m, { x: 0, y: 0 }); a.refresh()
  }
  eq(a.direction(stage.querySelector('.o')), 'left-up', 'from another element')
  pe(m, 'pointerdown', 110, 110); for (let i = 1; i < 6; i++) { pe(document, 'pointermove', 110 + i * 10, 110); await step() }
  eq(a.direction('velocity'), 'right'); pe(document, 'pointerup', 160, 110)
  await wait(100); near(a.sinceDrag(), 0.1, 0.05, 'seconds since the drag ended')
  a.kill()
})

test('overlaps: touching, pixels each way and a share of the smaller area, like the reference', async stage => {
  const { Draggable } = await loadRef()
  const { overlaps } = await import('/src/drag.js')
  stage.innerHTML = '<div id="a" style="position:absolute;left:0;top:0;width:100px;height:100px"></div><div id="c" style="position:absolute;left:60px;top:60px;width:100px;height:100px"></div><div id="f" style="position:absolute;left:500px;top:0;width:10px;height:10px"></div>'
  const a = stage.querySelector('#a'), c = stage.querySelector('#c'), f = stage.querySelector('#f')
  for (const t of [undefined, 39, 40, 41, '10%', '16%', '16.1%']) eq(overlaps(a, c, t), Draggable.hitTest(a, c, t), String(t))
  eq(overlaps(a, f), false)
  c.style.width = c.style.height = '400px'
  for (const t of ['16%', '16.1%']) eq(overlaps(a, c, t), Draggable.hitTest(a, c, t), 'smaller area ' + t)
})

// ---- Task 4: fling on release, edgeScroll
const K = 0.05 / (1 - 0.95 ** 4)
// a throw: 10 moves of 20 px, one per frame, then the release
async function toss(els, n = 10, px = 20) {
  for (const el of els) pe(el, 'pointerdown', 110, 110)
  for (let i = 1; i <= n; i++) { await step(); pe(document, 'pointermove', 110 + i * px, 110) }
  pe(document, 'pointerup', 110 + n * px, 110)
}
function box(stage, w = 600) {
  stage.innerHTML = ['m', 'r'].map(c => `<div class="b${c}" style="position:absolute;left:100px;top:100px;width:${w}px;height:200px"><div class="${c}" style="width:50px;height:50px"></div></div>`).join('')
  return [stage.querySelector('.m'), stage.querySelector('.r'), stage.querySelector('.bm'), stage.querySelector('.br')]
}

test('drag + fling: released with its velocity, natural landing like the reference', async stage => {
  const { Draggable } = await loadRef()
  const [m, r] = box(stage)
  let at
  const a = drag(m, { axis: 'x', fling: true, on: { release() { at = { ...this.landing } } } }), b = Draggable.create(r, { type: 'x', inertia: true })[0]
  await toss([m, r])
  near(a.landing.x, b.endX, Math.abs(b.endX - 180) * 0.25, 'landing like the reference (same gesture; its tracker reads ±10 % run to run)')
  eq(at.x, a.landing.x, 'landing known in release, before any render')
  const v = a._rv.x, D = Math.min(2, Math.max(0.5, Math.abs(v) / 1000))
  near(a._fl.duration, D, 1e-6, 'duration |v| / 1000 within 0.5 … 2'); near(a.landing.x, 200 + K * v * D, 1e-6, 'natural end (from the last move, 200)')
  ok(a.flinging, 'flinging'); a.kill(); b.kill(); await wait(320)
})

test('drag + fling: within lands on the edge; 0.2 s + stretch more than the plain reach, like the reference', async stage => {
  const { Draggable } = await loadRef()
  for (const [stretch, er] of [[0, undefined], [0.5, 0.5]]) {
    const [m, r, bm, br] = box(stage)
    const a = drag(m, { axis: 'x', fling: true, within: bm, stretch }), b = Draggable.create(r, { type: 'x', inertia: true, bounds: br, ...(er != null && { edgeResistance: er }) })[0]
    await toss([m, r])
    eq(a.landing.x, b.endX, 'on the edge'); eq(a.landing.x, 550)
    const v = a._rv.x, raw = 350 / (K * v) // (from the last move, 200, to the edge, 550)
    near(a._fl.duration, Math.min(2, Math.max(raw, Math.min(raw + 0.2 + stretch, Math.min(2, v / 1000)))), 1e-6, 'duration ' + stretch)
    ok(b.tween && b.tween.duration() > 0, 'reference ran')
    a.kill(); b.kill(); await wait(320)
  }
})

test('drag + fling: snap goes to the landing (not live)', async stage => {
  const { Draggable } = await loadRef()
  const [m, r] = box(stage)
  const a = drag(m, { axis: 'x', fling: true, snap: 100 }), b = Draggable.create(r, { type: 'x', inertia: true, snap: v => Math.round(v / 100) * 100 })[0]
  pe(m, 'pointerdown', 110, 110); pe(document, 'pointermove', 147, 110); await step(); eq(a.x, 37, 'not live while dragging'); pe(document, 'pointerup', 147, 110)
  a.kill(); b.kill(); await wait(320)
  set(m, { x: 0 }); set(r, { x: 0 })
  const c = drag(m, { axis: 'x', fling: true, snap: 100 }), e = Draggable.create(r, { type: 'x', inertia: true, snap: v => Math.round(v / 100) * 100 })[0]
  await toss([m, r])
  eq(c.landing.x % 100, 0, 'snapped landing'); near(c.landing.x, Math.round((200 + K * c._rv.x * Math.min(2, Math.max(0.5, c._rv.x / 1000))) / 100) * 100, 1e-6, 'the closest step to the natural end')
  near(c.landing.x, e.endX, Math.abs(e.endX - 180) * 0.25 + 100, 'like the reference (its tracker reads ±10 %), plus a step'); c.kill(); e.kill(); await wait(320)
})

test('drag + fling: on.fling each frame, on.rest at the end; zero velocity outside within goes back in 0.65 s', async stage => {
  const [m, , bm] = box(stage)
  let n = 0, rest = 0
  const a = drag(m, { axis: 'x', fling: true, within: bm, stretch: 0.5, on: { fling() { n++ }, rest() { rest++ } } })
  pe(m, 'pointerdown', 110, 110); await step(); pe(document, 'pointermove', 60, 110); for (let i = 0; i < 20; i++) await step()
  eq(a.x, -25, 'stretched out'); pe(document, 'pointerup', 60, 110)
  near(a._fl.duration, 0.65, 1e-9, 'back in the reference time'); eq(a.landing.x, 0)
  for (let i = 0; i < 60; i++) engine.tick(1 / 60)
  ok(n > 30, 'fling calls: ' + n); eq(rest, 1); eq(a.x, 0); ok(!a.flinging)
  a.kill()
})

test('drag + fling: kill, kill(el) and a new press stop the fling', async stage => {
  const [m] = box(stage)
  let a = drag(m, { axis: 'x', fling: true })
  await toss([m]); ok(a._fl.isActive(), 'running'); a.kill(); ok(!a._fl.isActive(), 'kill stops it')
  a = drag(m, { axis: 'x', fling: true }); await wait(320)
  await toss([m]); const f = a._fl; kill(m); ok(!f.isActive(), 'kill(el) stops it')
  a = drag(m, { axis: 'x', fling: true }); await wait(320)
  await toss([m]); const g = a._fl; pe(m, 'pointerdown', 300, 110); ok(!g.isActive(), 'a press stops it'); ok(!a.flinging)
  pe(document, 'pointerup', 300, 110); a.kill()
})

test('drag: edgeScroll scrolls the nearest scroller by the distance to its edge (40 px margin), the element under the pointer', async stage => {
  stage.innerHTML = '<div id="sc" style="position:absolute;left:0;top:0;width:400px;height:300px;overflow:auto"><div style="width:3000px;height:300px;position:relative"><div id="k" style="position:absolute;left:100px;top:100px;width:50px;height:50px"></div></div></div>'
  const sc = stage.querySelector('#sc'), k = stage.querySelector('#k')
  for (const [speed, px, from, per] of [[1, 395, 0, 13], [1, 380, 0, 7], [1, 361, 0, 0], [2, 380, 0, 15], [1, 30, 500, -3]]) {
    sc.scrollLeft = from; set(k, { x: 0 })
    const a = drag(k, { edgeScroll: speed })
    pe(k, 'pointerdown', 120, 120); pe(document, 'pointermove', px, 120)
    for (let i = 0; i < 3; i++) engine.tick(1 / 60)
    eq(sc.scrollLeft - from, per * 3, `speed ${speed} at ${px}`)
    eq(a.x, px - 120 + per * 3, 'stays under the pointer')
    pe(document, 'pointerup', px, 120); a.kill()
  }
  // the window, when no element scroller is left
  stage.innerHTML = '<div style="height:3000px"><div id="w" style="position:absolute;left:100px;top:100px;width:50px;height:50px"></div></div>'
  const w = stage.querySelector('#w'), y0 = scrollY, a = drag(w, { edgeScroll: { speed: 1, margin: 40 } })
  pe(w, 'pointerdown', 120, 120); pe(document, 'pointermove', 120, innerHeight - 5); for (let i = 0; i < 3; i++) engine.tick(1 / 60)
  eq(scrollY - y0, 39, 'the window scrolls'); pe(document, 'pointerup', 120, innerHeight - 5); a.kill(); scrollTo(0, 0)
})

test('drag: each drag follows its own pointer (two fingers, two drags)', async stage => {
  const [m, r] = two(stage), a = drag(m), b = drag(r)
  pe(m, 'pointerdown', 120, 120, { pointerId: 1 }); pe(r, 'pointerdown', 420, 120, { pointerId: 2 })
  pe(document, 'pointermove', 460, 120, { pointerId: 2 }); await step()
  eq(a.x, 0, 'the first stays'); eq(b.x, 40, 'the second moves')
  pe(document, 'pointerup', 460, 120, { pointerId: 2 }); ok(a.pressed && !b.pressed, 'only the second released')
  pe(document, 'pointerup', 120, 120, { pointerId: 1 }); a.kill(); b.kill()
})

test('drag + fling: the velocity runs on the engine clock (manual ticks give the same throw)', async stage => {
  const [m] = two(stage), a = drag(m, { axis: 'x', fling: true })
  pe(m, 'pointerdown', 120, 120); engine.tick(1 / 60)
  for (let i = 1; i <= 10; i++) { pe(document, 'pointermove', 120 + i * 10, 120); engine.tick(1 / 60) }
  pe(document, 'pointerup', 220, 120)
  near(a._rv.x, 600, 1e-6, '10 px a tick is 600 px/s'); a.kill()
})

// ---- final review fixes
test('fix: no pointer capture on a plain press (a click reaches a link inside); captured once dragging', async stage => {
  const [m] = two(stage), a = drag(m)
  let n = 0; m.setPointerCapture = () => { n++ }
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 121, 120); pe(document, 'pointerup', 121, 120)
  eq(n, 0, 'a click is not captured')
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step(); pe(document, 'pointerup', 160, 120)
  eq(n, 1, 'a drag is'); a.kill()
})

test('fix: a press starts from where the element is now (moved by set or a tween in between)', async stage => {
  const [m] = two(stage), a = drag(m)
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 220, 120); await step(); pe(document, 'pointerup', 220, 120); eq(a.x, 100)
  set(m, { x: 0 })
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 130, 120); await step(); pe(document, 'pointerup', 130, 120)
  eq(a.x, 10, 'from 0, not from 100'); a.kill()
})

test('fix: within a smaller element (a carousel track inside its window) drags between the two edges', async stage => {
  stage.innerHTML = '<div class="w" style="position:absolute;left:0;top:0;width:600px;height:100px"><div class="t" style="width:1500px;height:100px"></div></div>'
  const t = stage.querySelector('.t'), a = drag(t, { axis: 'x', within: stage.querySelector('.w') }), xs = []
  pe(t, 'pointerdown', 300, 50)
  for (const x of [290, 250, 200, 150, -800]) { pe(document, 'pointermove', x, 50); await step(); xs.push(a.x) }
  pe(document, 'pointerup', -800, 50)
  eq(JSON.stringify(xs), JSON.stringify([-10, -50, -100, -150, -900])); a.kill()
})

test('fix: a fling released in the frame of the last move starts from that move', async stage => {
  const [m] = two(stage), a = drag(m, { axis: 'x', fling: true })
  pe(m, 'pointerdown', 120, 120); engine.tick(1 / 60)
  for (let i = 1; i <= 5; i++) { pe(document, 'pointermove', 120 + i * 10, 120); engine.tick(1 / 60) }
  pe(document, 'pointermove', 270, 120); pe(document, 'pointerup', 270, 120)
  eq(a._fl._props.flingTo(0)[0].s, 150, 'starts at the last move'); a.kill()
})

test('fix: bounds and fling only touch the dragged axis', async stage => {
  stage.innerHTML = '<div class="w" style="position:absolute;left:0;top:0;width:600px;height:20px"><div class="m" style="width:50px;height:60px"></div></div>'
  const m = stage.querySelector('.m')
  for (const fl of [false, true]) {
    set(m, { x: 0, y: 0 }); const a = drag(m, { axis: 'x', within: stage.querySelector('.w'), fling: fl })
    pe(m, 'pointerdown', 10, 10); pe(document, 'pointermove', 60, 10); await step(); pe(document, 'pointerup', 60, 10)
    for (let i = 0; i < 200; i++) engine.tick(1 / 60)
    eq(a.y, 0, 'y untouched, fling ' + fl); a.kill()
  }
})

test('fix: an SVG child of a viewBox follows the pointer in its own units', async stage => {
  stage.innerHTML = '<svg viewBox="0 0 100 100" style="position:absolute;left:0;top:0;width:400px;height:400px"><rect width="10" height="10"/></svg>'
  const r = stage.querySelector('rect'), a = drag(r)
  pe(r, 'pointerdown', 20, 20); pe(document, 'pointermove', 120, 20); await step(); pe(document, 'pointerup', 120, 20)
  near(a.x, 25, 1e-6, '100 px is 25 units'); a.kill()
})

test('fix: disable mid-drag, then enable: the next drag works', async stage => {
  const [m] = two(stage), a = drag(m)
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 160, 120); await step()
  a.disable(); ok(!a.pressed && !a.dragging, 'reset'); a.enable()
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 140, 120); await step(); pe(document, 'pointerup', 140, 120)
  eq(a.x, 60, 'dragged again'); a.kill()
})

test('fix: grab while pressed leaves no engine job behind', async stage => {
  const { _stats } = await import('/src/engine.js')
  const [m] = two(stage), a = drag(m), jobs = () => engine._jobs ? 0 : 0
  pe(m, 'pointerdown', 120, 120)
  a.grab(new PointerEvent('pointerdown', { clientX: 120, clientY: 120, pointerId: 1 }))
  a.drop(); a.kill()
  let calls = 0; const orig = a._frame; a._frame = () => { calls++; orig.call(a) }
  engine.tick(1 / 60); eq(calls, 0, 'no job left calling the drag')
})

test('fix: pointercancel is no click and no fling', async stage => {
  const [m] = two(stage), log = [], a = drag(m, { fling: true, on: logger(log) })
  pe(m, 'pointerdown', 120, 120); pe(document, 'pointermove', 121, 120); pe(document, 'pointercancel', 121, 120)
  eq(log.join(), 'press,release', 'no click')
  pe(m, 'pointerdown', 120, 120); for (let i = 1; i < 5; i++) { pe(document, 'pointermove', 120 + i * 20, 120); engine.tick(1 / 60) } pe(document, 'pointercancel', 200, 120)
  ok(!a.flinging, 'no fling'); a.kill()
  pe(document, 'pointerup', 200, 120) // (the reference's scroll snap waits for a release after a cancel)
})

test('fix: scope() reverts a drag made inside it', async stage => {
  const { scope } = await import('/src/index.js')
  const [m] = two(stage), s = scope(() => { drag(m) })
  s.revert()
  eq(drag.get(m), undefined); eq(m.style.touchAction, ''); eq(m.style.cursor, '')
})
