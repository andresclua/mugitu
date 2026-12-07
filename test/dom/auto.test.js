import { test, ok, eq } from './assert.js'
import { engine, read } from '/src/index.js'
import { physics } from '/src/world.js'
import { auto, parse } from '/src/auto.js'

const run = s => { for (let i = 0; i < Math.round(s * 60); i++) engine.tick(1 / 60) }
const body = (W, el) => W && W.bodies.find(b => b.el === el)
const ST = 'position:relative;width:400px;height:600px'
const box = (cls, css, attrs = '') => `<div class="${cls}" ${attrs} style="position:absolute;${css}"></div>`
const pe = (el, type, x, y) => el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, pointerType: 'mouse', button: 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x, clientY: y }))

test('auto: parse reads numbers, booleans, dotted paths and spaces', async () => {
  eq(JSON.stringify(parse(' gravity.y : 0 ; bounce:0.9; rotate: false;grab:true; anchor: 50% 0 ')), JSON.stringify({ gravity: { y: 0 }, bounce: 0.9, rotate: false, grab: true, anchor: '50% 0' }))
  eq(JSON.stringify(parse('')), '{}')
})

test('auto: a data-world with data-body, data-static and data-sensor', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world="bounce: 0.1">${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}${box('shelf', 'left:0;top:300px;width:200px;height:10px', 'data-static')}${box('cup', 'left:200px;top:500px;width:200px;height:100px', 'data-sensor')}${box('b', 'left:280px;top:40px;width:30px;height:30px', 'data-body')}</div>`
  const st = stage.firstChild, [a, shelf, cup, c] = st.children
  const [W] = auto.scan(stage)
  eq(physics.get(st), W, 'physics.get gives the world'); eq(W.bounce, 0.1, 'options from the attribute')
  run(2)
  ok(Math.abs(body(W, a).y - 285) < 3, `rests on the shelf: ${body(W, a).y}`)
  eq(cup.dataset.count, '1', 'the sensor counts')
  auto.revert(stage)
})

test('auto: data-bodies splits the text and drops the pieces', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world><h1 data-bodies="words" style="margin:0;font:20px sans-serif">Layout is the world</h1></div>`
  const st = stage.firstChild, h = st.firstChild, [W] = auto.scan(stage)
  eq(W.bodies.filter(b => !b.static).length, 4, 'four words'); run(1)
  ok(+read(h.querySelector('div,span'), 'y') > 100, 'they fell')
  auto.revert(stage); eq(h.textContent, 'Layout is the world'); ok(!h.querySelector('div,span'), 'the split is reverted')
})

test('auto: data-drop click and enter wait for their moment', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world>${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body data-drop="click"')}</div><div style="height:2000px"></div><div style="${ST}" data-world>${box('b', 'left:50px;top:40px;width:30px;height:30px', 'data-body data-drop="enter"')}</div>`
  const [s1, , s2] = stage.children, a = s1.firstChild, b = s2.firstChild, [W1, W2] = auto.scan(stage)
  run(0.2); ok(!body(W1, a), 'click: not yet'); a.click(); run(0.2); ok(body(W1, a), 'click: dropped')
  ok(!body(W2, b), 'enter: not yet')
  s2.scrollIntoView(); await new Promise(r => setTimeout(r, 100)); run(0.1); ok(body(W2, b), 'enter: dropped')
  auto.revert(stage); scrollTo(0, 0)
  // reverted before it enters: no late drop
  const [, W3] = auto.scan(stage), b2 = stage.children[2].firstChild
  auto.revert(stage); s2.scrollIntoView(); await new Promise(r => setTimeout(r, 100)); run(0.1)
  ok(!body(W3, b2), 'no drop after revert'); scrollTo(0, 0)
})

test('auto: data-link hangs a body from a stage point', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world>${box('s', 'left:185px;top:100px;width:30px;height:30px', 'data-link="anchor: 50% 0; length: 150; rigid: true"')}</div>`
  const st = stage.firstChild, s = st.firstChild, [W] = auto.scan(stage)
  run(2); const b = body(W, s)
  ok(b && Math.abs(Math.hypot(b.x - 200, b.y) - 150) < 2, `hangs 150 px from (50%, 0): ${b && Math.hypot(b.x - 200, b.y)}`)
  auto.revert(stage)
})

test('auto: data-home and data-push buttons', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world="gravity.y: 0; air: 0">${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}<button data-push="target: .a; x: 400; y: 0">p</button><button data-home=".a">h</button></div>`
  const st = stage.firstChild, [a, push, home] = st.children, [W] = auto.scan(stage)
  run(0.1); push.click(); ok(Math.abs(body(W, a).vx - 400) < 1e-6, `pushed: ${body(W, a).vx}`)
  run(0.3); home.click(); run(2)
  ok(!body(W, a) && Math.abs(+read(a, 'x')) < 0.5, `home: ${read(a, 'x')}`)
  auto.revert(stage)
})

test('auto: data-grab grabs only those bodies', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world>${box('a', 'left:50px;top:540px;width:60px;height:60px', 'data-body data-grab')}${box('b', 'left:250px;top:540px;width:60px;height:60px', 'data-body')}</div>`
  const st = stage.firstChild, [a, c] = st.children, [W] = auto.scan(stage)
  run(1)
  for (const [el, should] of [[a, true], [c, false]]) {
    const r = el.getBoundingClientRect(), x = r.left + 30, y = r.top + 30
    pe(el, 'pointerdown', x, y); for (let i = 1; i <= 20; i++) { pe(el, 'pointermove', x, y - i * 10); engine.tick(1 / 60) }
    eq(body(W, el).y < 450, should, `${el.className} lifted: ${body(W, el).y}`); pe(el, 'pointerup', x, y - 200); run(1)
  }
  auto.revert(stage)
})

test('auto: scan twice is one world; revert then scan starts clean', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world>${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}<button data-push="target: .a; y: -500">p</button></div>`
  const st = stage.firstChild, [a, push] = st.children
  const [W] = auto.scan(stage), [W2] = auto.scan(stage)
  eq(W2, W, 'the same world'); eq(W.bodies.filter(b => b.el === a).length, 1, 'one body')
  run(1); const v = body(W, a).vy; push.click(); ok(Math.abs(body(W, a).vy - (v - 500)) < 1e-6, 'one push per click')
  auto.revert(stage); ok(!physics.get(st), 'gone'); const y = read(a, 'y'); run(0.3); eq(read(a, 'y'), y, 'stopped')
  const [W3] = auto.scan(stage); ok(W3 && W3 !== W, 'a new world'); run(0.5); ok(body(W3, a), 'with its body')
  push.click(); auto.revert(stage)
})

test('auto: data-reveal fades an element in when it enters, once', async stage => {
  stage.innerHTML = `<div style="height:1500px"></div><p data-reveal="y: 30; duration: 0.5">hi</p><div style="height:1500px"></div>`
  const p = stage.children[1]
  auto.scan(stage); run(0.1)
  eq(getComputedStyle(p).opacity, '0', 'hidden below the fold'); eq(+read(p, 'y'), 30, 'from y 30')
  p.scrollIntoView(); await new Promise(r => setTimeout(r, 50)); run(1)
  eq(getComputedStyle(p).opacity, '1', 'shown'); eq(+read(p, 'y'), 0, 'in place')
  auto.scan(stage); scrollTo(0, 0); await new Promise(r => setTimeout(r, 50)); run(1)
  eq(getComputedStyle(p).opacity, '1', 'once: stays, and a second scan adds nothing'); auto.revert(stage)
})

test('auto: imported after load it scans once', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world>${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}</div>`
  const st = stage.firstChild, mod = await import('/src/auto.js?late')
  const W = physics.get(st)
  ok(W, 'the late import scanned the page'); eq(W.bodies.filter(b => b.el === st.firstChild).length, 1, 'once')
  mod.auto.revert(stage)
})

test('auto: an attribute cannot write to Object.prototype', async stage => {
  parse('__proto__.polluted: 1; constructor.prototype.polluted2: 1; prototype.x: 1')
  stage.innerHTML = `<div style="${ST}" data-world="__proto__.polluted3: 1"></div>`
  auto.scan(stage)
  ok(({}).polluted === undefined && ({}).polluted2 === undefined && ({}).polluted3 === undefined, 'Object.prototype untouched')
  auto.revert(stage)
})

test('auto: data-home on a data-bodies element brings its pieces back', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world><h1 data-bodies="words" style="margin:0;font:20px sans-serif">Layout is the world</h1><button data-home="h1">h</button></div>`
  const st = stage.firstChild, [h, btn] = st.children, [W] = auto.scan(stage)
  run(1.5); btn.click(); run(3)
  const ws = [...h.querySelectorAll('div,span')].filter(e => e.children.length === 0)
  ok(ws.length && ws.every(w => Math.abs(+read(w, 'y')) < 0.5), `all back: ${ws.map(w => read(w, 'y'))}`)
  eq(W.bodies.filter(b => !b.static).length, 0, 'out of the world'); auto.revert(stage)
})

test('auto: data-grab on a data-bodies element grabs its pieces; other bodies keep touch scrolling', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world><h1 data-bodies="words" data-grab style="margin:0;font:40px sans-serif">Big words</h1>${box('b', 'left:250px;top:40px;width:60px;height:60px', 'data-body')}</div>`
  const st = stage.firstChild, h = st.firstChild, c = st.children[1], [W] = auto.scan(stage)
  run(1)
  const w = W.bodies.find(b => b.el && h.contains(b.el)), r = w.el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2
  pe(w.el, 'pointerdown', x, y); for (let i = 1; i <= 20; i++) { pe(w.el, 'pointermove', x, y - i * 10); engine.tick(1 / 60) }
  ok(w.y < 450, `a word is grabbed: ${w.y}`); pe(w.el, 'pointerup', x, y - 200)
  eq(c.style.touchAction, '', 'a body that cannot be grabbed keeps touch scrolling'); auto.revert(stage)
})

test('auto: a scan reverted by an outer scope can be scanned again', async stage => {
  const { scope } = await import('/src/index.js')
  stage.innerHTML = `<div style="${ST}" data-world>${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}</div>`
  const st = stage.firstChild, sc = scope(() => auto.scan(stage))
  sc.revert(); ok(!physics.get(st), 'gone with the outer scope')
  const [W] = auto.scan(stage); ok(W && physics.get(st) === W, 'a new world'); auto.revert(stage)
})

test('auto: data-reveal takes scroll options from the attribute', async stage => {
  stage.innerHTML = `<div style="height:1500px"></div><p data-reveal="scroll.attached: true; scroll.from: top bottom; scroll.to: +=200; easing: linear" style="margin:0">hi</p><div style="height:1500px"></div>`
  const p = stage.children[1]
  auto.scan(stage); run(0.1)
  scrollTo(0, p.getBoundingClientRect().top + scrollY - innerHeight + 100); await new Promise(r => setTimeout(r, 50)); run(0.1)
  const o = +getComputedStyle(p).opacity
  ok(o > 0.4 && o < 0.6, `scrubbed halfway: ${o}`)
  scrollTo(0, 0); auto.revert(stage)
})

test('auto: pointer options in data-world keep data-grab', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world="pointer.push: 0">${box('a', 'left:50px;top:540px;width:60px;height:60px', 'data-body data-grab')}${box('b', 'left:250px;top:540px;width:60px;height:60px', 'data-body')}</div>`
  const st = stage.firstChild, [a, c] = st.children, [W] = auto.scan(stage)
  run(1)
  for (const [el, should] of [[a, true], [c, false]]) {
    const r = el.getBoundingClientRect(), x = r.left + 30, y = r.top + 30
    pe(el, 'pointerdown', x, y); for (let i = 1; i <= 20; i++) { pe(el, 'pointermove', x, y - i * 10); engine.tick(1 / 60) }
    eq(body(W, el).y < 450, should, `${el.className} lifted: ${body(W, el).y}`); pe(el, 'pointerup', x, y - 200); run(1)
  }
  auto.revert(stage)
})

test('auto: a plain number for gravity is the downward pull', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world="gravity: 500">${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}</div>`
  const [W] = auto.scan(stage)
  eq(JSON.stringify(W.gravity), JSON.stringify({ x: 0, y: 500 }))
  auto.revert(stage)
})

test('auto: an empty data-home brings every body home', async stage => {
  stage.innerHTML = `<div style="${ST}" data-world="gravity.y: 0; air: 0">${box('a', 'left:50px;top:40px;width:30px;height:30px', 'data-body')}<button data-push="target: .a; x: 400; y: 0">p</button><button data-home>h</button></div>`
  const st = stage.firstChild, [a, push, home] = st.children, [W] = auto.scan(stage)
  run(0.1); push.click(); run(0.3); home.click(); run(2)
  ok(!body(W, a) && Math.abs(+read(a, 'x')) < 0.5, `home: ${read(a, 'x')}`)
  auto.revert(stage)
})
