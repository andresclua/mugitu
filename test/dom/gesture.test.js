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
