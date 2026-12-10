// mugitu/devtools: an inspector for the running animations.
import { Animation } from './animation.js'
import { Sequence } from './sequence.js'
import { Tween } from './tween.js'

let open = false

// ---- registry: what is animating, and where it was made ----
// Core is not touched: importing this file wraps three prototype methods.
// entries live in a WeakMap (a dropped animation is not kept alive); roots is the only strong list,
// emptied on kill() and pruned of finished animations
const entries = new WeakMap()
const ignored = new WeakSet() // made inside own(): never listed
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

// the entry for an animation, made on first sight; err: where it was made (null: not known)
function entry(anim, err) {
  let e = entries.get(anim)
  if (!e) {
    if (hidden) { ignored.add(anim); return null }
    if (ignored.has(anim) || !kindOf(anim)) return null
    entries.set(anim, e = { anim, kind: kindOf(anim), name: '', where: null, parent: null, children: [], zone: null, _err: err, _done: 0 })
  }
  return e
}

function addRoot(anim, err) {
  if (!entry(anim, err) || roots.has(anim)) return
  roots.add(anim)
  if (roots.size > cap) { prune(); cap = Math.max(64, roots.size * 2) }
}

const isOver = a => !a._root && !a._paused && a.progress === 1

function prune() {
  const now = performance.now()
  for (const a of roots) {
    const e = entries.get(a)
    if (a._parent) { roots.delete(a); continue } // added to a sequence: listed as its child
    if (!isOver(a)) { e._done = 0; continue }
    if (!e._done) e._done = now
    else if (now - e._done > 2000) roots.delete(a)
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
  if (!this._parent && !roots.has(this)) addRoot(this, entries.has(this) || this._listed ? null : capture())
  return activate.call(this)
}

const add = Sequence.prototype.add
Sequence.prototype.add = function (child, pos) {
  if (typeof child === 'function') return add.call(this, child, pos) // comes back here with a Call
  // a paused sequence (scroll) never activates: its first add() lists it
  if (!this._parent && !roots.has(this)) addRoot(this, entries.has(this) ? null : capture())
  if (ignored.has(this)) ignored.add(child) // the panel's sequences hide their children too
  else if (!entries.has(child)) entry(child, hidden ? null : capture())
  return add.call(this, child, pos)
}

const kill = Animation.prototype.kill
Animation.prototype.kill = function () {
  roots.delete(this)
  return kill.apply(this, arguments)
}

// runs fn with the registry looking away: what it makes is never listed (the panel's own animations)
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
