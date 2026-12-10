// mugitu/devtools: an inspector for the running animations.
import { Animation } from './animation.js'
import { Sequence } from './sequence.js'
import { Tween } from './tween.js'
import { engine } from './engine.js'

let open = false

// ---- registry: what is animating, and where it was made ----
// Core is not touched: importing this file wraps three prototype methods (and a fourth for one frame).
// entries live in a WeakMap (a dropped animation is not kept alive); roots is the only strong list,
// emptied on kill() and pruned of finished animations
const entries = new WeakMap()
const ignored = new WeakSet() // created inside own(): never listed
const roots = new Set()
let hidden = 0, cap = 64

// frames from mugitu itself are skipped: the folder this file is served from (src/ or dist/), and any mugitu src/dist
let base = ''
try { base = import.meta.url.replace(/[^/]*$/, '') } catch {} // the CJS build has no import.meta
const LIB = /\/mugitu\/(src|dist)\//
const FRAME = /([^\s(@]+):(\d+):\d+\)?$/

function where(stack) {
  if (!stack) return null
  for (const line of stack.split('\n')) {
    const m = FRAME.exec(line.trim())
    if (!m) continue
    const url = m[1]
    if ((base && url.startsWith(base)) || LIB.test(url)) continue
    return url.replace(/[?#].*$/, '').replace(/^.*\//, '') + ':' + m[2]
  }
  return null
}

function capture() {
  const limit = Error.stackTraceLimit
  Error.stackTraceLimit = 40 // user code can sit under a few frames of mugitu
  const e = new Error()
  Error.stackTraceLimit = limit
  return e // .stack is formatted when where() reads it, not now
}

const kindOf = a => a instanceof Tween ? 'tween' : a instanceof Sequence ? 'sequence' : null

// the entry for an animation, made on first sight; err: where it was made (null: not known);
// born: seen as it is created, so inside own() it is the panel's and is ignored (an older animation
// first seen inside own(), say by the panel's list(), is not)
function entry(anim, err, born) {
  let e = entries.get(anim)
  if (!e) {
    if (born && hidden) { ignored.add(anim); return null }
    if (ignored.has(anim) || !kindOf(anim)) return null
    entries.set(anim, e = { anim, kind: kindOf(anim), name: '', where: null, parent: null, children: [], zone: null, _err: err, _done: 0, _doneT: 0 })
  }
  return e
}

function addRoot(anim, err, born) {
  if (!entry(anim, err, born) || roots.has(anim)) return
  roots.add(anim)
  if (roots.size > cap) { prune(); cap = Math.max(64, roots.size * 2) }
}

// finished, at either end (a reversed one stops at 0); paused ones (scroll-attached) stay
const isOver = a => !a._root && !a._paused

// gone 2 s after it finished: real time (an idle engine does not tick) or engine time (a manual engine)
function prune() {
  const now = performance.now(), t = engine.time
  for (const a of roots) {
    const e = entries.get(a)
    if (a._parent) { roots.delete(a); continue } // added to a sequence: listed as its child
    if (!isOver(a)) { e._done = 0; continue }
    if (!e._done) { e._done = now; e._doneT = t }
    else if (now - e._done > 2000 || t - e._doneT > 2) roots.delete(a)
  }
}

const elName = t => {
  if (!t || !t.tagName) return t && t.constructor && t.constructor !== Object ? t.constructor.name : 'object'
  if (t.id) return '#' + t.id
  return t.tagName.toLowerCase() + [...t.classList].map(c => '.' + c).join('')
}

function name(a) {
  if (a instanceof Tween) {
    const ts = a._targets || [], n = ts.length
    return elName(ts[0]) + (n > 1 ? ` (${n})` : '')
  }
  const first = Object.keys(a.labels)[0]
  return first != null ? first : 'sequence'
}

// fills name, where and children (nested) for an entry, as they are now
function fill(e, parent) {
  const a = e.anim
  e.parent = parent
  e.name = name(a)
  if (e._err !== undefined) { e.where = where(e._err && e._err.stack); e._err = undefined }
  e.children = []
  if (a instanceof Sequence) {
    for (const c of a.children) {
      const ce = entry(c, null)
      if (ce) e.children.push(fill(ce, e))
    }
  }
  return e
}

const activate = Animation.prototype._activate
Animation.prototype._activate = function () {
  // seen for the first time while already on the engine: it started before this file was imported
  if (!this._parent && !roots.has(this)) {
    const old = entries.has(this) || this._listed
    addRoot(this, old ? null : capture(), !old)
  }
  return activate.call(this)
}

// what was already running when this file was imported never activates again: for the first frame,
// every root the engine advances is listed (where unknown), then the engine's own method is back
const advance = Animation.prototype._advance
function firstFrame(dt) {
  if (!this._parent && !roots.has(this) && !entries.has(this)) addRoot(this, null, false)
  return advance.call(this, dt)
}
Animation.prototype._advance = firstFrame
engine.add(() => {
  if (Animation.prototype._advance === firstFrame) Animation.prototype._advance = advance
  return false
}, 'render')

const add = Sequence.prototype.add
Sequence.prototype.add = function (child, pos) {
  if (typeof child === 'function') return add.call(this, child, pos) // comes back here with a Call
  // a paused sequence (scroll) never activates: its first add() lists it
  if (!this._parent && !roots.has(this)) {
    const old = entries.has(this) || this._listed
    addRoot(this, old ? null : capture(), !old)
  }
  if (ignored.has(this)) ignored.add(child) // the panel's sequences hide their children too
  else if (!entries.has(child)) entry(child, hidden ? null : capture(), true)
  return add.call(this, child, pos)
}

const kill = Animation.prototype.kill
Animation.prototype.kill = function () {
  roots.delete(this)
  return kill.apply(this, arguments)
}

// runs fn with the registry looking away: what it creates is never listed (the panel's own animations)
export function own(fn) {
  hidden++
  try { return fn() } finally { hidden-- }
}

function list() {
  prune()
  const out = []
  for (const a of roots) out.push(fill(entries.get(a), null))
  return out.reverse()
}

export const devtools = {
  open() { open = true },
  close() { open = false },
  toggle() { open = !open },
  get isOpen() { return open },
  list,
  frame: () => ({}),
  warnings: () => []
}
