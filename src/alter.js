import { toArray } from './targets.js'
import { globalMatrix, size, own } from './matrix.js'
import { sequence } from './sequence.js'
import { Animation } from './animation.js'
import { lagFn } from './lag.js'

// every captured element gets an id, so two different elements that stand for the same thing pair up (data-alter-id="x")
let uid = 0
const idOf = el => el.getAttribute('data-alter-id') || (el.setAttribute('data-alter-id', 'auto-' + ++uid), 'auto-' + uid)

const NUMS = ['opacity', 'width', 'height', 'zIndex']

// what one element looks like now: reads only (a capture of many elements is one layout)
function record(el, props, cache) {
  const cs = getComputedStyle(el), visible = el.isConnected && cs.display !== 'none', r = el.getBoundingClientRect()
  const [width, height] = visible ? size(el, cs) : [0, 0]
  const s = {
    element: el, id: idOf(el), isVisible: visible, display: cs.display, position: cs.position, width, height, opacity: +cs.opacity,
    bounds: { left: r.left + scrollX, top: r.top + scrollY, width: r.width, height: r.height },
    matrix: visible ? globalMatrix(el, cache) : new DOMMatrix(), parent: el.parentNode, props: {}
  }
  // like the reference: the inline value first, else the computed one; a number for opacity, width, height and zIndex
  if (props) for (let p of props.split(',')) { p = p.trim(); const v = el.style[p] || cs[p]; s.props[p] = NUMS.includes(p) ? parseFloat(v) || 0 : v }
  return s
}

class State {
  constructor(targets, vars = {}) {
    this.props = vars.props; this.simple = vars.simple
    this.elementStates = []; this.idLookup = {}
    this._read(toArray(targets))
  }
  get elements() { return this.elementStates.map(s => s.element) }
  _read(els) {
    const cache = new Map()
    for (const el of els) this._put(record(el, this.props, cache))
  }
  _put(s) {
    const old = this.idLookup[s.id]
    if (old) this.elementStates[this.elementStates.indexOf(old)] = s
    else this.elementStates.push(s)
    this.idLookup[s.id] = s
  }
  // merge another capture in: its elements replace the ones with the same id
  add(state) { for (const s of state.elementStates) this._put(s); return this }
  // read the same elements again
  update() { const els = this.elements; this.clear(); this._read(els); return this }
  clear() { this.elementStates = []; this.idLookup = {}; return this }
  getProperty(el, p) { const s = this.idLookup[el.getAttribute('data-alter-id')]; return s && s.props[p] }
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
  constructor(fn) { super({}); this._fn = fn }
  _render(s, _t, _f, prev) { if (s === 1 && prev !== 1) this._fn() }
}

// the tweens' snapshots back, without killing them (the sequence can still be scrubbed)
const restore = tw => { for (const tr of tw._all ? tw._all() : []) tr.snap && tr.ad.restore(tr.t, tr.snap) }

// the alter each element is in, so a new one takes over from where it is
const running = new WeakMap()

// animate from a captured state to how things are now
function from(state, vars = {}) {
  const { duration = 0.5, easing = 'out1', lag, props = state.props, onComplete, ...seqVars } = vars
  let els = state.elements
  if (vars.targets) { const t = toArray(vars.targets); els = els.filter(e => t.includes(e)) }
  // a running alter of these elements is undone first (the capture already holds where they were)
  for (const el of els) { const r = running.get(el); r && r.kill() }
  // every read, then every write
  const now = new State(els, { props }), at = lagFn(lag || 0)
  const plans = now.elementStates.map((b, i) => {
    const a = state.idLookup[b.id]
    if (!a || !a.isVisible || !b.isVisible) return null
    const el = b.element, cs = getComputedStyle(el), o0 = own(el, cs)
    const [ox, oy] = cs.transformOrigin.split(' ').map(parseFloat)
    const fx = b.width ? ox / b.width : 0.5, fy = b.height ? oy / b.height : 0.5
    // where the element's box would be with no transform of its own
    const N = b.matrix.multiply(o0.inverse())
    let M = N.inverse().multiply(a.matrix)
    const v = {}
    if (vars.scale) M = M.scale(a.width / b.width || 1, a.height / b.height || 1)
    else {
      // while the size animates, the layout must not squeeze it: min and max hold it, like the reference
      const hold = (k, x, y, K) => { if (Math.abs(x - y) > 0.01) { v[k] = [x, y]; v['min' + K] = [Math.min(x, y), Math.min(x, y)]; v['max' + K] = [Math.max(x, y), Math.max(x, y)] } }
      hold('width', a.width, b.width, 'Width'); hold('height', a.height, b.height, 'Height')
    }
    const w = vars.scale ? b.width : a.width, h = vars.scale ? b.height : a.height
    const p0 = parts(M, { x: fx * w, y: fy * h }), p1 = parts(o0, { x: ox, y: oy })
    for (const k in p0) v[k] = [p0[k], p1[k]]
    if (a.opacity !== b.opacity) v.opacity = [a.opacity, b.opacity]
    if (props) for (const k in b.props) if (a.props[k] !== b.props[k]) v[k] = [a.props[k], b.props[k]]
    return [el, v, at(i, el, els)]
  })
  const seq = sequence({ ...seqVars, onComplete })
  const tws = []
  for (const p of plans) {
    if (!p) continue
    const [el, v, t] = p, tw = seq.tweenFromTo(el, { ...v, duration, easing }, t)._last
    // at the end, and if killed (kill(el) of the engine, complete or not): every style it wrote goes back to what it was
    tw.addCleanup(() => { running.get(el) === tw && running.delete(el); tw.revert() })
    running.set(el, tw)
    tws.push(tw)
  }
  seq.add(new End(() => tws.forEach(restore)), seq.duration)
  return seq
}

// the shortcut alter(targets, change, vars) comes with Task 4
export function alter() {}
alter.capture = (targets, vars) => new State(targets, vars)
alter.from = from
