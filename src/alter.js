import { toArray } from './targets.js'
import { globalMatrix, size, own, mapPoint } from './matrix.js'
import { sequence } from './sequence.js'
import { Animation } from './animation.js'
import { lagFn } from './lag.js'
import { engine, batch } from './engine.js'
import { tweenTo, set } from './tween.js'

// every captured element gets an id, so two different elements that stand for the same thing pair up (data-alter-id="x")
let uid = 0
const idOf = el => el.getAttribute('data-alter-id') || (el.setAttribute('data-alter-id', 'auto-' + ++uid), 'auto-' + uid)

const NUMS = ['opacity', 'width', 'height', 'zIndex']

// what one element looks like now: reads only (a capture of many elements is one layout)
function record(el, props, cache, simple) {
  const cs = getComputedStyle(el), visible = el.isConnected && cs.display !== 'none', r = el.getBoundingClientRect()
  // simple: the rect is the box (no transform anywhere is followed), and the box with no transform of its own
  let m = new DOMMatrix()
  if (simple && visible) m = new DOMMatrix([1, 0, 0, 1, r.left + scrollX, r.top + scrollY]), m._o = new DOMMatrix(), cache && cache.set(el, m)
  else if (visible) m = globalMatrix(el, cache)
  // nothing turns or scales it on the way to the page: the rect is its exact size
  const [width, height] = !visible ? [0, 0] : m.a === 1 && m.b === 0 && m.c === 0 && m.d === 1 ? [r.width, r.height] : size(el, cs)
  const s = {
    element: el, id: idOf(el), isVisible: visible, display: cs.display, position: cs.position, width, height, opacity: +cs.opacity,
    bounds: { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height },
    matrix: m, parent: el.parentNode, props: {}
  }
  // like the reference: the inline value first, else the computed one; a number for opacity, width, height and zIndex
  if (props) for (let p of props.split(',')) { p = p.trim(); const v = el.style[p] || cs[p]; s.props[p] = NUMS.includes(p) ? parseFloat(v) || 0 : v }
  return s
}

class State {
  constructor(targets, vars = {}) {
    this.props = vars.props; this.simple = vars.simple
    this.clear()
    this._read(toArray(targets))
  }
  get elements() { return this.elementStates.map(s => s.element) }
  _read(els) {
    const cache = this._cache = new Map()
    for (const el of els) this._put(record(el, this.props, cache, this.simple))
  }
  // one state per element; per id the visible one (two elements can share an id: data-alter-id="x"), the other in alt
  _put(s) {
    const i = this._at.get(s.element)
    if (i == null) { this._at.set(s.element, this.elementStates.length); this.elementStates.push(s) } else this.elementStates[i] = s
    const old = this.idLookup[s.id]
    if (!old || old.element === s.element || s.isVisible || !old.isVisible) { if (old && old.element !== s.element) this.alt[s.id] = old; this.idLookup[s.id] = s }
    else this.alt[s.id] = s
  }
  _of(el) { const i = this._at.get(el); return i == null ? null : this.elementStates[i] }
  // merge another capture in: its elements replace the ones with the same id
  add(state) { for (const s of state.elementStates) this._put(s); return this }
  // read the same elements again
  update() { const els = this.elements; this.clear(); this._read(els); return this }
  clear() { this.elementStates = []; this.idLookup = {}; this.alt = {}; this._at = new Map(); return this }
  getProperty(el, p) { const s = this._of(el); return s && s.props[p] }
  // this state against a later one: in both and visible in both (moved or not), only in the later (enter), only in this (leave)
  compare(later) {
    const out = { changed: [], unchanged: [], enter: [], leave: [] }
    for (const b of later.elementStates) {
      const a = this.idLookup[b.id], av = a && a.isVisible
      if (av && b.isVisible) out[same(a, b) ? 'unchanged' : 'changed'].push(b.element)
      else if (b.isVisible) out.enter.push(b.element)
      else if (av) out.leave.push(b.element)
    }
    for (const a of this.elementStates) if (a.isVisible && !later.idLookup[a.id]) out.leave.push(a.element)
    return out
  }
}

const same = (a, b) => ['left', 'top', 'width', 'height'].every(k => Math.abs(a.bounds[k] - b.bounds[k]) < 0.5) && a.opacity === b.opacity

const DEG = 180 / Math.PI

// a box matrix (box corner origin) as the transform parts the engine writes about origin o: translate, rotate, skewX, scale
function parts(m, o) {
  const { a, b, c, d } = m, r = Math.atan2(b, a), sx = Math.hypot(a, b)
  const c2 = c * Math.cos(r) + d * Math.sin(r), d2 = -c * Math.sin(r) + d * Math.cos(r)
  return { x: m.e - o.x + a * o.x + c * o.y, y: m.f - o.y + b * o.x + d * o.y, rotate: r * DEG, skewX: Math.atan2(c2, d2) * DEG, scaleX: sx, scaleY: d2 }
}

// zero-length last child: crossing it forward (playing or seeking, like the reference) puts every style back; going back,
// the tweens write their values again
class End extends Animation {
  constructor(fn, back) { super({}); this._fn = fn; this._back = back }
  // (a seek queues its writes: they land first, then the styles go back over them)
  _render(s, _t, _f, prev) { if (s === 1 && prev !== 1) engine.flush(), this._fn(); else if (s !== 1 && prev === 1) this._back() }
}

// the tweens' snapshots back, without killing them (the sequence can still be scrubbed)
const restore = tw => { for (const tr of tw._all ? tw._all() : []) tr.snap && tr.ad.restore(tr.t, tr.snap) }

const put = (el, v) => v == null ? el.removeAttribute('style') : el.setAttribute('style', v)

// the alter each element is in, so a new one takes over from where it is
const running = new WeakMap()

// out of the flow, drawn at the same size (absolute, makeAbsolute)
const lift = s => Object.assign(s.element.style, { display: s.display === 'none' ? 'block' : s.display, position: 'absolute', top: '0px', left: '0px',
  boxSizing: 'border-box', width: s.width + 'px', height: s.height + 'px', gridArea: '1 / 1 / 1 / 1', transition: 'none', margin: '0px' })

// animate from a captured state to how things are now (or, from fromTo and to, to another captured state: `to`, kept at the end)
function from(state, vars = {}, to) {
  const { duration = 0.5, easing = 'out1', lag, props = state.props, onComplete, targets, scale, absolute, absoluteOnLeave, nested,
    prune, fade, spin, zIndex, toggleClass, on = {}, simple, ...seqVars } = vars
  let els = state.elements
  if (targets) { const t = toArray(targets); els = els.filter(e => t.includes(e)) }
  // a running alter of these elements is undone first (the capture already holds where they were)
  for (const el of els) { const r = running.get(el); r && r.kill() }
  const now = new State(els, { props, simple }), at = lagFn(lag || 0)
  // fade: an element that hides while another with its id shows (they stand for the same thing) fades out as that one fades in
  const pairs = b => now.elementStates.some(x => x !== b && x.id === b.id && x.isVisible)
  // who moves, who enters, who leaves (leave like the reference: the removed ones last to first, then the hidden ones)
  const moving = [], enter = [], gone = [], hid = []
  for (let b of now.elementStates) {
    const a = state.idLookup[b.id] && state.idLookup[b.id].isVisible ? state.idLookup[b.id] : state._of(b.element)
    // the end: how it is now, or how `to` holds it (the element stays this one)
    if (to) b = { ...(to._of(b.element) || to.idLookup[b.id] || b), element: b.element }
    if (a && a.isVisible && b.isVisible) { if (!(prune && same(a, b) && !a.element.contains(b.element.parentNode) && a.element === b.element)) moving.push([a, b]) }
    else if (b.isVisible) enter.push(b)
    else if (a && a.isVisible && a.element === b.element && !(fade && pairs(b))) (b.element.isConnected ? hid : gone).push(a)
  }
  const leave = gone.reverse().concat(hid)
  // absolute: every target out of the flow while it runs; absoluteOnLeave: only the leaving ones, back where they were
  const lifted = absolute ? [...moving.map(p => p[1]), ...enter, ...hid] : absoluteOnLeave ? hid : []
  // their inline style as it is now comes back at the end (what on.enter/on.leave animate too, like the reference)
  const kept = new Map()
  for (const s of [...lifted, ...enter, ...leave]) kept.has(s.element) || kept.set(s.element, s.element.getAttribute('style'))
  lifted.forEach(lift)
  const up = new Set(lifted.map(s => s.element))
  // the box each element sits in now, with no transform of its own (read after the writes above: one more layout)
  // (nothing lifted: the layout is the one `now` read)
  const cache = lifted.length ? new Map() : now._cache, base = el => { const m = globalMatrix(el, cache); return m.multiply((m._o || own(el)).inverse()) }
  const N = new Map(), A = new Map()
  for (const [a, b] of moving) { N.set(b.element, base(b.element)); A.set(b.element, a) }
  for (const s of lifted) N.has(s.element) || N.set(s.element, base(s.element))
  const plans = [], fixed = [], hold = () => fixed.forEach(([el, f]) => Object.assign(el.style, f))
  moving.forEach(([a, b], i) => {
    const el = b.element, n = N.get(el), { width: cw, height: ch } = now._of(el)
    // the origin only matters when something turns or scales (a move alone is the same about any point)
    const lin = m => m.a !== 1 || m.b !== 0 || m.c !== 0 || m.d !== 1
    const [ox, oy] = scale || lin(a.matrix) || lin(b.matrix) || lin(n) ? getComputedStyle(el).transformOrigin.split(' ').map(parseFloat) : [cw / 2, ch / 2]
    const fx = cw ? ox / cw : 0.5, fy = ch ? oy / ch : 0.5
    // nested: a moving ancestor carries the element, so it starts from where that ancestor starts (without it, like the
    // reference, the element moves with its parent and on its own)
    let n0 = n
    if (nested) for (let p = el.parentElement; p; p = p.parentElement) if (A.has(p)) { n0 = A.get(p).matrix.multiply(N.get(p).inverse()).multiply(n); break }
    let M = n0.inverse().multiply(a.matrix)
    const v = {}
    if (scale) M = M.scale(a.width / b.width || 1, a.height / b.height || 1)
    else {
      // while the size animates, the layout must not squeeze it: min and max hold it, like the reference
      // (written once, not tweened: they do not change)
      const f = {}, hold = (k, x, y, K) => { if (Math.abs(x - y) > 0.01) { v[k] = [x, y]; f['min' + K] = Math.min(x, y) + 'px'; f['max' + K] = Math.max(x, y) + 'px' } }
      hold('width', a.width, b.width, 'Width'); hold('height', a.height, b.height, 'Height')
      if (f.minWidth || f.minHeight) { fixed.push([el, f]); kept.has(el) || kept.set(el, el.getAttribute('style')) }
    }
    const w = scale ? b.width : a.width, h = scale ? b.height : a.height
    const p0 = parts(M, { x: fx * w, y: fy * h }), p1 = parts(n.inverse().multiply(b.matrix), { x: fx * b.width, y: fy * b.height })
    // a part that does not change is already what the element has: no track (fewer writes per frame, like the reference)
    // (a lifted one is not: it needs the parts that keep it in place)
    for (const k in p0) if (up.has(el) || Math.abs(p0[k] - p1[k]) > 1e-6) v[k] = [p0[k], p1[k]]
    const turns = typeof spin === 'function' ? spin(i, el, els) : spin === true ? 1 : spin || 0
    if (turns) v.rotate = [(v.rotate ? v.rotate[0] : p0.rotate) - 360 * turns, p1.rotate]
    if (fade && a.element !== el) { v.opacity = [0, b.opacity]; plans.push([a.element, { opacity: [a.opacity, 0] }, at(i, el, els)]) }
    else if (a.opacity !== b.opacity) v.opacity = [a.opacity, b.opacity]
    if (props) for (const k in b.props) if (a.props[k] !== b.props[k]) v[k] = [a.props[k], b.props[k]]
    plans.push([el, v, at(i, el, els)])
  })
  // lifted elements that do not move stay drawn where they are (entering) or were (leaving)
  for (const s of lifted) {
    if (A.has(s.element)) continue
    const n = N.get(s.element), cs = getComputedStyle(s.element), [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat)
    const p = parts(n.inverse().multiply(s.matrix), { x: ox, y: oy }), v = {}
    for (const k in p) v[k] = [p[k], p[k]]
    plans.push([s.element, v, 0])
  }
  const seq = sequence({ ...seqVars, onComplete })
  const tws = []
  // every tween reads before any writes (a write between two reads makes the browser restyle each time)
  hold()
  batch(() => { for (const [el, v, t] of plans) {
    if (zIndex != null) v.zIndex = [zIndex, zIndex]
    const tw = seq.tweenFromTo(el, { ...v, duration, easing }, t)._last
    // at the end, and if killed (kill(el) of the engine, complete or not): every style it wrote goes back to what it was
    // (fromTo and to keep where they got to, like the reference)
    tw.addCleanup(() => { running.get(el) === tw && running.delete(el); toggleClass && el.classList.remove(toggleClass); to || (tw.revert(), kept.has(el) && put(el, kept.get(el)))
      // out of this alter for good: its end and a scrub back leave the element to whoever has it now
      kept.delete(el); for (let i = fixed.length; i--;) fixed[i][0] === el && fixed.splice(i, 1) })
    tw._seq = seq
    running.set(el, tw)
    tws.push(tw)
  } })
  // what on.enter and on.leave return runs with it, from the start
  const ee = enter.map(s => s.element), le = leave.map(s => s.element)
  const ea = ee.length && on.enter && on.enter(ee), la = le.length && on.leave && on.leave(le)
  ea && seq.add(ea, 0); la && seq.add(la, 0)
  const cls = toggleClass ? els.filter(e => e.isConnected) : []
  cls.forEach(e => e.classList.add(toggleClass))
  seq.add(new End(() => { to || (tws.forEach(tw => tw._parent && restore(tw)), kept.forEach((v, el) => put(el, v))); cls.forEach(e => e.classList.remove(toggleClass)) },
    () => { hold(); cls.forEach(e => e.classList.add(toggleClass)) }), seq.duration)
  return seq
}

// capture, change, animate the change: alter(targets, () => list.classList.toggle('grid'), vars)
export function alter(targets, change, vars = {}) {
  const s = new State(targets, vars)
  change()
  return from(s, vars)
}
alter.capture = (targets, vars) => new State(targets, vars)
alter.from = from
alter.fromTo = (a, b, vars) => from(a, vars, b)
alter.to = (s, vars) => from(new State(s.elements, { props: s.props }), vars, s)
alter.get = el => { const t = running.get(el); return t && t._seq }
alter.mapPoint = mapPoint
// out of the flow (position absolute) where they are drawn now, or where a state saw them; returns the elements
alter.makeAbsolute = t => {
  const ss = (t instanceof State ? t : new State(t)).elementStates.filter(s => s.isVisible)
  ss.forEach(lift)
  const cache = new Map(), ns = ss.map(s => globalMatrix(s.element, cache).multiply(own(s.element).inverse()))
  ss.forEach((s, i) => {
    // ponytail: written as transform; an element with CSS translate/rotate/scale gets them twice
    const [ox, oy] = getComputedStyle(s.element).transformOrigin.split(' ').map(parseFloat)
    s.element.style.transform = new DOMMatrix().translate(-ox, -oy).multiply(ns[i].inverse()).multiply(s.matrix).translate(ox, oy).toString()
  })
  return ss.map(s => s.element)
}
// el drawn over another element's box (or over the box a state saw): at once, as a tween (duration), or only the vars
// (getVars). scale stretches it instead of resizing; fitChild fits that child's box instead of el's (an SVG child: its getBBox)
alter.fit = (el, dest, vars = {}) => {
  const { scale, fitChild, getVars, absolute, duration, easing = 'out1', ...rest } = vars
  el = toArray(el)[0] // a selector or a list: its first element, like the reference
  const D = dest instanceof State ? dest.elementStates[0] : record(toArray(dest)[0])
  const s = record(el), sc = scale || fitChild
  let x = 0, y = 0, w = s.width, h = s.height
  if (fitChild) {
    // the child's box in el's own box: the corners of its getBBox (or its border box), through child → el
    const c = fitChild, L = globalMatrix(el).inverse().multiply(globalMatrix(c)), b = c.getBBox ? c.getBBox() : { x: 0, y: 0, width: size(c)[0], height: size(c)[1] }
    const q = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([u, v]) => L.transformPoint({ x: u, y: v }))
    x = Math.min(...q.map(p => p.x)); y = Math.min(...q.map(p => p.y)); w = Math.max(...q.map(p => p.x)) - x; h = Math.max(...q.map(p => p.y)) - y
  }
  absolute && !getVars && lift(s)
  const cs = getComputedStyle(el), [cw, ch] = size(el, cs), [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat)
  const n = globalMatrix(el).multiply(own(el, cs).inverse())
  const G = sc ? D.matrix.scale(D.width / w, D.height / h).translate(-x, -y) : D.matrix
  const { scaleX, scaleY, ...p } = parts(n.inverse().multiply(G), sc ? { x: ox, y: oy } : { x: cw ? ox / cw * D.width : 0, y: ch ? oy / ch * D.height : 0 })
  // x and y to a tenth of a pixel, like the reference
  p.x = Math.round(p.x * 10) / 10; p.y = Math.round(p.y * 10) / 10
  const v = sc ? { ...p, scaleX, scaleY } : { ...p, width: D.width, height: D.height }
  if (getVars) return v
  if (duration) return tweenTo(el, { ...v, duration, easing, ...rest })
  set(el, v)
  return null
}
// several changes that touch one layout, by different parts of a page: every capture first, then every load (they may wait:
// done()), then every apply, then every animation, in one sequence. The same id gives the same group
const groups = {}
alter.group = id => groups[id] || (groups[id] = (() => {
  const acts = [], g = {
    add: a => (acts.push(a = typeof a === 'function' ? { animate: a } : a), a),
    capture: () => { for (const a of acts) { const s = a.capture && a.capture(a); if (s) a.state = s } return g },
    run: skip => {
      skip || g.capture()
      const seq = g.timeline = sequence()
      let wait = 1
      const go = () => {
        if (--wait) return
        for (const a of acts) a.apply && a.apply(a)
        for (const a of acts) { const r = a.animate && a.animate(a); r && seq.add(r, 0) }
      }
      for (const a of acts) if (a.load) wait++, a.load(go)
      go()
      return seq
    },
    kill: () => { g.timeline && g.timeline.kill(); acts.length = 0; return g }
  }
  return g
})())
State.prototype.makeAbsolute = function () { return alter.makeAbsolute(this) }
