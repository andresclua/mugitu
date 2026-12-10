import { test, ok, eq, html, run } from './assert.js'
import { devtools, own, meter, watchLayout } from '/src/devtools.js'
import { tweenTo, sequence, engine } from '/src/index.js'

// other files leave animations running in this one page: start each registry test from an empty list
const clean = () => { for (const e of devtools.list()) e.anim.kill() }

test('devtools: the entry imports and exposes the API', () => {
  ok(typeof devtools.list === 'function')
  ok(typeof devtools.frame === 'function')
  ok(typeof devtools.warnings === 'function')
  eq(devtools.isOpen, false)
})

test('registry: a tween lists with its name and file:line', stage => {
  clean()
  const el = html(stage, '<div id="a"></div>')
  const tw = tweenTo(el, { x: 10 })
  const e = devtools.list()[0]
  eq(e.anim, tw)
  eq(e.kind, 'tween')
  eq(e.name, '#a')
  ok(/devtools\.test\.js:\d+/.test(e.where), String(e.where))
  eq(e.parent, null)
  eq(e.zone, null)
  tw.kill()
})

test('registry: a tween without an id is named tag.classes, with (n) for several', stage => {
  clean()
  stage.innerHTML = '<p class="card big"></p><p class="card"></p>'
  const tw = tweenTo(stage.querySelectorAll('p'), { x: 10 })
  eq(devtools.list()[0].name, 'p.card.big (2)')
  tw.kill()
})

test('registry: a sequence lists its children in order', stage => {
  clean()
  const el = html(stage, '<div id="b"></div>')
  const s = sequence()
  s.tweenTo(el, { x: 10 }).tweenTo(el, { y: 10 })
  const list = devtools.list()
  eq(list.length, 1)
  eq(list[0].kind, 'sequence')
  eq(list[0].name, 'sequence')
  eq(list[0].children.length, 2)
  ok(list[0].children[0].anim._start < list[0].children[1].anim._start)
  for (const c of list[0].children) {
    eq(c.kind, 'tween')
    eq(c.parent, list[0])
    ok(/devtools\.test\.js:\d+/.test(c.where), String(c.where))
  }
  s.label('intro', 0)
  eq(devtools.list()[0].name, 'intro')
  s.kill()
})

test('registry: newest first', stage => {
  clean()
  const el = html(stage, '<div id="c"></div>')
  const a = tweenTo(el, { x: 10 }), b = tweenTo(el, { y: 10 })
  const list = devtools.list()
  eq(list[0].anim, b)
  eq(list[1].anim, a)
  a.kill(); b.kill()
})

// a second copy of devtools (another URL is another module) imported after the animations exist,
// so they really were created before it; it wraps the prototypes again on top of the first copy
const late = tag => import('/src/devtools.js?' + tag)

test('registry: animations created before import list without a location', async stage => {
  clean()
  const el = html(stage, '<div id="d"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  run(0.1) // already running: nothing calls play/seek/restart again
  const { devtools: d } = await late('before-import')
  eq(d.list().length, 0) // not seen yet
  run(1 / 60) // the first frame after import finds it
  const list = d.list()
  eq(list.length, 1)
  eq(list[0].anim, tw)
  eq(list[0].where, null)
  tw.kill()
  eq(d.list().length, 0)
})

test('registry: own() only hides what it creates, not what it first sees', async stage => {
  clean()
  const el = html(stage, '<div id="g"></div>')
  const s = sequence()
  s.tweenTo(el, { x: 10 }).tweenTo(el, { y: 10 })
  run(0.1)
  const { devtools: d, own: dOwn } = await late('own-sees')
  run(1 / 60)
  // the panel lists inside own(): the children are seen there for the first time
  eq(dOwn(() => d.list())[0].children.length, 2)
  const list = d.list()
  eq(list.length, 1)
  eq(list[0].children.length, 2)
  // seeking a user animation inside own() does not hide it either
  dOwn(() => s.seek(0.2))
  eq(d.list().length, 1)
  s.kill()
})

test('registry: a tween reversed back to the start leaves the list after 2 s', stage => {
  clean()
  const el = html(stage, '<div id="h"></div>')
  const tw = tweenTo(el, { x: 10, duration: 0.5 })
  run(0.2)
  tw.reverse()
  run(0.5) // back at 0: finished, not paused
  eq(tw.progress, 0)
  eq(devtools.list().length, 1) // still shown for a moment
  run(2.1)
  eq(devtools.list().length, 0)
})

test('registry: a paused animation stays listed', stage => {
  clean()
  const el = html(stage, '<div id="i"></div>')
  const tw = tweenTo(el, { x: 10, duration: 0.5 })
  run(0.2)
  tw.pause()
  devtools.list()
  run(2.1)
  eq(devtools.list().length, 1)
  tw.kill()
})

test('registry: a killed tween leaves the list', stage => {
  clean()
  const el = html(stage, '<div id="e"></div>')
  const tw = tweenTo(el, { x: 10 })
  eq(devtools.list().length, 1)
  tw.kill()
  eq(devtools.list().length, 0)
})

test('registry: own() hides what it creates', stage => {
  clean()
  const el = html(stage, '<div id="f"></div>')
  const tw = own(() => tweenTo(el, { x: 1 }))
  eq(devtools.list().length, 0)
  tw.restart() // still hidden when replayed outside own()
  eq(devtools.list().length, 0)
  tw.kill()
})

// ---- frame meter ----
const lists = () => Object.values(engine._jobs).map(l => l.slice())
const sameLists = (a, b) => a.length === b.length && a.every((l, i) => l.length === b[i].length && l.every((f, j) => f === b[i][j]))

test('frame: phases are timed', () => {
  const before = lists(), add = engine.add
  meter(true)
  const off = engine.add(() => { const t = performance.now(); while (performance.now() - t < 3); }, 'update')
  try {
    run(0.1)
    const f = devtools.frame()
    ok(f.phases.update >= 2.5, 'update ' + f.phases.update)
    ok(f.ms >= f.phases.update, 'ms ' + f.ms)
    ok(f.fps > 0, 'fps ' + f.fps)
    eq(f.history.length, 6)
    eq(f.history[5].forced, false)
  } finally { off(); meter(false) }
  ok(sameLists(lists(), before), 'meter(false) leaves the engine lists as they were')
  eq(engine.add, add)
})

test('frame: a layout read in update is counted and located', stage => {
  const el = html(stage, '<div></div>')
  meter(true); watchLayout(true)
  const off = engine.add(() => { el.offsetTop }, 'update')
  try {
    run(1 / 60)
    const f = devtools.frame()
    ok(f.layoutReads.update >= 1, 'update reads ' + f.layoutReads.update)
    eq(f.lastForced.phase, 'update')
    eq(f.lastForced.prop, 'offsetTop')
    ok(/devtools\.test\.js/.test(f.lastForced.where), String(f.lastForced.where))
    eq(f.history[f.history.length - 1].forced, true)
  } finally { off(); watchLayout(false); meter(false) }
})

test('frame: reads in the read phase are not flagged', stage => {
  const el = html(stage, '<div></div>')
  meter(true); watchLayout(true)
  const off = engine.add(() => { el.offsetTop; el.getBoundingClientRect(); getComputedStyle(el) }, 'read')
  try {
    run(1 / 60)
    const f = devtools.frame()
    eq(f.layoutReads.read, 3)
    eq(f.layoutReads.update, 0)
    eq(f.lastForced, null)
  } finally { off(); watchLayout(false); meter(false) }
})

test('frame: watchLayout(false) restores the getters', () => {
  const original = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop').get
  const rect = Element.prototype.getBoundingClientRect, cs = window.getComputedStyle
  const desc = JSON.stringify(Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth'))
  watchLayout(true)
  ok(Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop').get !== original, 'wrapped while on')
  watchLayout(false)
  eq(Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop').get, original)
  eq(Element.prototype.getBoundingClientRect, rect)
  eq(window.getComputedStyle, cs)
  eq(JSON.stringify(Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth')), desc)
})

// ---- warnings ----
const has = k => devtools.warnings().some(w => w.kind === k)

test('warnings: a clean page has none', stage => {
  clean()
  const el = html(stage, '<div id="w0"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  meter(true); watchLayout(true)
  try {
    run(1 / 30)
    eq(devtools.warnings().length, 0, JSON.stringify(devtools.warnings()))
  } finally { watchLayout(false); meter(false); tw.kill() }
})

test('warnings: empty', () => {
  clean()
  const tw = tweenTo('.nothing-here-xyz', { x: 10 })
  ok(has('empty'))
  eq(devtools.list()[0].name, '(no elements)')
  eq(devtools.warnings().find(w => w.kind === 'empty').title, 'tweenTo got no elements')
  tw.kill()
})

test('warnings: fight (two tweens that both keep writing x)', stage => {
  clean()
  const el = html(stage, '<div id="w1"></div>')
  const a = tweenTo(el, { x: 10, duration: 1 }), b = tweenTo(el, { x: 20, duration: 1, overwrite: false })
  run(1 / 30)
  const w = devtools.warnings().find(w => w.kind === 'fight')
  ok(w); eq(w.title, 'Two tweens fight over #w1 x')
  a.kill(); b.kill()
  ok(!has('fight'))
})

test('warnings: no fight when overwrite took the prop from the older tween', stage => {
  clean()
  const el = html(stage, '<div></div>')
  const a = tweenTo(el, { x: 10, y: 10, duration: 1 }), b = tweenTo(el, { x: 20, duration: 1 })
  run(1 / 30)
  ok(!has('fight'), JSON.stringify(devtools.warnings()))
  a.kill(); b.kill()
})

test('warnings: no fight while the second tween is still in its delay', stage => {
  clean()
  const el = html(stage, '<div></div>')
  const a = tweenTo(el, { x: 10, duration: 2 }), b = tweenTo(el, { x: 20, duration: 1, delay: 1, overwrite: false })
  run(1 / 30)
  ok(!has('fight'))
  run(1)
  ok(has('fight'))
  a.kill(); b.kill()
})

test('warnings: layoutProp', stage => {
  clean()
  const el = html(stage, '<div id="w2"></div>')
  const tw = tweenTo(el, { width: 100, marginTop: 4, duration: 1 })
  ok(devtools.warnings().some(w => w.kind === 'layoutProp' && w.title === 'Animating width on #w2'))
  ok(devtools.warnings().some(w => w.title === 'Animating marginTop on #w2'))
  tw.kill()
})

test('warnings: layoutRead', stage => {
  clean()
  const el = html(stage, '<div></div>')
  meter(true); watchLayout(true)
  const off = engine.add(() => { el.offsetTop }, 'update')
  try {
    run(1 / 60)
    const w = devtools.warnings().find(w => w.kind === 'layoutRead')
    ok(w); eq(w.title, 'offsetTop read in the update phase')
  } finally { off(); watchLayout(false); meter(false) }
})

test('frame: a layout read in a tween onUpdate counts as update and warns', stage => {
  clean()
  const el = html(stage, '<div></div>')
  meter(true); watchLayout(true)
  const tw = tweenTo(el, { x: 100, duration: 1, onUpdate() { el.offsetTop } })
  try {
    run(1 / 30)
    ok(devtools.frame().layoutReads.update >= 1, String(devtools.frame().layoutReads.update))
    ok(has('layoutRead'))
  } finally { tw.kill(); watchLayout(false); meter(false) }
})

test('warnings: detached', stage => {
  clean()
  const el = html(stage, '<div></div>')
  const tw = tweenTo(el, { x: 10, duration: 5 })
  ok(!has('detached'))
  el.remove()
  const w = devtools.warnings().find(w => w.kind === 'detached')
  ok(w); eq(w.title, '1 tweens animate elements no longer in the page')
  tw.kill()
})
