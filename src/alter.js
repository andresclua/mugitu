import { toArray } from './targets.js'
import { globalMatrix, size } from './matrix.js'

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

// the shortcut alter(targets, change, vars) comes with from (Task 4)
export function alter() {}
alter.capture = (targets, vars) => new State(targets, vars)
