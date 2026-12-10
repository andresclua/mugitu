import { test, ok, eq, html, run } from './assert.js'
import { devtools, own } from '/src/devtools.js'
import { tweenTo, sequence } from '/src/index.js'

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
