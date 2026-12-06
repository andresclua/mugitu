import { test, ok, eq } from './assert.js'
import { loadRef, frame } from './ref.js'
import { kill, engine, scope } from '/src/index.js'
import { gesture } from '/src/gesture.js'

// a frame for the reference, a tick for mugitu (manual engine in tests)
const step = async () => { await frame(); engine.tick(1 / 60) }
const r6 = v => Math.round(v * 1e6) / 1e6 || 0
const OPT = { input: 'type', threshold: 'tolerance', dragThreshold: 'dragMinimum', lock: 'lockAxis', prevent: 'preventDefault', wheelScale: 'wheelSpeed', scrollScale: 'scrollSpeed', perFrame: 'debounce', restDelay: 'onStopDelay' }
const ON = { up: 'onUp', down: 'onDown', left: 'onLeft', right: 'onRight', change: 'onChange', changeX: 'onChangeX', changeY: 'onChangeY', turnX: 'onToggleX', turnY: 'onToggleY', press: 'onPress', release: 'onRelease', start: 'onDragStart', drag: 'onDrag', end: 'onDragEnd', move: 'onMove', click: 'onClick', wheel: 'onWheel', enter: 'onHover', leave: 'onHoverEnd', lock: 'onLockAxis', rest: 'onStop' }
const ALL = Object.keys(ON).filter(n => n !== 'rest')

// the same observer in both libraries on the same target; drive() sends the events once; the logs must match
export async function same(opts, drive, names = ALL) {
  const { Observer } = await loadRef()
  const m = [], r = []
  const a = gesture({ ...opts, on: Object.fromEntries(names.map(n => [n, g => { m.push(`${n} ${r6(g.dx)},${r6(g.dy)}`) }])) })
  const b = Observer.create({
    ...Object.fromEntries(Object.entries(opts).map(([k, v]) => [OPT[k] || k, v])),
    ...Object.fromEntries(names.map(n => [ON[n], s => { r.push(`${n} ${r6(s.deltaX)},${r6(s.deltaY)}`) }]))
  })
  try { await drive(a, b) } finally { a.kill(); b.kill() }
  eq(m.join(' | '), r.join(' | '))
  return { a, m }
}
const wheel = (t, dy, dx = 0, deltaMode = 0) => t.dispatchEvent(new WheelEvent('wheel', { deltaY: dy, deltaX: dx, deltaMode, bubbles: true, cancelable: true }))
const box = stage => { stage.innerHTML = '<div style="width:300px;height:300px"></div>'; return stage.firstChild }

test('gesture: wheel down/up/left/right with deltas, like the reference', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'wheel' }, async () => {
    for (const [dy, dx, mode] of [[100, 0], [-100, 0], [0, 60], [0, -60], [3, 0, 1], [1, 0, 2], [0.5, 0], [1, 0]]) { wheel(t, dy, dx, mode); await step() }
  })
})

test('gesture: threshold holds callbacks until the sum passes it', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'wheel', threshold: 50 }, async () => {
    for (const d of [20, 20, 20, 20, -20, -20, -20]) { wheel(t, d); await step() }
  })
  await same({ target: t, input: 'wheel', threshold: 40 }, async () => { for (const d of [20, 20, 0, 0]) { wheel(t, d); await step() } })
})

test('gesture: perFrame sums the events of one frame, perFrame: false fires per event', async stage => {
  const t = box(stage)
  for (const perFrame of [true, false]) await same({ target: t, input: 'wheel', perFrame }, async () => {
    wheel(t, 30); wheel(t, 40); wheel(t, -10); await step()
    wheel(t, 5, 5); await step()
  })
})

test('gesture: turnX/turnY when the sense flips', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'wheel' }, async () => {
    for (const [dy, dx] of [[10, 0], [10, 0], [-10, 0], [10, 0], [10, 7], [10, -7], [0, -7], [0, 7]]) { wheel(t, dy, dx); await step() }
  })
})

test('gesture: wheelScale and scrollScale scale the deltas', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'wheel', wheelScale: -1 }, async () => { wheel(t, 100); await step(); wheel(t, 0, 40); await step() })
  stage.innerHTML = '<div style="height:200px;overflow:auto"><div style="height:2000px"></div></div>'
  const sc = stage.firstChild
  await same({ target: sc, input: 'scroll', scrollScale: 2 }, async () => { for (const y of [30, 60]) { sc.scrollTop = y; await step(); await step() } })
})

test('gesture: scroll input on the window and on an element', async stage => {
  stage.innerHTML = '<div style="height:200px;overflow:auto"><div style="height:2000px;width:2000px"></div></div><div style="height:3000px"></div>'
  const sc = stage.firstChild
  await same({ target: sc, input: 'scroll' }, async () => {
    for (const [y, x] of [[30, 0], [60, 0], [90, 20], [70, 20], [70, 0]]) { sc.scrollTop = y; sc.scrollLeft = x; await step(); await step() }
  })
  scrollTo(0, 0); await step()
  await same({ target: window, input: 'scroll' }, async () => {
    for (const y of [30, 60, 40]) { scrollTo(0, y); await step(); await step() }
  })
  scrollTo(0, 0); await step()
})

test('gesture: kill(el) and scope() stop it', async stage => {
  const t = box(stage), got = []
  gesture({ target: t, input: 'wheel', on: { change: () => got.push('a') } })
  kill(t); wheel(t, 100); await step()
  const s = scope(() => { gesture({ target: t, input: 'wheel', on: { change: () => got.push('b') } }) })
  s.revert(); wheel(t, 100); await step()
  eq(got.join(), '', 'no callbacks after kill(el) or revert')
})

const pe = (el, type, x, y, o = {}) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, composed: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y, ...o }))
// press at the first point, move through the rest one frame each, release at the last
async function stroke(t, pts, o) {
  pe(t, 'pointerdown', ...pts[0], o)
  for (const p of pts.slice(1)) { pe(t, 'pointermove', ...p, o); await step() }
  pe(t, 'pointerup', ...pts[pts.length - 1], o); await step()
}

test('gesture: pointer press, start, drag, release, end and move, in the reference\'s order', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'pointer' }, async () => {
    await stroke(t, [[50, 50], [50, 60], [50, 70], [60, 80], [40, 90]])
    pe(t, 'pointermove', 45, 95); await step() // a move with no press
    pe(t, 'pointerdown', 50, 50); pe(t, 'pointermove', 51, 50); pe(t, 'pointerup', 51, 50); await step() // no frame between
    await stroke(t, [[50, 50], [70, 70]], { pointerType: 'touch' })
  })
})

test('gesture: a press with no move, then a click', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'pointer' }, async () => {
    pe(t, 'pointerdown', 50, 50); pe(t, 'pointerup', 50, 50); t.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 50, clientY: 50 })); await step()
    await stroke(t, [[50, 50], [80, 50]]); t.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 80, clientY: 50 })); await step()
  })
})

test('gesture: dragThreshold holds start until the press moved that far', async stage => {
  const t = box(stage), got = []
  const g = gesture({ target: t, input: 'pointer', dragThreshold: 10, on: { start: () => got.push('start'), drag: s => got.push('drag ' + s.dx) } })
  await stroke(t, [[50, 50], [56, 50], [62, 50], [64, 50]])
  eq(got.join(), 'start,drag 6,drag 2', 'starts once 12 px away')
  g.kill()
})

test('gesture: lock keeps the first axis of a drag', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'pointer', lock: true }, async () => {
    await stroke(t, [[50, 50], [70, 55], [70, 95], [90, 95]])
    await stroke(t, [[50, 50], [52, 80], [90, 80]])
  })
})

test('gesture: enter and leave on the target', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'pointer' }, async () => {
    pe(t, 'pointerenter', 10, 10, { buttons: 0, bubbles: false }); await step()
    pe(t, 'pointerleave', 400, 400, { buttons: 0, bubbles: false }); await step()
  })
})

test('gesture: wheel and pointer together on one target', async stage => {
  const t = box(stage)
  await same({ target: t, input: 'wheel,pointer' }, async () => {
    pe(t, 'pointerdown', 50, 50); pe(t, 'pointermove', 60, 50); wheel(t, 30); await step()
    pe(t, 'pointerup', 60, 50); await step()
  })
})

test('gesture: rest fires restDelay after the last event', async stage => {
  const t = box(stage), got = []
  const g = gesture({ target: t, input: 'wheel pointer', restDelay: 0.25, on: { rest: () => got.push(engine.time) } })
  const t0 = engine.time
  wheel(t, 10); await step()
  for (let i = 0; i < 9; i++) engine.tick(1 / 60) // 0.17 s
  eq(got.length, 0, 'not yet')
  for (let i = 0; i < 9; i++) engine.tick(1 / 60) // 0.32 s
  eq(got.length, 1, 'once')
  ok(got[0] - t0 >= 0.25 && got[0] - t0 < 0.27, `at 0.25 s: ${got[0] - t0}`)
  await stroke(t, [[50, 50], [60, 50]])
  for (let i = 0; i < 20; i++) engine.tick(1 / 60)
  eq(got.length, 2, 'also after a drag')
  g.kill()
})

test('gesture: vx/vy close to the reference while dragging, 0 after it stops', async stage => {
  const { Observer } = await loadRef()
  const t = box(stage), v = {}
  const a = gesture({ target: t, input: 'pointer', on: { drag: g => { v.mx = g.vx; v.my = g.vy } } })
  const b = Observer.create({ target: t, type: 'pointer', onDrag: s => { v.rx = s.velocityX; v.ry = s.velocityY } })
  pe(t, 'pointerdown', 50, 50)
  const t0 = performance.now()
  for (let i = 1; i <= 12; i++) { await frame(); const x = 50 + (performance.now() - t0) * 0.6; pe(t, 'pointermove', x, 50 + (x - 50) / 2); engine.tick(1 / 60) }
  await frame() // (the reference hands out its moves in its own frame)
  // each read where it is handed out: inside drag
  ok(Math.abs(v.mx - v.rx) <= 0.25 * Math.abs(v.rx), `vx ${v.mx} vs ${v.rx}`)
  ok(Math.abs(v.my - v.ry) <= 0.25 * Math.abs(v.ry), `vy ${v.my} vs ${v.ry}`)
  const wait = ms => new Promise(r => setTimeout(r, ms)) // (velocity runs on the real clock)
  await wait(250); ok(a.vx > 0, `still falling at 0.25 s: ${a.vx}`)
  await wait(350); eq(a.vx, 0, 'vx 0 after half a second'); eq(a.vy, 0, 'vy 0')
  pe(t, 'pointerup', 200, 125); a.kill(); b.kill()
})

test('gesture: prevent makes the listeners active and cancels the event', async stage => {
  const t = box(stage)
  for (const prevent of [true, false]) {
    const g = gesture({ target: t, input: 'wheel pointer', prevent })
    const mv = new PointerEvent('pointermove', { bubbles: true, cancelable: true, pointerId: 1, clientX: 60, clientY: 50 })
    const wv = new WheelEvent('wheel', { deltaY: 10, bubbles: true, cancelable: true })
    pe(t, 'pointerdown', 50, 50); t.dispatchEvent(mv); t.dispatchEvent(wv); pe(t, 'pointerup', 60, 50)
    eq(mv.defaultPrevented, prevent, 'move'); eq(wv.defaultPrevented, prevent, 'wheel')
    g.kill()
  }
})

test('gesture: ignore and filter skip events', async stage => {
  stage.innerHTML = '<div style="width:300px;height:300px"><div class="no" style="width:50px;height:50px"></div></div>'
  const t = stage.firstChild, no = t.firstChild
  await same({ target: t, input: 'pointer', ignore: '.no' }, async () => {
    await stroke(no, [[10, 10], [30, 10]])
    await stroke(t, [[100, 100], [120, 100]])
  })
  const got = []
  const g = gesture({ target: t, input: 'pointer wheel', filter: (e, isPointer) => !isPointer, on: { press: () => got.push('press'), wheel: () => got.push('wheel') } })
  await stroke(t, [[100, 100], [120, 100]]); wheel(t, 10); await step()
  eq(got.join(), 'wheel', 'filter drops the pointer'); g.kill()
})

test('gesture: disable while pressed, then enable', async stage => {
  const t = box(stage), got = []
  const g = gesture({ target: t, input: 'pointer', on: Object.fromEntries(['press', 'release', 'end', 'click', 'drag'].map(n => [n, () => got.push(n)])) })
  pe(t, 'pointerdown', 50, 50); pe(t, 'pointermove', 60, 50); await step()
  g.disable(); eq(g.pressed, false, 'not pressed'); eq(g.dragging, false, 'not dragging')
  pe(document, 'pointerup', 60, 50); await step()
  g.enable(); await stroke(t, [[50, 50], [55, 50]])
  eq(got.join(), 'press,drag,press,drag,end,release', 'nothing late, the next press is clean')
  g.kill()
})

test('gesture: kill inside a callback', async stage => {
  const t = box(stage), got = []
  gesture({ target: t, input: 'wheel', on: { down: g => { got.push('down'); g.kill() }, changeY: () => got.push('changeY'), wheel: () => got.push('wheel') } })
  wheel(t, 10); await step(); wheel(t, 10); await step()
  eq(got.join(), 'down', 'nothing after kill')
})

test('gesture: target window counts each move of a drag once', async stage => {
  box(stage)
  await same({ target: window, input: 'pointer' }, async () => {
    await stroke(document.body, [[50, 50], [60, 50], [80, 60]])
  })
})

test('gesture: no engine job without perFrame or rest', async stage => {
  const t = box(stage), g = gesture({ target: t, input: 'wheel', perFrame: false, on: { change() {} } })
  wheel(t, 10)
  ok(!g._job, 'nothing armed'); g.kill()
})

test('gesture: an idle gesture adds no listener to the document', async stage => {
  const t = box(stage), seen = [], add = document.addEventListener
  document.addEventListener = function (type, ...a) { seen.push(type); return add.call(this, type, ...a) }
  const g = gesture({ target: t, input: 'pointer' })
  document.addEventListener = add
  eq(seen.join(), '', 'none until a press'); g.kill()
})

test('gesture: a drag still hears moves a child stops, like the reference', async stage => {
  stage.innerHTML = '<div style="width:300px;height:300px"><div class="s" style="width:50px;height:50px"></div></div>'
  const t = stage.firstChild, s = t.firstChild, stop = e => e.stopPropagation()
  s.addEventListener('pointermove', stop)
  await same({ target: t, input: 'pointer' }, async () => {
    pe(t, 'pointerdown', 100, 100); pe(s, 'pointermove', 110, 100); await step(); pe(s, 'pointerup', 110, 100); await step()
  })
  s.removeEventListener('pointermove', stop)
})

test('fix: kill or disable inside a callback run by the engine frame does not throw', async stage => {
  const t = box(stage)
  const a = gesture({ target: t, input: 'wheel', restDelay: 0.05, on: { rest: g => g.kill() } })
  const b = gesture({ target: t, input: 'wheel', on: { change: g => g.disable() } })
  wheel(t, 10)
  for (let i = 0; i < 10; i++) engine.tick(1 / 60)
  ok(!a.enabled && !b.enabled, 'both stopped'); b.kill()
})

test('fix: velocity is 0 on a release after holding still, even while the engine sleeps', async stage => {
  const t = box(stage), got = []
  const g = gesture({ target: t, input: 'pointer', on: { release: s => got.push(s.vx) } })
  pe(t, 'pointerdown', 50, 50); const t0 = performance.now()
  for (let i = 1; i <= 10; i++) { await frame(); pe(t, 'pointermove', 50 + (performance.now() - t0) * 0.6, 50); engine.tick(1 / 60) }
  await new Promise(r => setTimeout(r, 600)) // held still; no engine tick
  pe(t, 'pointerup', 200, 50)
  eq(got[0], 0, 'still: 0'); g.kill()
})

test('fix: two moves in one moment never give an infinite velocity', async stage => {
  const t = box(stage), got = []
  const g = gesture({ target: t, input: 'pointer', perFrame: false, on: { drag: s => got.push(s.vx) } })
  pe(t, 'pointerdown', 50, 50); pe(t, 'pointermove', 60, 50); pe(t, 'pointermove', 70, 50); pe(t, 'pointerup', 70, 50)
  ok(got.every(Number.isFinite), `finite: ${got}`); g.kill()
})

test('fix: click on an ignored child is skipped', async stage => {
  stage.innerHTML = '<div style="width:300px;height:300px"><div class="no" style="width:50px;height:50px"></div></div>'
  const t = stage.firstChild, no = t.firstChild
  await same({ target: t, input: 'pointer', ignore: '.no' }, async () => {
    pe(no, 'pointerdown', 10, 10); pe(no, 'pointerup', 10, 10); no.dispatchEvent(new MouseEvent('click', { bubbles: true })); await step()
  })
})

test('fix: a target selector that matches nothing says so', async () => {
  let msg = ''
  try { gesture({ target: '.nothing-here' }) } catch (e) { msg = e.message }
  ok(msg.includes('.nothing-here'), msg)
})
