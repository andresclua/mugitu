import { test, ok, eq } from './assert.js'
import { loadRef } from './ref.js'
import { alter } from '/src/alter.js'
import { mapPoint } from '/src/matrix.js'

const r2 = v => Math.round(v * 2) / 2
const near = (a, b, msg, d = 0.5) => ok(Math.abs(a - b) <= d, `${msg}: ${a} vs ${b}`)
const box = (el, root) => { const a = el.getBoundingClientRect(), b = root.getBoundingClientRect(); return [a.left - b.left, a.top - b.top, a.width, a.height].map(r2) }
const turn = el => { const m = new DOMMatrix(getComputedStyle(el).transform); return [Math.atan2(m.b, m.a) * 180 / Math.PI, Math.hypot(m.a, m.b), Math.hypot(m.c, m.d)].map(v => v.toFixed(2)) }

// the same html in two boxes, one animated by mugitu and one by the reference: at each progress the same rect, opacity and turn
// for each pair of elements, and the same style attribute at the end. Returns { m, r } (the two sequences).
export async function sameAlter(stage, { html, css = '', targets = '.t', change, vars = {}, at = [0, 0.25, 0.5, 0.75, 1] }) {
  const { Flip } = await loadRef()
  stage.innerHTML = `<style>.m,.r{position:relative;width:400px;height:300px;overflow:visible}${css}</style><div class="m">${html}</div><div class="r">${html}</div>`
  const M = stage.querySelector('.m'), R = stage.querySelector('.r')
  const { lag, on, ...rest } = vars, refVars = { ...rest }
  if (lag != null) refVars.stagger = lag
  if (on && on.enter) refVars.onEnter = on.enter
  if (on && on.leave) refVars.onLeave = on.leave
  const sm = alter.capture(M.querySelectorAll(targets), { props: vars.props, simple: vars.simple })
  const sr = Flip.getState(R.querySelectorAll(targets), { props: vars.props, simple: vars.simple })
  change(M); change(R)
  const m = alter.from(sm, { ...vars }), r = Flip.from(sr, refVars)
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
    })
  }
  all(M).forEach((e, i) => eq(e.getAttribute('style'), all(R)[i].getAttribute('style'), `style of #${i} at the end`))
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
