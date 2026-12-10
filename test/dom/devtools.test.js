import { test, ok, eq, near, html, run } from './assert.js'
import { devtools, own, meter, watchLayout, tweensOf, _size } from '/src/devtools.js'
import { tweenTo, sequence, engine, scope } from '/src/index.js'

// importing devtools opened the panel (the DOM was ready): these tests open it themselves
devtools.close()

// other files leave animations running in this one page: start each registry test from an empty list
// (close also forgets the mistakes noted so far)
const clean = () => { devtools.close(); for (const e of devtools.list()) e.anim.kill() }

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

// ---- panel ----
// devtools.open() returns the mounted panel (tests drive it through its methods)
const TABS = ['timeline', 'inspector', 'frame', 'scroll', 'warnings']

test('panel: opens on a page with nothing animated', () => {
  clean()
  const panel = devtools.open()
  try {
    eq(devtools.isOpen, true)
    ok(panel.root instanceof ShadowRoot)
    for (const t of TABS) panel.tab(t)
    panel.tab('timeline')
    ok(panel.root.textContent.includes('Nothing is animating'), panel.root.textContent)
  } finally { devtools.close() }
  eq(devtools.isOpen, false)
  ok(!document.querySelector('[data-mugitu-devtools]'), 'the host is removed on close')
})

test('panel: seek moves the picked animation', stage => {
  clean()
  const el = html(stage, '<div id="p1"></div>')
  const s = sequence()
  s.tweenTo(el, { x: 10, duration: 1 }).tweenTo(el, { y: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.select(devtools.list()[0])
    panel.seek(1)
    near(s.time, 1)
    ok(s.paused)
  } finally { devtools.close(); s.kill() }
})

test('panel: loop keeps time inside the range', stage => {
  clean()
  const el = html(stage, '<div id="p2"></div>')
  const s = sequence()
  s.tweenTo(el, { x: 10, duration: 1 }).tweenTo(el, { y: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.select(devtools.list()[0])
    panel.loop(0.5, 1)
    let lo = Infinity, hi = -Infinity
    for (let i = 0; i < 180; i++) { run(1 / 60); lo = Math.min(lo, s.time); hi = Math.max(hi, s.time) }
    ok(lo >= 0.5 - 1e-6 && hi <= 1 + 1e-6, lo + '..' + hi)
    ok(!s.paused, 'still playing')
    panel.loop(null)
    run(1.5)
    ok(s.time > 1, 'free again: ' + s.time)
  } finally { devtools.close(); s.kill() }
})

test('panel: speed scales the picked animation only', stage => {
  clean()
  const el = html(stage, '<div id="p3"></div><div id="p4"></div>')
  const a = tweenTo('#p3', { x: 10, duration: 1 }), b = tweenTo('#p4', { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.select(devtools.list().find(e => e.anim === a))
    panel.speed(0.25)
    eq(a.timeScale, 0.25)
    eq(b.timeScale, 1)
    eq(engine.timeScale, 1)
    panel.select('all')
    panel.speed(0.5)
    eq(engine.timeScale, 0.5)
  } finally { devtools.close(); a.kill(); b.kill() }
  eq(engine.timeScale, 1)
})

test('panel: close restores speed and play state', stage => {
  clean()
  const el = html(stage, '<div id="p5"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  try {
    const panel = devtools.open()
    panel.select(devtools.list()[0])
    panel.speed(0.1)
    panel.seek(0.3)
    ok(tw.paused)
    panel.select('all')
    panel.speed(2)
    panel.playPause()
    devtools.close()
    eq(tw.timeScale, 1)
    eq(tw.paused, false)
    eq(engine.timeScale, 1)
  } finally { devtools.close(); tw.kill(); engine.timeScale = 1 }
})

test('panel: leaving "All on the page" gives the engine its speed back', stage => {
  clean()
  const el = html(stage, '<div id="p8"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.select('all')
    panel.speed(0.5)
    panel.playPause()
    eq(engine.timeScale, 0)
    panel.select(devtools.list()[0])
    eq(engine.timeScale, 1)
    run(0.1)
    ok(tw.time > 0.05, 'moves again: ' + tw.time)
    run(1 / 60)
    eq(panel.root.querySelector('.play').getAttribute('aria-label'), 'Pause')
  } finally { devtools.close(); tw.kill(); engine.timeScale = 1 }
})

test('panel: close leaves an engine speed the page set itself', () => {
  clean()
  devtools.open()
  try {
    engine.timeScale = 0.5
    run(0.1)
    devtools.close()
    eq(engine.timeScale, 0.5)
  } finally { devtools.close(); engine.timeScale = 1 }
})

test('panel: a still panel does not touch its DOM', stage => {
  clean()
  const el = html(stage, '<div id="p9"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.select(devtools.list()[0])
    panel.seek(0.4)
    run(0.5) // settle: the intro, the first list sync
    const seen = []
    const mo = new MutationObserver(m => seen.push(...m))
    mo.observe(panel.root, { subtree: true, childList: true, attributes: true, characterData: true })
    run(0.5) // 30 frames, two list/stat syncs
    seen.push(...mo.takeRecords()); mo.disconnect()
    // the fps readout is live by design (at most twice a second); nothing else may change
    const rest = seen.filter(m => !(m.target.closest ? m.target : m.target.parentElement).closest('.fps'))
    eq(rest.length, 0, rest.map(m => m.type + ' ' + (m.target.className || m.target.nodeName) + ' ' + (m.attributeName || '')).join(', '))
  } finally { devtools.close(); tw.kill() }
})

test('panel: step and play/pause on the picked animation', stage => {
  clean()
  const el = html(stage, '<div id="p6"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.select(devtools.list()[0])
    panel.playPause()
    ok(tw.paused)
    const t = tw.time
    panel.step()
    near(tw.time, t + 1 / 60, 1e-6)
    panel.playPause()
    ok(!tw.paused)
  } finally { devtools.close(); tw.kill() }
})

test('panel: its own animations are not listed', () => {
  clean()
  devtools.open()
  try {
    run(0.05) // the panel is still animating in
    eq(devtools.list().length, 0)
  } finally { devtools.close() }
})

test('panel: the timeline draws one bar per child, and toggle opens and closes', stage => {
  clean()
  const el = html(stage, '<div id="p7"></div>')
  const s = sequence()
  s.tweenTo(el, { x: 10, duration: 1 }).tweenTo(el, { y: 10, duration: 1 }).label('end')
  devtools.toggle()
  try {
    eq(devtools.isOpen, true)
    const root = document.querySelector('[data-mugitu-devtools]').shadowRoot
    const bars = root.querySelectorAll('.bar')
    eq(bars.length, 2)
    eq(bars[1].style.left, '50%')
    ok(root.textContent.includes('end'))
  } finally { devtools.toggle(); s.kill() }
  eq(devtools.isOpen, false)
})

test('panel: Alt+Shift+D toggles, not from a page text field, but from inside the panel', stage => {
  clean()
  const key = (target, o = {}) => target.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD', key: 'D', altKey: true, shiftKey: true, bubbles: true, composed: true, ...o }))
  try {
    key(window, { shiftKey: false })
    eq(devtools.isOpen, false, 'Alt+D alone does nothing')
    key(window)
    eq(devtools.isOpen, true)
    key(window, { repeat: true })
    eq(devtools.isOpen, true, 'a held key does not toggle again')
    const input = html(stage, '<input>')
    key(input)
    eq(devtools.isOpen, true)
    key(document.querySelector('[data-mugitu-devtools]').shadowRoot.querySelector('select'))
    eq(devtools.isOpen, false, 'closes from the panel select')
    key(document.body)
    eq(devtools.isOpen, true)
    key(document.body)
    eq(devtools.isOpen, false)
  } finally { devtools.close() }
})

test('panel: the ruler ticks at a round step, and page CSS does not move the host', stage => {
  clean()
  const el = html(stage, '<style>div,mugitu-devtools{position:relative;transition:all 1s;height:10px}</style><div id="p10"></div>')
  const s = sequence()
  s.tweenTo('#p10', { x: 10, duration: 1 }).tweenTo('#p10', { y: 10, duration: 0.98 })
  const panel = devtools.open()
  try {
    const ticks = [...panel.root.querySelectorAll('.tick')].map(t => t.textContent)
    eq(ticks.join(' '), '0s 0.5 1 1.5')
    const host = document.querySelector('[data-mugitu-devtools]'), cs = getComputedStyle(host)
    eq(cs.position, 'fixed')
    eq(cs.height, '470px')
  } finally { devtools.close(); s.kill() }
})

test('inspector: lists the tweens that move an element', stage => {
  clean()
  const el = html(stage, '<div id="i1"></div><div id="i2"></div>')
  const s = sequence()
  s.tweenTo(el, { x: 10, duration: 1 }).tweenTo('#i2', { y: 10, duration: 1 })
  const tw = tweenTo(el, { opacity: 0.5, duration: 1 })
  try {
    const list = tweensOf(el)
    eq(list.length, 2)
    ok(list.some(e => e.anim === tw))
    const child = list.find(e => e.anim !== tw)
    eq(child.parent.anim, s)
    eq(child.name, '#i1')
  } finally { s.kill(); tw.kill() }
  eq(tweensOf(el).length, 0, 'killed tweens leave')
})

test('inspector: picking does not click the page', stage => {
  clean()
  const el = html(stage, '<button id="i3">page</button>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  let clicks = 0
  el.addEventListener('click', () => clicks++)
  const panel = devtools.open()
  try {
    panel.startPicking()
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true, cancelable: true }))
    eq(clicks, 0)
    ok(panel.root.textContent.includes('#i3'), 'the inspector shows the picked element')
    ok(panel.root.querySelector('.hl:not([hidden])'), 'the picked element is outlined')
    el.click()
    eq(clicks, 1, 'the next click is the page’s again')
    panel.startPicking()
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    el.click()
    eq(clicks, 2, 'Escape cancels picking')
  } finally { devtools.close(); tw.kill() }
})

test('inspector: tweak changes duration and copy prints it', stage => {
  clean()
  const el = html(stage, '<div id="i4"></div>')
  const tw = tweenTo(el, { x: 10, duration: 0.5, easing: 'out3' })
  const panel = devtools.open()
  try {
    const e = tweensOf(el)[0]
    panel.pick(el)
    panel.tweak(e, { duration: 1.2, delay: 0.1 })
    eq(tw.duration, 1.2)
    const code = panel.copy(e)
    ok(code.includes('duration: 1.2'), code)
    ok(code.includes('delay: 0.1'), code)
    ok(code.startsWith("tweenTo('#i4', { x: 10"), code)
    ok(code.includes('// selector guessed by devtools'), code)
    ok(panel.root.querySelector('svg path.curve'), 'the easing curve is drawn')
    ok(panel.root.querySelector('a[href="https://mugitu.js.org/tools/easing"]'), 'links the easing editor')
  } finally { devtools.close(); tw.kill() }
})

test('inspector: tweak leaves later children in place', stage => {
  clean()
  stage.innerHTML = '<p class="c"></p><p class="c"></p>'
  const [a, b] = stage.querySelectorAll('p')
  const s = sequence()
  s.tweenTo(a, { x: 10, duration: 1 }).label('next').tweenTo(b, { y: 10, duration: 1 })
  const second = s.children[1], before = second._start
  const panel = devtools.open()
  try {
    const e = tweensOf(a)[0]
    panel.tweak(e, { duration: 2 })
    eq(second._start, before)
    eq(s.duration, 2, 'the sequence grows to hold it')
    const code = panel.copy(tweensOf(b)[0])
    ok(code.startsWith(".tweenTo('p.c:nth-child(2)', { y: 10"), code)
    ok(code.includes("}, 'next')"), code)
  } finally { devtools.close(); s.kill() }
})

test('inspector: live values follow the tween with no layout read, and a still inspector writes nothing', stage => {
  clean()
  const el = html(stage, '<div id="i5"></div>')
  const tw = tweenTo(el, { x: 100, duration: 1, easing: 'linear' })
  const panel = devtools.open()
  watchLayout(true)
  try {
    panel.pick(el)
    run(0.5)
    let reads = 0
    for (let i = 0; i < 10; i++) { run(1 / 60); const r = devtools.frame().layoutReads; reads += r.read + r.update + r.render }
    eq(reads, 0)
    const now = panel.root.querySelector('.vals span:not(.k) span')
    ok(Math.abs(parseFloat(now.textContent) - 100 * tw.progress) < 3, now.textContent + ' at ' + tw.progress)
    tw.pause()
    run(0.1)
    const seen = []
    const mo = new MutationObserver(m => seen.push(...m))
    mo.observe(panel.root, { subtree: true, childList: true, attributes: true, characterData: true })
    run(0.5)
    seen.push(...mo.takeRecords()); mo.disconnect()
    const rest = seen.filter(m => !(m.target.closest ? m.target : m.target.parentElement).closest('.fps'))
    eq(rest.length, 0, rest.map(m => m.type + ' ' + (m.target.className || m.target.nodeName) + ' ' + (m.attributeName || '')).join(', '))
  } finally { watchLayout(false); devtools.close(); tw.kill() }
})

test('inspector: the Copied label resets safely after the view changed', async stage => {
  clean()
  const el = html(stage, '<div id="i6"></div><div id="i7"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  const panel = devtools.open()
  const errors = []
  const onErr = e => errors.push(e.message)
  window.addEventListener('error', onErr)
  try {
    panel.pick(el)
    panel.copy(tweensOf(el)[0])
    eq(panel.root.querySelector('.copy').textContent, 'Copied')
    panel.pick(stage.querySelector('#i7')) // no tweens: a view without a Copy button
    await new Promise(r => setTimeout(r, 1300))
    eq(errors.length, 0, errors.join(', '))
  } finally { window.removeEventListener('error', onErr); devtools.close(); tw.kill() }
})

test('inspector: copied code holds only what the user wrote, plus tweaks', stage => {
  clean()
  const el = html(stage, '<div id="i8"></div>')
  const tw = tweenTo(el, { x: 10, data: document.body })
  const panel = devtools.open()
  try {
    const e = tweensOf(el)[0]
    eq(panel.copy(e), "tweenTo('#i8', { x: 10 }) // selector guessed by devtools")
    panel.tweak(e, { duration: 1.2 })
    eq(panel.copy(e), "tweenTo('#i8', { x: 10, duration: 1.2 }) // selector guessed by devtools")
  } finally { devtools.close(); tw.kill() }
  const s = sequence({ defaults: { duration: 2, easing: 'in2' } })
  s.tweenTo(el, { y: 5, easing: 'out3' })
  const panel2 = devtools.open()
  try { eq(panel2.copy(tweensOf(el)[0]), ".tweenTo('#i8', { y: 5, easing: 'out3' }, 0) // selector guessed by devtools") }
  finally { devtools.close(); s.kill() }
})

test('inspector: a tween on several elements copies a selector for all of them', stage => {
  clean()
  stage.innerHTML = '<p class="card a"></p><p class="card b"></p><p class="card"></p><i class="x"></i><i class="x"></i><i class="x"></i>'
  const cards = stage.querySelectorAll('.card'), xs = stage.querySelectorAll('.x')
  const t1 = tweenTo(cards, { x: 10 }), t2 = tweenTo([xs[0], xs[2]], { x: 10 })
  const panel = devtools.open()
  try {
    ok(panel.copy(tweensOf(cards[1])[0]).startsWith("tweenTo('.card', { x: 10 })"), panel.copy(tweensOf(cards[1])[0]))
    panel.pick(xs[2])
    const code = panel.copy(tweensOf(xs[2])[0])
    eq(code, "tweenTo('i.x:nth-child(6)', { x: 10 }) // selector guessed by devtools: matches 1 of 2 targets")
  } finally { devtools.close(); t1.kill(); t2.kill() }
})

test('inspector: the curve dot of a lag tween follows the picked target', stage => {
  clean()
  stage.innerHTML = '<div id="l1"></div><div id="l2"></div>'
  const tw = tweenTo(['#l1', '#l2'], { x: 100, duration: 1, lag: 0.5, easing: 'linear' })
  const panel = devtools.open()
  try {
    panel.pick(stage.querySelector('#l2'))
    run(0.75)
    near(+panel.root.querySelector('circle').getAttribute('cx'), 10 + 180 * 0.25, 1)
  } finally { devtools.close(); tw.kill() }
})

test('inspector: a killed tween leaves the view, a new one joins it', stage => {
  clean()
  const el = html(stage, '<div id="i9"></div>')
  const tw = tweenTo(el, { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.pick(el)
    eq(panel.root.querySelectorAll('.tws button').length, 1)
    tw.kill()
    run(0.3)
    eq(panel.root.querySelectorAll('.tws button').length, 0)
    ok(!panel.root.querySelector('.copy'), 'no code for a killed tween')
    const tw2 = tweenTo(el, { y: 10, duration: 1 })
    run(0.3)
    eq(panel.root.querySelectorAll('.tws button').length, 1)
    ok(panel.root.querySelector('.code').textContent.includes('y: 10'))
    tw2.kill()
  } finally { devtools.close(); tw.kill() }
  const s = sequence()
  s.tweenTo(el, { x: 10, duration: 1 })
  const p2 = devtools.open()
  try {
    p2.root.querySelector('.bar').click() // from the timeline
    ok(p2.root.querySelector('.copy'))
    s.kill()
    run(0.3)
    ok(p2.root.textContent.includes('Nothing picked'), 'empty once its sequence is killed')
  } finally { devtools.close(); s.kill() }
})

// ---- frame, scroll and warnings tabs; reduced motion ----
import { scrollZone } from '/src/scroll.js'
import { responsive } from '/src/index.js'
import { optionHandler } from '/src/plugins.js'
import { frame as nextFrame } from './ref.js'

const cleanZones = () => { for (const z of devtools.zones()) z.kill() }
const ZONE_PAGE = '<div style="height:1000px"></div><div id="z1" style="height:400px"></div><div style="height:2000px"></div>'
// 800×600 viewport: #z1 starts at 1000, so 'top bottom' → 400 and 'bottom top' → 1400

test('scroll tab: lists a zone with its progress', async stage => {
  clean(); cleanZones()
  html(stage, ZONE_PAGE)
  window.scrollTo(0, 0); await nextFrame(); engine.tick(1 / 60)
  const z = scrollZone({ el: '#z1', from: 'top bottom', to: 'bottom top' })
  try {
    eq(devtools.zones().length, 1)
    eq(devtools.zones()[0], z)
    window.scrollTo(0, 700); await nextFrame(); engine.tick(1 / 60)
    near(devtools.zones()[0].progress, 0.3, 0.02)
    const panel = devtools.open()
    panel.tab('scroll')
    const row = panel.root.querySelector('.zrow')
    ok(row, 'a row per zone')
    ok(row.textContent.includes('#z1'), row.textContent)
    ok(row.textContent.includes('top bottom → bottom top'), row.textContent)
    ok(row.textContent.includes('active · 0.30 · down'), row.textContent)
    near(parseFloat(row.querySelector('.track i').style.width), 30, 1)
    window.scrollTo(0, 1600); await nextFrame(); engine.tick(1 / 60); engine.tick(1 / 60)
    ok(row.textContent.includes('done'), row.textContent)
    near(parseFloat(row.querySelector('.track i').style.width), 100, 0.5)
  } finally { devtools.close(); z.kill(); window.scrollTo(0, 0) }
  eq(devtools.zones().length, 0, 'a killed zone leaves the list')
})

test('scroll tab: a sequence zone, snap points, and a still tab writes nothing', async stage => {
  clean(); cleanZones()
  html(stage, ZONE_PAGE)
  window.scrollTo(0, 0); await nextFrame(); engine.tick(1 / 60)
  await import('/src/snap.js')
  const s = sequence({ scroll: { el: '#z1', attached: true, to: '+=500', snap: 0.25 } })
  s.tweenTo('#z1', { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    const zs = devtools.zones()
    eq(zs.length, 1)
    eq(zs[0], s.zone)
    eq(devtools.list().find(e => e.anim === s).zone, s.zone)
    panel.tab('scroll')
    const row = panel.root.querySelector('.zrow')
    ok(row.textContent.includes('top bottom → +=500'), row.textContent)
    ok(row.textContent.includes('waiting'), row.textContent)
    eq(row.querySelectorAll('.track b').length, 5, 'snap 0.25: five points')
    run(0.5)
    for (const t of ['scroll', 'warnings']) {
      panel.tab(t); run(0.3)
      const seen = []
      const mo = new MutationObserver(m => seen.push(...m))
      mo.observe(panel.root, { subtree: true, childList: true, attributes: true, characterData: true })
      run(0.5)
      seen.push(...mo.takeRecords()); mo.disconnect()
      const rest = seen.filter(m => !(m.target.closest ? m.target : m.target.parentElement).closest('.fps'))
      eq(rest.length, 0, t + ': ' + rest.map(m => m.type + ' ' + (m.target.className || m.target.nodeName) + ' ' + (m.attributeName || '')).join(', '))
    }
  } finally { devtools.close(); s.kill() }
})

test('scroll tab: to end scrolls to the zone end, to start to its start', async stage => {
  clean(); cleanZones()
  html(stage, ZONE_PAGE)
  window.scrollTo(0, 0); await nextFrame(); engine.tick(1 / 60)
  const z = scrollZone({ el: '#z1', from: 'top bottom', to: 'bottom top' })
  const panel = devtools.open()
  try {
    panel.tab('scroll')
    const [start, end] = [...panel.root.querySelectorAll('.zrow button')]
    eq(end.textContent, 'to end')
    end.click(); run(1)
    near(scrollY, z.end, 1)
    start.click(); run(1)
    near(scrollY, z.start, 1)
    ok(!devtools.list().length, 'the panel\'s scroll tween is not listed')
  } finally { devtools.close(); z.kill(); window.scrollTo(0, 0) }
})

test('scroll tab: markers need mugitu/markers, and close takes them away', async stage => {
  clean(); cleanZones()
  html(stage, ZONE_PAGE)
  const z = scrollZone({ el: '#z1' })
  try {
    if (!optionHandler('markers')) {
      const panel = devtools.open()
      panel.tab('scroll')
      const mk = panel.root.querySelector('.zrow .mk')
      eq(mk.textContent, "import 'mugitu/markers'")
      eq(mk.disabled, true)
      devtools.close()
    }
    await import('/src/markers.js')
    const panel = devtools.open()
    panel.tab('scroll')
    const mk = panel.root.querySelector('.zrow .mk')
    eq(mk.textContent, 'markers')
    eq(mk.getAttribute('aria-pressed'), 'false')
    mk.click()
    eq(mk.getAttribute('aria-pressed'), 'true')
    eq(document.querySelectorAll('[data-mugitu-marker]').length, 4)
    devtools.close()
    eq(document.querySelectorAll('[data-mugitu-marker]').length, 0, 'close removes the markers it drew')
    ok(!z.vars.markers)
  } finally { devtools.close(); z.revert() }
})

test('frame tab: layout getters are wrapped only while shown', stage => {
  clean()
  const get = () => Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetTop').get
  const original = get()
  const panel = devtools.open()
  try {
    eq(get(), original, 'not wrapped on the timeline')
    panel.tab('frame')
    ok(get() !== original, 'wrapped on the frame tab')
    panel.tab('timeline')
    eq(get(), original, 'restored when another tab is shown')
    panel.tab('frame')
  } finally { devtools.close() }
  eq(get(), original, 'restored on close')
})

test('frame tab: 120 bars, phases, and the last forced read with its place', stage => {
  clean()
  const el = html(stage, '<div id="f1"></div>')
  const tw = tweenTo(el, { x: 10, duration: 2, onUpdate: () => el.offsetTop })
  const panel = devtools.open()
  try {
    panel.tab('frame')
    run(0.5)
    eq(panel.root.querySelectorAll('.chart span').length, 120)
    eq(panel.root.querySelectorAll('.ph').length, 5)
    const txt = panel.root.textContent
    ok(txt.includes('budget 16.6 ms'), txt)
    ok(/Layout forced in update: offsetTop/.test(txt), txt)
    ok(/devtools\.test\.js:\d+/.test(panel.root.querySelector('.forced').textContent), panel.root.querySelector('.forced').textContent)
    ok([...panel.root.querySelectorAll('.chart span')].some(s => s.style.background.includes('224, 43, 209') || s.style.background === '#e02bd1'), 'a forced frame is magenta')
  } finally { devtools.close(); tw.kill() }
})

test('warnings tab: a row per warning, and the count on the tab and in the top bar', stage => {
  clean()
  const tw = tweenTo('.no-such-thing', { x: 10, duration: 1 })
  const panel = devtools.open()
  try {
    panel.tab('warnings')
    const row = panel.root.querySelector('.warn')
    ok(row && row.textContent.includes('got no elements'), panel.root.textContent)
    ok(/devtools\.test\.js:\d+/.test(row.querySelector('.where').textContent))
    ok(panel.root.querySelector('.wcount').textContent.startsWith('1 warning'))
    ok(panel.root.querySelector('[role=tab]:last-child').textContent.includes('1'))
    ok(panel.root.textContent.includes("CSS @media can't be simulated from the page: use your browser's rendering settings."))
  } finally { devtools.close(); tw.kill() }
})

test('reduced motion: responsive() re-runs with reduce', stage => {
  const real = matchMedia('(prefers-reduced-motion: reduce)').matches
  const seen = []
  const r = responsive({ conditions: { rm: '(prefers-reduced-motion: reduce)', any: '(min-width: 0px)' } }, c => { seen.push(c.rm) })
  try {
    eq(seen[seen.length - 1], real)
    const panel = devtools.open()
    panel.tab('warnings')
    const box = panel.root.querySelector('.rm input')
    eq(box.checked, false)
    box.click()
    eq(devtools.reducedMotion(), true)
    eq(seen[seen.length - 1], true)
    eq(matchMedia('(prefers-reduced-motion: reduce)').matches, true)
    eq(matchMedia('(prefers-reduced-motion: no-preference)').matches, false)
    devtools.close()
    eq(seen[seen.length - 1], real, 'close gives the real value back')
    eq(devtools.reducedMotion(), false)
    eq(matchMedia('(prefers-reduced-motion: reduce)').matches, real)
  } finally { devtools.close(); devtools.reducedMotion(false); r.revert() }
})

test('frame tab: phase bars are scaled to the 16.6 ms budget', stage => {
  clean()
  const panel = devtools.open()
  try {
    panel.tab('frame')
    run(0.5)
    const width = k => parseFloat([...panel.root.querySelectorAll('.ph')].find(r => r.firstChild.textContent === k).querySelector('.pbar i').style.width)
    for (const r of panel.root.querySelectorAll('.ph .pbar i')) ok(parseFloat(r.style.width) < 5, 'a near-empty frame: ' + r.style.width)
    const off = engine.add(() => { const t = performance.now(); while (performance.now() - t < 8); }, 'update')
    run(0.25)
    off()
    const w = width('update')
    ok(w > 35 && w < 75, 'an 8 ms update is about half the budget: ' + w)
  } finally { devtools.close() }
})

test('panel: the layout counter says — while layout reads are not watched', () => {
  clean()
  const panel = devtools.open()
  try {
    eq(panel.root.querySelector('.lay').textContent, '— layouts')
    panel.tab('frame'); run(0.3)
    ok(/^\d+ layouts?$/.test(panel.root.querySelector('.lay').textContent), panel.root.querySelector('.lay').textContent)
    panel.tab('timeline'); run(0.3)
    eq(panel.root.querySelector('.lay').textContent, '— layouts')
  } finally { devtools.close() }
})

test('reduced motion: a second copy of devtools does not wrap matchMedia again, and drives the same switch', async () => {
  const before = window.matchMedia
  const { reducedMotion: r2 } = await late('media-guard')
  eq(window.matchMedia, before, 'matchMedia wrapped once')
  const real = matchMedia('(prefers-reduced-motion: reduce)').matches
  try {
    r2(true)
    eq(matchMedia('(prefers-reduced-motion: reduce)').matches, true)
    eq(devtools.reducedMotion(), true)
  } finally { r2(false) }
  eq(matchMedia('(prefers-reduced-motion: reduce)').matches, real)
})

// ---- final review fixes ----
// a page of its own (its own module map: nothing this page imported is loaded there); load(path) imports in it
async function sandbox(stage) {
  const f = document.createElement('iframe')
  f.style.cssText = 'width:800px;height:600px;border:0'
  await new Promise(r => { f.onload = r; f.srcdoc = '<!doctype html><html><body style="margin:0"><div id="z" style="height:400px;margin-top:1000px"></div><div style="height:2000px"></div></body></html>'; stage.append(f) })
  const w = f.contentWindow
  return { w, load: path => w.eval('import(' + JSON.stringify(path) + ')') }
}

test('circular data: the inspector shows it, copy prints a comment, and the page keeps moving', stage => {
  clean()
  stage.innerHTML = '<div id="c1"></div><div id="c2"></div>'
  const o = { n: 1 }; o.self = o
  const tw = tweenTo('#c1', { x: 10, duration: 2, data: o })
  const other = tweenTo('#c2', { x: 100, duration: 2, easing: 'linear' })
  const panel = devtools.open()
  try {
    panel.pick(stage.querySelector('#c1'))
    run(0.5)
    near(other.progress, 0.25, 0.02)
    const code = panel.copy(tweensOf(stage.querySelector('#c1'))[0])
    ok(code.includes('data: { n: 1, self: /* circular */ }'), code)
    ok(panel.root.querySelector('.code').textContent.includes('/* circular */'))
  } finally { devtools.close(); tw.kill(); other.kill() }
})

test('a throw inside the panel is said once and does not stop the page', stage => {
  clean()
  const el = html(stage, '<div id="c3"></div>')
  const other = tweenTo(el, { x: 100, duration: 2, easing: 'linear' })
  const warnings = devtools.warnings, error = console.error
  let said = 0
  const panel = devtools.open()
  try {
    console.error = () => { said++ }
    devtools.warnings = () => { throw new Error('boom') }
    run(1)
    near(other.progress, 0.5, 0.02)
    eq(said, 1, 'said once')
    devtools.warnings = warnings
    run(0.3)
    ok(panel.root.querySelector('.wcount'), 'the panel is still there')
  } finally { devtools.warnings = warnings; console.error = error; devtools.close(); other.kill() }
})

test('devtools does not turn the scroll option on; zones still list once mugitu/scroll is imported', async stage => {
  const sb = await sandbox(stage)
  const { devtools: d } = await sb.load('/src/devtools.js')
  const { optionHandler: oh } = await sb.load('/src/plugins.js')
  eq(typeof oh('scroll'), 'undefined', 'scroll is not registered by devtools')
  const { scrollZone } = await sb.load('/src/scroll.js')
  const { scope: sc2 } = await sb.load('/src/index.js')
  ok(oh('scroll'), 'registered by mugitu/scroll')
  // the first zone is made inside a scope: found through the scope
  const s = sc2(() => scrollZone({ el: '#z' }))
  eq(d.zones().length, 1)
  const z2 = scrollZone({ el: '#z', from: 'top top' })
  eq(d.zones().length, 2)
  eq(d.zones()[1], z2)
  z2.kill()
  eq(d.zones().length, 1, 'a killed zone leaves')
  s.revert()
  eq(d.zones().length, 0)
  d.close()
})

test('warnings: a mistake made at page load stays until close', stage => {
  clean()
  const tw = tweenTo('.missing-at-load', { x: 10, duration: 0.5 })
  run(3) // the page runs a while before the panel opens
  const panel = devtools.open()
  try {
    eq(devtools.list().length, 0, 'the finished tween left the list')
    ok(has('empty'), 'still warned when opened')
    panel.tab('warnings')
    ok(panel.root.textContent.includes('tweenTo got no elements'))
    run(3)
    ok(has('empty'), 'still warned 3 s after opening')
    ok(/devtools\.test\.js:\d+/.test(devtools.warnings().find(w => w.kind === 'empty').where))
  } finally { devtools.close(); tw.kill() }
  ok(!has('empty'), 'close forgets it')
})

test('warnings: a layout prop of a finished tween stays too', stage => {
  clean()
  const el = html(stage, '<div id="lp"></div>')
  tweenTo(el, { width: 50, duration: 0.2 })
  run(3)
  ok(devtools.warnings().some(w => w.title === 'Animating width on #lp'))
  devtools.close()
})

test('registry: a finished tween leaves 2 s after it finished, even if nobody looked', stage => {
  clean()
  const el = html(stage, '<div></div>')
  tweenTo(el, { x: 10, duration: 0.5 })
  run(0.5 + 2.1) // no list() in between
  eq(devtools.list().length, 0)
  const tw = tweenTo(el, { x: 0, duration: 0.5 })
  run(1)
  eq(devtools.list().length, 1, 'shown for 2 s after it finished')
  run(1.6)
  eq(devtools.list().length, 0)
  tw.kill()
})

test('registry: past the cap, finished roots are dropped', () => {
  clean()
  const old = []
  for (let i = 0; i < 300; i++) old.push(tweenTo({ v: 0 }, { v: 1, duration: 0.1 }))
  run(2.5)
  const fresh = []
  for (let i = 0; i < 600; i++) fresh.push(tweenTo({ v: 0 }, { v: 1, duration: 5 }))
  eq(_size(), 600, 'the 300 finished ones were dropped')
  for (const t of fresh) t.kill()
})

test('open() inside a scope: reverting the scope does not take the panel apart', stage => {
  clean()
  const el = html(stage, '<div id="sc1"></div>')
  let panel
  const s = scope(() => { panel = devtools.open() })
  try {
    s.revert()
    const tw = tweenTo(el, { x: 10, duration: 1 })
    run(0.3)
    ok(panel.root.querySelector('select').textContent.includes('#sc1'), 'the panel still syncs')
    tw.kill()
  } finally { devtools.close() }
})

test('the panel comes in with the browser\'s animation, not the engine\'s', () => {
  clean()
  engine.timeScale = 0
  const panel = devtools.open()
  try {
    eq(devtools.list().length, 0)
    const shell = panel.root.querySelector('.panel')
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    if (!still) {
      const [a] = shell.getAnimations()
      ok(a, 'a Web Animation')
      a.finish()
    }
    eq(getComputedStyle(shell).opacity, '1')
  } finally { devtools.close(); engine.timeScale = 1 }
})

test('open() before the DOM is ready waits for it, with the meter off', () => {
  clean()
  const add = engine.add
  Object.defineProperty(document, 'readyState', { value: 'loading', configurable: true })
  try {
    eq(devtools.open(), null)
    eq(devtools.isOpen, false)
    eq(engine.add, add, 'the meter is not on')
  } finally { delete document.readyState }
  document.dispatchEvent(new Event('DOMContentLoaded'))
  try { eq(devtools.isOpen, true) } finally { devtools.close() }
  // and close() before then cancels it
  Object.defineProperty(document, 'readyState', { value: 'loading', configurable: true })
  try { devtools.open(); devtools.close() } finally { delete document.readyState }
  document.dispatchEvent(new Event('DOMContentLoaded'))
  eq(devtools.isOpen, false)
})

test('import opens the panel, unless it was closed by hand in this tab session', async stage => {
  sessionStorage.removeItem('mugitu-devtools-closed')
  try {
    const a = await sandbox(stage)
    const { devtools: d } = await a.load('/src/devtools.js')
    eq(d.isOpen, true, 'opened on import')
    a.w.document.querySelector('[data-mugitu-devtools]').shadowRoot.querySelector('.close').click()
    eq(d.isOpen, false)
    eq(sessionStorage.getItem('mugitu-devtools-closed'), '1')
    const b = await sandbox(stage)
    const { devtools: d2 } = await b.load('/src/devtools.js')
    eq(d2.isOpen, false, 'stays closed in this session')
    d2.open()
    eq(sessionStorage.getItem('mugitu-devtools-closed'), null, 'open() clears it')
    d2.close()
    eq(sessionStorage.getItem('mugitu-devtools-closed'), null, 'closing from code does not set it')
    const c = await sandbox(stage)
    const { devtools: d3 } = await c.load('/src/devtools.js')
    eq(d3.isOpen, true)
    d3.close()
  } finally { sessionStorage.removeItem('mugitu-devtools-closed') }
})

test('warnings: a mistake repeated on every hover is one warning, and a new one still shows', stage => {
  clean()
  const el = html(stage, '<div id="hv"></div>')
  const hover = () => tweenTo(el, { width: 40 + Math.random(), duration: 0.1 })
  for (let i = 0; i < 300; i++) hover()
  run(0.3)
  const lp = devtools.warnings().filter(w => w.kind === 'layoutProp')
  eq(lp.length, 1)
  eq(lp[0].count, 300)
  const tw = tweenTo('.missing-after-hovers', { x: 1 })
  ok(has('empty'), 'a new mistake is still recorded')
  devtools.close()
  tw.kill()
})

test('warnings: past 200 different mistakes the oldest goes, so a new one still shows', stage => {
  clean()
  stage.innerHTML = Array.from({ length: 250 }, (_, i) => `<i id="m${i}"></i>`).join('')
  const tws = [...stage.children].map(el => tweenTo(el, { height: 5, duration: 0.1 }))
  const lp = () => devtools.warnings().filter(w => w.kind === 'layoutProp')
  eq(lp().length, 200)
  ok(!lp().some(w => w.title === 'Animating height on #m0'), 'the oldest left')
  ok(lp().some(w => w.title === 'Animating height on #m249'))
  const tw = tweenTo('.missing-after-cap', { x: 1 })
  ok(has('empty'))
  devtools.close()
  tw.kill(); for (const t of tws) t.kill()
})
