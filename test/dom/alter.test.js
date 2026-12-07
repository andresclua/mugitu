import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { alter } from '/src/alter.js'
import { mapPoint } from '/src/matrix.js'
import { engine, kill, sequence, tweenFromTo } from '/src/index.js'

const r2 = v => Math.round(v * 2) / 2
const near = (a, b, msg, d = 0.5) => ok(Math.abs(a - b) <= d, `${msg}: ${a} vs ${b}`)
// a hidden element measures 0 × 0 at some arbitrary place: just 'hidden'
const box = (el, root) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); return !a.width && !a.height ? 'hidden' : [a.left - b.left, a.top - b.top, a.width, a.height].map(r2) }
const turn = el => { const m = new DOMMatrix(getComputedStyle(el).transform); return [Math.atan2(m.b, m.a) * 180 / Math.PI, Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)].map(v => v.toFixed(2)) }

// the same html in two boxes, one animated by mugitu and one by the reference: at each progress the same rect, opacity and turn
// for each pair of elements, and the same style attribute at the end. Returns { m, r } (the two sequences).
// vars may be a function of an api, so on.enter/on.leave make their animation with each library: api.fade(els, from, to)
export async function sameAlter(stage, { html, css = '', targets = '.t', change, vars = {}, at = [0, 0.25, 0.5, 0.75, 1] }) {
  const { Flip, gsap } = await loadRef(), lists = { m: {}, r: {} }
  const mk = (lib, v) => typeof v !== 'function' ? v : v({
    fade: (els, a, b) => lib === 'm' ? tweenFromTo(els, { opacity: [a, b], duration: 0.5, easing: 'out1' }) : gsap.fromTo(els, { opacity: a }, { opacity: b, duration: 0.5, ease: 'power1.out' }),
    note: (k, els) => { lists[lib][k] = els.map(e => e.style.background + (e.isConnected ? '' : '(out)')).join() }
  })
  const vm = mk('m', vars)
  vars = mk('r', vars)
  stage.innerHTML = `<style>.m,.r{position:relative;width:400px;height:300px;overflow:visible}${css}</style><div class="m">${html}</div><div class="r">${html}</div>`
  const M = stage.querySelector('.m'), R = stage.querySelector('.r')
  const { lag, on, easing, ...rest } = vars, refVars = { ...rest }
  if (easing) refVars.ease = { inOut3: 'power3.inOut', linear: 'none', out1: 'power1.out' }[easing]
  if (lag != null) refVars.stagger = lag
  if (on && on.enter) refVars.onEnter = on.enter
  if (on && on.leave) refVars.onLeave = on.leave
  const sm = alter.capture(M.querySelectorAll(targets), { props: vars.props, simple: vars.simple })
  const sr = Flip.getState(R.querySelectorAll(targets), { props: vars.props, simple: vars.simple })
  change(M); change(R)
  const m = alter.from(sm, { ...vm }), r = Flip.from(sr, refVars)
  eq(JSON.stringify(lists.m), JSON.stringify(lists.r), 'on.enter / on.leave lists')
  m.pause(); r.pause()
  const all = root => [...root.querySelectorAll(targets)]
  for (const p of at) {
    m.progress = p; r.progress(p)
    const a = all(M), b = all(R)
    eq(a.length, b.length)
    a.forEach((e, i) => {
      eq(JSON.stringify(box(e, M)), JSON.stringify(box(b[i], R)), `rect of #${i} at ${p}`)
      eq(getComputedStyle(e).opacity, getComputedStyle(b[i]).opacity, `opacity of #${i} at ${p}`)
      eq(JSON.stringify(turn(e)), JSON.stringify(turn(b[i])), `turn of #${i} at ${p}`)
      eq(e.className, b[i].className, `class of #${i} at ${p}`)
      eq(getComputedStyle(e).zIndex, getComputedStyle(b[i]).zIndex, `z-index of #${i} at ${p}`)
    })
  }
  // the reference leaves 'translate: none; rotate: none; scale: none' on an element that had an inline transform (it would undo
  // a class's rotate): not copied, approved difference pending
  const norm = s => { const t = document.createElement('i'); t.setAttribute('style', s || ''); return t.style.cssText.replace(/\s*\b(translate|rotate|scale): none;/g, '').trim() || null }
  all(M).forEach((e, i) => eq(norm(e.getAttribute('style')), norm(all(R)[i].getAttribute('style')), `style of #${i} at the end`))
  return { m, r }
}

const GRID = '<div class="w" style="display:grid;grid-template-columns:repeat(3,50px);gap:10px">' +
  ['red', 'blue', 'green', 'gold'].map(c => `<i class="t" style="display:block;height:40px;background:${c}"></i>`).join('') + '</div>'

test('alter: capture assigns data-alter-id auto-N', stage => {
  stage.innerHTML = GRID + '<i class="t" data-alter-id="mine"></i>'
  const els = [...stage.querySelectorAll('.t')], s = alter.capture(els)
  const ids = els.map(e => e.getAttribute('data-alter-id'))
  eq(ids[4], 'mine')
  ok(ids.slice(0, 4).every(id => /^auto-\d+$/.test(id)), ids.join())
  eq(new Set(ids).size, 5)
  eq(s.elements.length, 5)
  ok(s.idLookup.mine && s.idLookup.mine.element === els[4], 'idLookup')
  // a second capture keeps the ids it gave
  alter.capture(els); eq(els.map(e => e.getAttribute('data-alter-id')).join(), ids.join())
})

test('alter: getProperty reads the captured props like the reference', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = `<style>.k{color:rgb(1, 2, 3)}</style>${GRID}<p class="k t">x</p>`
  const els = [...stage.querySelectorAll('.t')]
  const P = 'backgroundColor,color,opacity,width,height,marginTop,zIndex,transform'
  const s = alter.capture(els, { props: P }), f = Flip.getState(els, { props: P })
  for (const e of els) for (const p of P.split(',')) eq(s.getProperty(e, p), f.getProperty(e, p), p)
})

test('alter: compare sorts changed, unchanged, enter and leave like the reference', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = GRID
  const w = stage.querySelector('.w'), els = [...stage.querySelectorAll('.t')]
  const a = alter.capture(els), fa = Flip.getState(els)
  els[1].style.display = 'none'
  const n = document.createElement('i'); n.className = 't'; n.style.cssText = 'display:block;height:40px'; w.append(n)
  w.style.gridTemplateColumns = 'repeat(2,50px)'
  const now = [...stage.querySelectorAll('.t')]
  const c = a.compare(alter.capture(now)), fc = fa.compare(Flip.getState(now))
  const idx = list => list.map(e => now.indexOf(e)).sort().join()
  for (const k of ['changed', 'unchanged', 'enter', 'leave']) eq(idx(c[k]), idx(fc[k]), k)
})

test('alter: add, update and clear', stage => {
  stage.innerHTML = GRID
  const els = [...stage.querySelectorAll('.t')]
  const a = alter.capture(els.slice(0, 2)), b = alter.capture(els.slice(1))
  eq(a.add(b), a)
  eq(a.elements.length, 4)
  els[0].style.height = '80px'
  a.update()
  eq(a.idLookup[els[0].getAttribute('data-alter-id')].height, 80)
  a.clear()
  eq(a.elements.length, 0)
})

test('matrix: mapPoint through a scaled and rotated parent matches the reference convertCoordinates', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = `<div style="padding:20px"><div id="p" style="transform:scale(.5) rotate(20deg);margin:30px;border:3px solid">
    <i id="a" style="display:block;width:40px;height:30px;margin:7px;transform:rotate(-10deg) translateX(5px)"></i></div>
    <div style="height:60px;overflow:auto"><div style="height:200px"><b id="b" style="display:block;width:10px;height:10px;margin-top:90px;transform:rotate(15deg)"></b></div></div></div>`
  stage.querySelector('[style*="overflow:auto"]').scrollTop = 40
  const a = stage.querySelector('#a'), b = stage.querySelector('#b'), p = stage.querySelector('#p')
  for (const [f, t] of [[a, b], [b, a], [a, p], [p, document.body]])
    for (const pt of [{ x: 0, y: 0 }, { x: 40, y: 30 }, { x: 13, y: -4 }]) {
      const m = mapPoint(f, t, pt), g = Flip.convertCoordinates(f, t, pt)
      near(m.x, g.x, `x ${f.id || f.tagName}→${t.id || t.tagName}`); near(m.y, g.y, `y ${f.id || f.tagName}→${t.id || t.tagName}`)
    }
})

test('matrix: CSS translate, rotate and scale count (the reference ignores them: approved difference pending)', stage => {
  stage.innerHTML = '<div style="padding:30px"><b style="display:block;width:40px;height:20px;translate:10px 5px;rotate:30deg;scale:1.5 .5"></b></div>'
  const b = stage.querySelector('b'), r = b.getBoundingClientRect()
  const pts = [[0, 0], [40, 0], [0, 20], [40, 20]].map(([x, y]) => mapPoint(b, document.body, { x, y }))
  near(Math.min(...pts.map(p => p.x)), r.left + scrollX, 'left'); near(Math.max(...pts.map(p => p.x)), r.right + scrollX, 'right')
  near(Math.min(...pts.map(p => p.y)), r.top + scrollY, 'top'); near(Math.max(...pts.map(p => p.y)), r.bottom + scrollY, 'bottom')
})

const toList = w => { w.querySelector('.w').style.gridTemplateColumns = '80px' }
const SIX = '<div class="w" style="display:grid;grid-template-columns:repeat(3,50px);gap:10px">' +
  [0, 1, 2, 3, 4, 5].map(i => `<i class="t" style="display:block;height:${30 + i * 4}px;background:hsl(${i * 50} 70% 50%)"></i>`).join('') + '</div>'

test('alter.from: a grid becomes a list', stage => sameAlter(stage, { html: SIX, change: toList }))

test('alter.from: scale true animates with scale, not width and height', stage => sameAlter(stage, { html: SIX, change: toList, vars: { scale: true } }))

test('alter.from: an element with its own inline transform and fixed width', stage =>
  sameAlter(stage, { html: GRID.replace('background:blue', 'background:blue;width:30px;transform:rotate(5deg)'), change: toList }))

test('alter.from: a parent scaled and rotated', stage =>
  sameAlter(stage, { html: `<div style="transform:scale(.5) rotate(20deg);margin:40px">${SIX}</div>`, change: toList }))

test('alter.from: the page and a container scrolled between capture and from', stage =>
  sameAlter(stage, { html: `<div class="sc" style="height:120px;overflow:auto"><div style="height:400px;padding-top:60px">${SIX}</div></div>`,
    change: w => { toList(w); w.querySelector('.sc').scrollTop = 50 } }))

test('alter.from: props animates the captured backgroundColor', stage =>
  sameAlter(stage, { html: SIX, change: w => { toList(w); w.querySelectorAll('.t').forEach(t => { t.style.background = 'rgb(10, 200, 30)' }) }, vars: { props: 'backgroundColor' } }))

test('alter.from: lag spreads the starts like the reference stagger', stage =>
  sameAlter(stage, { html: SIX, change: toList, vars: { lag: 0.1, duration: 0.4 }, at: [0, 0.2, 0.4, 0.6, 0.8, 1] }))

test('alter.from: duration and easing like the reference', stage =>
  sameAlter(stage, { html: SIX, change: toList, vars: { duration: 1.2, easing: 'inOut3' } }))

test('alter.from: interrupted midway, a new capture and from continue without a jump', async stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], w = stage.querySelector('.w')
  const a = alter.from(alter.capture(els), { duration: 1 })
  toList(stage)
  const first = alter.from(alter.capture(els), { duration: 1 })
  first.pause(); first.progress = 0.4
  const before = els.map(e => box(e, stage))
  const s2 = alter.capture(els)
  w.style.gridTemplateColumns = 'repeat(2,60px)'
  const second = alter.from(s2, { duration: 1 }); second.pause(); second.progress = 0
  els.forEach((e, i) => eq(JSON.stringify(box(e, stage)), JSON.stringify(before[i]), `#${i} jumps`))
  a.kill(); first.kill(); second.kill()
})

test('alter.from: inline styles come back exact after it ends, after kill and after kill complete', stage => {
  const html = '<div class="w" style="display:grid;grid-template-columns:repeat(3,50px)"><i class="t" style="width:50%;transform:rotate(5deg);display:block;height:20px"></i><i class="t" style="display:block;height:20px"></i></div>'
  for (const how of ['end', 'kill', 'complete']) {
    stage.innerHTML = html
    const els = [...stage.querySelectorAll('.t')], before = els.map(e => e.style.cssText)
    const s = alter.capture(els); toList(stage)
    const q = alter.from(s, { duration: 1 }); q.pause(); q.progress = 0.5
    if (how === 'end') q.progress = 1
    else kill(els, how === 'complete' ? { complete: true } : undefined)
    els.forEach((e, i) => eq(e.style.cssText, before[i], `${how} #${i}`))
  }
})

test('alter.from: returns a sequence you can await and nest', async stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], s = alter.capture(els); toList(stage)
  const q = alter.from(s, { duration: 0.2 })
  const outer = sequence().add(q, 0)
  eq(outer.duration, q.duration)
  outer.kill()
  const s2 = alter.capture(els); stage.querySelector('.w').style.gridTemplateColumns = 'repeat(3,50px)'
  let done = false
  const q2 = alter.from(s2, { duration: 0.2 }); q2.then(() => { done = true })
  for (let i = 0; i < 20; i++) engine.tick(1 / 60)
  await Promise.resolve()
  ok(done, 'awaited')
})

const ROW = n => '<div class="w" style="display:flex;gap:10px;flex-wrap:wrap;width:300px">' +
  Array.from({ length: n }, (_, i) => `<i class="t" style="display:block;width:40px;height:40px;background:hsl(${i * 40} 70% 50%)"></i>`).join('') + '</div>'
const leaveEnter = api => ({ on: { enter: els => (api.note('enter', els), api.fade(els, 0, 1)), leave: els => (api.note('leave', els), api.fade(els, 1, 0)) } })
const swap = w => { const t = w.querySelectorAll('.t'); t[0].style.display = 'none'; t[3].style.display = 'none'; t[1].style.display = 'block'; t[5].remove(); t[6].remove() }
const HIDDEN = ROW(7).replace(/(<i class="t" style="display:)block(;[^"]*"><\/i>)(<i class="t" style="display:)block/, '$1block$2$3none')

test('alter.from: display none before enters and after leaves, and on.enter/on.leave get them', stage =>
  sameAlter(stage, { html: HIDDEN, change: swap, vars: leaveEnter }))

test('alter.from: elements removed and added in the same change, with absoluteOnLeave', stage =>
  sameAlter(stage, { html: HIDDEN, change: w => { swap(w); const n = document.createElement('i'); n.className = 't'; n.style.cssText = 'display:block;width:40px;height:40px'; w.querySelector('.w').prepend(n) },
    vars: api => ({ ...leaveEnter(api), absoluteOnLeave: true }) }))

test('alter.from: absolute true keeps siblings from jumping', stage =>
  sameAlter(stage, { html: ROW(6), change: w => { w.querySelector('.w').style.width = '120px' }, vars: { absolute: true } }))

test('alter.from: fade crossfades two elements with the same data-alter-id', async stage => {
  const pair = '<div style="display:flex"><i class="t" data-alter-id="x" data-flip-id="x" style="display:block;width:30px;height:30px;background:red"></i><i class="t" data-alter-id="x" data-flip-id="x" style="display:none;width:80px;height:30px;background:blue"></i></div>'
  const flipIt = w => { const t = w.querySelectorAll('.t'); t[0].style.display = 'none'; t[1].style.display = 'block' }
  for (const fade of [false, true]) await sameAlter(stage, { html: pair, change: flipIt, vars: { fade } })
})

test('alter.from: nested children of a moving parent', async stage => {
  const html = '<div class="w" style="display:flex;gap:20px"><b class="t" style="display:block;width:100px;height:60px;padding:8px"><i class="t" style="display:block;width:20px;height:20px"></i></b><b class="t" style="display:block;width:60px;height:60px"></b></div>'
  const move = w => { const w2 = w.querySelector('.w'); w2.style.flexDirection = 'row-reverse'; w2.querySelector('i').style.marginLeft = '40px' }
  for (const nested of [false, true]) await sameAlter(stage, { html, change: move, vars: { nested } })
})

test('alter.from: prune leaves out what did not move', async stage => {
  const { m, r } = await sameAlter(stage, { html: ROW(6), change: w => { w.querySelectorAll('.t')[4].style.width = '90px' }, vars: { prune: true } })
  m.progress = 0.5; r.progress(0.5)
  const [a, b] = [stage.querySelector('.m'), stage.querySelector('.r')].map(x => [...x.querySelectorAll('.t')].map(e => !!e.style.width || !!e.style.transform).join())
  eq(a, b, 'which elements are written mid-way')
})

test('alter.from: spin adds whole turns', async stage => {
  for (const spin of [true, -1]) await sameAlter(stage, { html: ROW(4), change: w => { w.querySelector('.w').style.flexDirection = 'row-reverse' }, vars: { spin } })
})

test('alter.from: zIndex and toggleClass while running', stage =>
  sameAlter(stage, { html: ROW(4), change: w => { w.querySelector('.w').style.flexDirection = 'column' }, vars: { zIndex: 7, toggleClass: 'moving' } }))

// any run (to, fromTo, the shortcut…) made by each library on its copy: the same rects, opacity and turn at each progress
async function sameRun(stage, { html, css = '', targets = '.t', run, at = [0, 0.25, 0.5, 0.75, 1], style = true }) {
  const { Flip, gsap } = await loadRef()
  stage.innerHTML = `<style>.m,.r{position:relative;width:400px;height:300px}${css}</style><div class="m">${html}</div><div class="r">${html}</div>`
  const M = stage.querySelector('.m'), R = stage.querySelector('.r'), all = root => [...root.querySelectorAll(targets)]
  const m = run(M, 'm', { alter, Flip, gsap }), r = run(R, 'r', { alter, Flip, gsap })
  m.pause(); r.pause()
  for (const p of at) {
    m.progress = p; r.progress(p)
    const a = all(M), b = all(R)
    a.forEach((e, i) => {
      eq(JSON.stringify(box(e, M)), JSON.stringify(box(b[i], R)), `rect of #${i} at ${p}`)
      eq(getComputedStyle(e).opacity, getComputedStyle(b[i]).opacity, `opacity of #${i} at ${p}`)
      eq(JSON.stringify(turn(e)), JSON.stringify(turn(b[i])), `turn of #${i} at ${p}`)
    })
  }
  return { m, r }
}
const twoStates = (root, lib, { alter, Flip }) => {
  const els = [...root.querySelectorAll('.t')], w = root.querySelector('.w')
  const A = lib === 'm' ? alter.capture(els) : Flip.getState(els)
  w.style.gridTemplateColumns = '80px'
  const B = lib === 'm' ? alter.capture(els) : Flip.getState(els)
  return [A, B, els]
}

test('alter: the shortcut equals capture + change + from', stage =>
  sameRun(stage, { html: SIX, run: (root, lib, { alter, Flip }) => {
    if (lib === 'm') return alter(root.querySelectorAll('.t'), () => toList(root), { duration: 0.7 })
    const s = Flip.getState(root.querySelectorAll('.t')); toList(root); return Flip.from(s, { duration: 0.7 })
  } }))

test('alter.to: animates from now to a captured state, and stays there', async stage => {
  await sameRun(stage, { html: SIX, run: (root, lib, api) => { const [A] = twoStates(root, lib, api); return lib === 'm' ? api.alter.to(A, {}) : api.Flip.to(A, {}) } })
})

test('alter.fromTo: between two captured states', stage =>
  sameRun(stage, { html: SIX, run: (root, lib, api) => { const [A, B] = twoStates(root, lib, api); return lib === 'm' ? api.alter.fromTo(A, B) : api.Flip.fromTo(A, B) } }))

test('alter.makeAbsolute: elements keep their place in position absolute, like the reference', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = `<style>.m,.r{position:relative;width:400px;height:200px}</style><div class="m">${SIX}</div><div class="r">${SIX}</div>`
  const [M, R] = [stage.querySelector('.m'), stage.querySelector('.r')]
  const a = [...M.querySelectorAll('.t')], b = [...R.querySelectorAll('.t')], before = a.map(e => JSON.stringify(box(e, M)))
  const ra = alter.makeAbsolute(a), rb = Flip.makeAbsolute(b)
  eq(ra.length, rb.length)
  a.forEach((e, i) => {
    eq(JSON.stringify(box(e, M)), before[i], `#${i} stays`)
    eq(JSON.stringify(box(e, M)), JSON.stringify(box(b[i], R)), `#${i} like the reference`)
    eq(getComputedStyle(e).position, 'absolute')
  })
  // from a state too
  stage.querySelector('.m').innerHTML = SIX
  const c = [...M.querySelectorAll('.t')], s = alter.capture(c), was = c.map(e => JSON.stringify(box(e, M)))
  eq(s.makeAbsolute().length, 6)
  c.forEach((e, i) => eq(JSON.stringify(box(e, M)), was[i], `state #${i} stays`))
})

test('alter.get: returns the alter of an element, and nothing after kill', stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], s = alter.capture(els); toList(stage)
  eq(alter.get(els[0]), undefined)
  const q = alter.from(s)
  eq(alter.get(els[0]), q)
  q.progress = 1
  eq(alter.get(els[0]), q) // like the reference: still there after it ends
  kill(els[0])
  eq(alter.get(els[0]), undefined)
  q.kill()
})

test('alter.mapPoint: same as convertCoordinates', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = '<div id="p" style="transform:rotate(30deg) scale(1.2);margin:40px"><i id="a" style="display:block;width:30px;height:30px;margin:10px"></i></div><b id="b" style="display:block;width:20px;height:20px;transform:skewX(10deg)"></b>'
  const a = stage.querySelector('#a'), b = stage.querySelector('#b')
  const m = alter.mapPoint(a, b, { x: 5, y: 7 }), g = Flip.convertCoordinates(a, b, { x: 5, y: 7 })
  near(m.x, g.x, 'x'); near(m.y, g.y, 'y')
})

// fit on two copies: mugitu's .m and the reference's .r; returns both results and the boxes of the fitted element (or its child)
const FIT = '<div class="a" style="width:50px;height:40px;margin:10px;background:red"></div>' +
  '<div style="margin:60px;transform:rotate(var(--r,0deg))"><div class="b" style="width:120px;height:70px;margin-left:30px"></div></div>'
async function sameFit(stage, { html = FIT, css = '', vars = {}, dest = root => root.querySelector('.b'), probe = '.a' }) {
  const { Flip } = await loadRef()
  stage.innerHTML = `<style>.m,.r{position:relative;width:400px;height:300px}${css}</style><div class="m">${html}</div><div class="r">${html}</div>`
  const M = stage.querySelector('.m'), R = stage.querySelector('.r')
  const { easing, ...rest } = vars, rv = easing ? { ...rest, ease: 'none' } : rest
  const m = alter.fit(M.querySelector('.a'), dest(M), vars), r = Flip.fit(R.querySelector('.a'), dest(R), rv)
  return { m, r, M, R, mb: () => box(M.querySelector(probe), M), rb: () => box(R.querySelector(probe), R) }
}
const sameVars = (m, r) => {
  const g = { ...r }; if ('rotation' in g) { g.rotate = g.rotation; delete g.rotation }
  eq(Object.keys(m).sort().join(), Object.keys(g).sort().join(), 'keys')
  for (const k in g) near(m[k], g[k], k, k === 'x' || k === 'y' ? 0.1 : 0.01) // both round x and y to a tenth, from sums that differ in the 3rd decimal
}

test('alter.fit: covers the destination box', async stage => {
  const { m, r, mb, rb } = await sameFit(stage, {})
  eq(m, null); eq(r, null)
  eq(JSON.stringify(mb()), JSON.stringify(rb()))
})

test('alter.fit: scale true', async stage => {
  const { mb, rb } = await sameFit(stage, { vars: { scale: true } })
  eq(JSON.stringify(mb()), JSON.stringify(rb()))
})

test('alter.fit: getVars returns the vars and leaves the element alone', async stage => {
  for (const scale of [false, true]) {
    const { m, r, M } = await sameFit(stage, { css: '.m,.r{--r:20deg}', vars: { getVars: true, scale } })
    sameVars(m, r)
    eq(M.querySelector('.a').getAttribute('style'), 'width:50px;height:40px;margin:10px;background:red')
  }
})

test('alter.fit: with duration returns a tween that ends on the box', async stage => {
  const { m, r, mb, rb } = await sameFit(stage, { vars: { duration: 1, easing: 'linear' } })
  eq(m.duration, 1)
  m.pause(); r.pause()
  for (const p of [0.5, 1]) { m.progress = p; r.progress(p); eq(JSON.stringify(mb()), JSON.stringify(rb()), `at ${p}`) }
})

test('alter.fit: fitChild fits an SVG child using getBBox', async stage => {
  const html = '<svg class="a" width="100" height="100" style="display:block;margin:10px"><rect class="c" x="20" y="10" width="30" height="20"/></svg>' +
    '<div class="b" style="width:120px;height:60px;margin-left:150px"></div>'
  stage.innerHTML = `<div class="m" style="position:relative">${html}</div><div class="r" style="position:relative">${html}</div>`
  const { Flip } = await loadRef(), [Mm, Rr] = [stage.querySelector('.m'), stage.querySelector('.r')]
  alter.fit(Mm.querySelector('.a'), Mm.querySelector('.b'), { fitChild: Mm.querySelector('.c') })
  Flip.fit(Rr.querySelector('.a'), Rr.querySelector('.b'), { fitChild: Rr.querySelector('.c') })
  eq(JSON.stringify(box(Mm.querySelector('.c'), Mm)), JSON.stringify(box(Rr.querySelector('.c'), Rr)))
})

test('alter.fit: destination inside a rotated parent', async stage => {
  const { mb, rb } = await sameFit(stage, { css: '.m,.r{--r:20deg}' })
  eq(JSON.stringify(mb()), JSON.stringify(rb()))
  const s = await sameFit(stage, { css: '.m,.r{--r:20deg}', vars: { scale: true, absolute: true } })
  eq(JSON.stringify(s.mb()), JSON.stringify(s.rb()), 'scale + absolute')
})

test('alter.fit: to a captured state', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = `<div class="m" style="position:relative">${FIT}</div><div class="r" style="position:relative">${FIT}</div>`
  const [M, R] = [stage.querySelector('.m'), stage.querySelector('.r')]
  const sm = alter.capture(M.querySelector('.b')), sr = Flip.getState(R.querySelector('.b'))
  M.querySelector('.b').style.marginLeft = R.querySelector('.b').style.marginLeft = '0px'
  sameVars(alter.fit(M.querySelector('.a'), sm, { getVars: true }), Flip.fit(R.querySelector('.a'), sr, { getVars: true }))
})

// two actions with an async load, logged by each library: the same order of calls
async function groupLog(stage, lib) {
  const { Flip } = await loadRef(), log = []
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], g = lib === 'm' ? alter.group('log') : Flip.batch('log')
  const mk = n => lib === 'm'
    ? { capture: () => { log.push(n + ':capture'); return alter.capture(els) }, load: done => { log.push(n + ':load'); setTimeout(() => { log.push(n + ':loaded'); done() }, 10) },
        apply: () => { log.push(n + ':apply'); toList(stage) }, animate: self => { log.push(n + ':animate'); return alter.from(self.state) } }
    : { getState: () => { log.push(n + ':capture'); return Flip.getState(els) }, loadState: done => { log.push(n + ':load'); setTimeout(() => { log.push(n + ':loaded'); done() }, 10) },
        setState: () => { log.push(n + ':apply'); toList(stage) }, animate: self => { log.push(n + ':animate'); return Flip.from(self.state) } }
  g.add(mk('A')); g.add(mk('B'))
  g.run()
  log.push('run returned')
  await new Promise(res => setTimeout(res, 50))
  g.kill()
  return log.join()
}

test('alter.group: calls capture, load, apply and animate in the reference\'s order', async stage => {
  eq(await groupLog(stage, 'm'), await groupLog(stage, 'r'))
})

test('alter.group: the same id gives the same group', () => {
  ok(alter.group('same') === alter.group('same'))
  ok(alter.group('same') !== alter.group('other'))
})

test('alter.group: run returns a sequence with every action\'s animation', stage =>
  sameRun(stage, { html: SIX, run: (root, lib, { alter, Flip }) => {
    const els = [...root.querySelectorAll('.t')], w = root.querySelector('.w')
    if (lib === 'm') {
      const g = alter.group('run-' + lib)
      g.add({ capture: () => alter.capture(els.slice(0, 3)), apply: () => { w.style.gridTemplateColumns = '80px' }, animate: s => alter.from(s.state, { duration: 1 }) })
      g.add({ capture: () => alter.capture(els.slice(3)), animate: s => alter.from(s.state, { duration: 2 }) })
      const q = g.run(); eq(q.duration, 2); return q
    }
    const b = Flip.batch('run-' + lib)
    b.add({ getState: () => Flip.getState(els.slice(0, 3)), setState: () => { w.style.gridTemplateColumns = '80px' }, animate: s => Flip.from(s.state, { duration: 1 }) })
    b.add({ getState: () => Flip.getState(els.slice(3)), animate: s => Flip.from(s.state, { duration: 2 }) })
    b.run(); return b.timeline
  } }))

test('alter.from: min/max that hold the size go away on kill and at the end, and come back when scrubbed back', stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], s = alter.capture(els); toList(stage)
  const q = alter.from(s); q.pause(); q.progress = 0.5
  ok(els[0].style.minWidth, 'held while it runs')
  q.progress = 1
  eq(els[0].style.minWidth, '', 'gone at the end')
  q.progress = 0.5
  ok(els[0].style.minWidth, 'back when scrubbed back')
  kill(els[0])
  eq(els[0].style.minWidth, '', 'gone on kill')
  q.kill()
})

test('alter.from: simple with scale, like the reference', stage =>
  sameAlter(stage, { html: SIX, change: toList, vars: { simple: true, scale: true } }))

test('alter.capture: simple reads each element from its rect only (no computed transform)', stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], real = window.getComputedStyle
  let n = 0
  window.getComputedStyle = (...a) => (n++, real(...a))
  try { alter.capture(els, { simple: true }) } finally { window.getComputedStyle = real }
  ok(n <= els.length, `${n} reads for ${els.length} elements`)
})

test('alter.from: a new alter over a running one keeps its styles when the old one reaches its end', stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], w = stage.querySelector('.w')
  const s1 = alter.capture(els); toList(stage)
  const q1 = alter.from(s1, { duration: 1, absolute: true })
  for (let i = 0; i < 24; i++) engine.tick(1 / 60) // 0.4 s
  const s2 = alter.capture(els); w.style.gridTemplateColumns = 'repeat(2,50px)'
  const q2 = alter.from(s2, { duration: 1, absolute: true })
  for (let i = 0; i < 39; i++) engine.tick(1 / 60) // to 1.05 s: the first one's end has gone by
  els.forEach((e, i) => eq(e.style.position, 'absolute', `#${i} still lifted by the second`))
  q2.progress = 1
  els.forEach((e, i) => eq(e.style.position, '', `#${i} back at the second one's end`))
  q1.kill(); q2.kill()
})

test('alter.from: an element killed out of an alter gets no min/max back when it is scrubbed back', stage => {
  stage.innerHTML = SIX
  const els = [...stage.querySelectorAll('.t')], s = alter.capture(els); toList(stage)
  const q = alter.from(s); q.pause(); q.progress = 0.5
  kill(els[0]); q.progress = 1; q.progress = 0.5
  eq(els[0].style.minWidth, '')
  ok(els[1].style.minWidth, 'the others are held again')
  q.kill()
})

test('alter.fit: takes a selector for the element, like the reference', async stage => {
  const { Flip } = await loadRef()
  stage.innerHTML = `<style>.m,.r{position:relative;width:400px;height:300px}</style><div class="m">${FIT}</div><div class="r">${FIT}</div>`
  const M = stage.querySelector('.m'), R = stage.querySelector('.r')
  const m = alter.fit('.m .a', '.m .b', { getVars: true }), r = Flip.fit('.r .a', '.r .b', { getVars: true })
  sameVars(m, r)
})
