// mugitu/devtools: an inspector for the running animations.
import { Animation } from './animation.js'
import { Sequence } from './sequence.js'
import { Tween, REG } from './tween.js'
import { engine, setCollector } from './engine.js'
import { codeFor, modeName } from './devtools-code.js'
import { mount } from './devtools-panel.js'

export { codeFor }

let panel = null, meterWas = false, rmWas = false, pending = null

// a bug in devtools must never stop the page: its engine jobs and prototype hooks catch, say it once, go on
let told = false
export const oops = e => { if (!told) { told = true; console.error('mugitu/devtools:', e) } }
// an engine job that catches (and stays: it returns undefined after a throw)
export const safe = fn => function () { try { return fn.apply(this, arguments) } catch (e) { oops(e) } }

// ---- registry: what is animating, and where it was made ----
// Core is not touched: importing this file wraps a few prototype methods (_activate, _advance, add, kill).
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
    if (e.kind === 'tween') record(anim, err)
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

// when it finished (the engine's _advance ends it): its 2 s count from then, not from when somebody looks
function finished(a) {
  const e = entries.get(a)
  if (e && !e._done) { e._done = performance.now(); e._doneT = engine.time }
}

// gone 2 s after it finished: real time (an idle engine does not tick) or engine time (a manual engine)
function prune() {
  const now = performance.now(), t = engine.time
  for (const a of roots) {
    const e = entries.get(a)
    if (a._parent) { roots.delete(a); continue } // added to a sequence: listed as its child
    if (!isOver(a)) { e._done = 0; continue }
    if (!e._done) finished(a) // finished without the engine (a seek): from now
    else if (now - e._done > 2000 || t - e._doneT > 2) roots.delete(a)
  }
}

export const elName = t => {
  if (!t || !t.tagName) return t && t.constructor && t.constructor !== Object ? t.constructor.name : 'object'
  if (t.id) return '#' + t.id
  return t.tagName.toLowerCase() + [...t.classList].map(c => '.' + c).join('')
}

function name(a) {
  if (a instanceof Tween) {
    const ts = a._targets || [], n = ts.length
    if (!n) return '(no elements)'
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
  e.zone = a.zone || null
  if (e.zone && !zoneProto) seeZone(e.zone)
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
  try {
    if (!this._parent && !roots.has(this)) {
      const old = entries.has(this) || this._listed
      addRoot(this, old ? null : capture(), !old)
    }
    const e = entries.get(this); if (e) e._done = 0 // running again
  } catch (e) { oops(e) }
  return activate.call(this)
}

// the engine advances roots: the frame one finishes is noted. What was already running when this file was
// imported never activates again: on the first frame every root the engine advances is listed (where unknown)
const advance = Animation.prototype._advance
let first = true
Animation.prototype._advance = function (dt) {
  if (first) try { if (!this._parent && !roots.has(this) && !entries.has(this)) addRoot(this, null, false) } catch (e) { oops(e) }
  const r = advance.call(this, dt)
  if (!this._root) try { finished(this) } catch (e) { oops(e) }
  return r
}
engine.add(safe(() => { first = false; return false }), 'render')

const add = Sequence.prototype.add
Sequence.prototype.add = function (child, pos) {
  if (typeof child === 'function') return add.call(this, child, pos) // comes back here with a Call
  try {
    // a paused sequence (scroll) never activates: its first add() lists it
    if (!this._parent && !roots.has(this)) {
      const old = entries.has(this) || this._listed
      addRoot(this, old ? null : capture(), !old)
    }
    if (ignored.has(this)) ignored.add(child) // the panel's sequences hide their children too
    else if (!entries.has(child)) entry(child, hidden ? null : capture(), true)
  } catch (e) { oops(e) }
  return add.call(this, child, pos)
}

const kill = Animation.prototype.kill
const dead = new WeakSet()
export const _dead = a => dead.has(a) // the panel does not resume a killed animation on close
Animation.prototype.kill = function () {
  try { roots.delete(this); dead.add(this) } catch (e) { oops(e) }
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


// the tweens that move an element (the per-target registry tween.js keeps), each as its entry,
// filled with its parent chain; killed ones and the panel's own are left out
export function tweensOf(el) {
  const out = []
  for (const tw of REG.get(el) || []) {
    const top = topOf(tw)
    if (dead.has(tw) || dead.has(top)) continue
    const te = entry(top, null)
    if (!te) continue
    fill(te, null)
    const e = top === tw ? te : flat(te.children).find(x => x.anim === tw)
    if (e) out.push(e)
  }
  return out
}

// ---- frame meter: time per phase, and layout reads outside the read phase ----
// meter(true) puts a sentinel at both ends of each engine list (run() walks a list from its end,
// reading its length once): the last element runs first, element 0 runs last. animations is the gap
// between read and update, flush the gap between update and render. On only while the panel is open (or
// meter(true) by hand): meter(false) leaves the lists and engine.add as they were.
const J = engine._jobs
const zeros = () => ({ read: 0, update: 0, render: 0 })
let metering = false, phase = null, t0 = 0, prev = 0, forced = false
const at = { readEnd: 0, updateStart: 0, updateEnd: 0, renderStart: 0 }
let reads = zeros()
let last = { fps: 0, ms: 0, phases: { read: 0, animations: 0, update: 0, flush: 0, render: 0 }, layoutReads: zeros(), history: [], lastForced: null }

const place = (list, first, end) => {
  const i = list.indexOf(first); if (i >= 0) list.splice(i, 1)
  const k = list.indexOf(end); if (k >= 0) list.splice(k, 1)
  list.push(first); list.unshift(end)
}
const unplace = (list, ...fns) => { for (const f of fns) { const i = list.indexOf(f); if (i >= 0) list.splice(i, 1) } }

// a job added while metering is pushed past its list's start sentinel: the sentinel moves back to the
// end so the job is timed from its first frame. (Mid-run this is safe: run() reads indices downward,
// and only indices above the running job shift.) Jobs always go in through engine.add.
let engineAdd = null
function addTimed(fn, ph = 'update') {
  const off = engineAdd.call(this, fn, ph)
  const list = J[ph], first = starts[ph]
  if (list && first && list[list.length - 1] !== first) {
    const i = list.lastIndexOf(first)
    if (i >= 0) { list.splice(i, 1); list.push(first) }
  }
  return off
}

function readStart() {
  t0 = performance.now()
  reads = zeros(); forced = false; phase = 'read'
}
// between read and update run the animations (tweens' onUpdate): they sit before flush like update, so reads there count as update
function readEnd() { at.readEnd = performance.now(); phase = 'update' }
function updateStart() { at.updateStart = performance.now(); phase = 'update' }
function updateEnd() { at.updateEnd = performance.now(); phase = null }
function renderStart() { at.renderStart = performance.now(); phase = 'render' }
function renderEnd() {
  const t = performance.now()
  phase = null
  const h = last.history
  h.push({ ms: t - t0, forced })
  if (h.length > 120) h.shift()
  const gap = prev ? t0 - prev : 0
  prev = t0
  last.fps = gap > 0 ? (last.fps ? last.fps * 0.9 + 100 / gap : 1000 / gap) : last.fps
  last.ms = t - t0
  last.phases = {
    read: at.readEnd - t0, animations: at.updateStart - at.readEnd, update: at.updateEnd - at.updateStart,
    flush: at.renderStart - at.updateEnd, render: t - at.renderStart
  }
  last.layoutReads = reads
}
const starts = { read: readStart, update: updateStart, render: renderStart }

export function meter(on) {
  if (on) {
    if (!metering) { prev = 0; last.history = []; last.lastForced = null; last.fps = 0 }
    metering = true
    place(J.read, readStart, readEnd)
    place(J.update, updateStart, updateEnd)
    place(J.render, renderStart, renderEnd)
    if (engine.add !== addTimed) { engineAdd = engine.add; engine.add = addTimed }
    engine.add(() => false, 'read') // wakes an idle engine; gone after one frame
  } else if (metering) {
    metering = false; phase = null
    engine.add = engineAdd
    unplace(J.read, readStart, readEnd)
    unplace(J.update, updateStart, updateEnd)
    unplace(J.render, renderStart, renderEnd)
  }
}

// a layout read: counted for its phase; outside the read phase it forces layout and is located
// (one stack per frame, the first forced read of it, so a loop of reads stays cheap)
// a tween reads its start values when it first runs (_init); that read is mugitu's own, not a mistake of the page
let initing = 0
const init = Tween.prototype._init
Tween.prototype._init = function () {
  initing++
  try { return init.apply(this, arguments) } finally { initing-- }
}
function seen(prop) {
  if (!phase || initing) return
  reads[phase]++
  if (phase !== 'read' && !forced) {
    forced = true
    last.lastForced = { phase, prop, where: where(capture().stack) }
  }
}

const LAYOUT = ['offsetTop', 'offsetLeft', 'offsetWidth', 'offsetHeight']
let saved = null
export function watchLayout(on) {
  if (on && !saved && typeof HTMLElement !== 'undefined') {
    saved = []
    const wrap = (obj, key, make) => {
      const d = Object.getOwnPropertyDescriptor(obj, key)
      if (!d) return
      saved.push([obj, key, d])
      Object.defineProperty(obj, key, make(d))
    }
    for (const k of LAYOUT) wrap(HTMLElement.prototype, k, d => ({ ...d, get() { seen(k); return d.get.call(this) } }))
    wrap(Element.prototype, 'getBoundingClientRect', d => ({ ...d, value: function getBoundingClientRect() { seen('getBoundingClientRect'); return d.value.apply(this, arguments) } }))
    wrap(window, 'getComputedStyle', d => ({ ...d, value: function getComputedStyle() { seen('getComputedStyle'); return d.value.apply(this || window, arguments) } }))
  } else if (!on && saved) {
    for (const [obj, key, d] of saved) Object.defineProperty(obj, key, d)
    saved = null
  }
}

// ---- warnings: common mistakes found in what is running now ----
const LAYOUT_PROP = /^(width|height|top|left|right|bottom|(margin|padding)([A-Z-].*)?)$/
const isEl = t => t && t.nodeType === 1
const flat = (es, out = []) => { for (const e of es) { out.push(e); flat(e.children, out) } return out }
const topOf = a => { while (a._parent) a = a._parent; return a }
const live = a => { const r = topOf(a); return !!(r._root || r._paused) }

// mistakes a tween makes as it is made (no elements, a layout prop): noted when devtools first sees it and kept
// until devtools.close(), so a tween that ran and finished at page load still shows its mistake. Only text and
// the stack are kept, never the tween
// One record per kind + title + place, with a count of repeats (a tween made on every hover is one warning);
// past 200 the oldest goes, so a new mistake always shows
const records = new Map()
function record(a, err) {
  const ts = a._targets || []
  let at = null
  const note = (level, kind, title, hint) => {
    if (at === null) at = where(err && err.stack) // once per tween
    const key = kind + '|' + title + '|' + at, r = records.get(key)
    if (r) { r.count++; return }
    records.set(key, { level, kind, title, hint, where: at, count: 1 })
    if (records.size > 200) records.delete(records.keys().next().value)
  }
  if (!ts.length) return note('warn', 'empty', modeName(a._mode) + ' got no elements', 'The selector matched nothing, or ran before the elements existed.')
  if (!ts.some(isEl)) return
  for (const k in a._props) if (LAYOUT_PROP.test(k)) note('info', 'layoutProp', 'Animating ' + k + ' on ' + name(a), 'It makes the browser lay the page out every frame; x, y, scale or opacity do not.')
}

function warnings() {
  const out = [], seen = new Set()
  const add = (level, kind, title, hint, where, count = 1) => {
    const key = kind + '|' + where + '|' + title
    if (!seen.has(key)) { seen.add(key); out.push({ level, kind, title, hint, where, count }) }
  }
  const tweens = flat(list()).filter(e => e.kind === 'tween') // first: it sees (and records) what is new
  for (const r of records.values()) add(r.level, r.kind, r.title, r.hint, r.where, r.count)
  const owners = new Map() // target -> prop -> top-level running tweens animating it
  let detached = 0
  for (const e of tweens) {
    const a = e.anim, ts = a._targets || []
    if (!ts.length || !live(a)) continue
    // fight: the props a running tween still writes (its live tracks: overwrite has taken the lost ones away);
    // not before _init, not in its delay, not paused, not inside a sequence
    if (a._root && !a._paused && a._tracks && a._clock >= a._delay) for (const tr of a._all()) for (const k of tr.ks || [tr.k]) {
      let m = owners.get(tr.t); if (!m) owners.set(tr.t, m = new Map())
      let s = m.get(k); if (!s) m.set(k, s = new Set())
      s.add(e)
    }
    if (ts.every(t => isEl(t) && !t.isConnected)) detached++
  }
  for (const m of owners.values()) for (const [k, s] of m) if (s.size > 1) {
    const e = [...s].pop()
    add('warn', 'fight', 'Two tweens fight over ' + e.name + ' ' + k, 'Both write ' + k + ' each frame: kill the first one.', e.where)
  }
  if (detached) add('warn', 'detached', detached + ' tweens animate elements no longer in the page', 'Kill them when the page changes, or make them inside a scope and revert it.', null)
  const f = last.lastForced
  if (f) add('warn', 'layoutRead', f.prop + ' read in the ' + f.phase + ' phase', 'Reading layout after a write forces the browser to lay out early. Read in the read phase.', f.where)
  return out
}

// ---- scroll zones. Devtools does not import mugitu/scroll (that would turn the scroll option on for a page that
// forgot to import it, and only while devtools is loaded). The zone class is found from the first zone seen: one
// handed to track() outside a scope (every zone is), an animation's own zone, or one in a scope seen earlier.
// From then on each zone is seen when it draws (new ones as they are made, older ones on their next scroll); a
// killed one leaves ----
const zoneSet = new Set()
let zoneProto = null
const scopes = [] // WeakRefs to scopes seen while the zone class is not known: their items are searched then
const isZone = x => !!x && typeof x === 'object' && typeof x._update === 'function' && typeof x._begin === 'function' && '_sc' in x && !!x.vars
function seeZone(z) {
  if (!isZone(z)) return
  if (!zoneProto) {
    const P = zoneProto = Object.getPrototypeOf(z), up = P._update, kl = P.kill
    P._update = function () {
      try { if (!this._dead) zoneSet.add(this) } catch (e) { oops(e) }
      return up.apply(this, arguments)
    }
    P.kill = function () {
      zoneSet.delete(this)
      return kl.apply(this, arguments)
    }
    for (const x of inScopes()) if (!x._dead) zoneSet.add(x)
    scopes.length = 0
  }
  if (!z._dead) zoneSet.add(z)
}
// the zones inside the scopes seen so far (and the scopes inside those)
function inScopes() {
  const found = [], walk = (items, d) => { for (const x of items || []) isZone(x) ? found.push(x) : d < 6 && isScope(x) && walk(x.items, d + 1) }
  for (const r of scopes) { const sc = r.deref(); if (sc) walk(sc.items, 0) }
  return found
}
// everything made outside a scope passes through track(): devtools looks at it and hands it on
const isScope = x => !!x && Array.isArray(x.items) && typeof x.wrap === 'function'
const before = setCollector(function look(x) {
  try {
    if (isZone(x)) seeZone(x)
    else if (!zoneProto && isScope(x) && typeof WeakRef === 'function') { scopes.push(new WeakRef(x)); if (scopes.length > 100) scopes.splice(0, scopes.length - 100) }
  } catch (e) { oops(e) }
  before && before(x)
})
function zones() {
  if (!zoneProto) seeZone(inScopes()[0])
  for (const e of flat(list())) if (e.zone) seeZone(e.zone)
  const out = []
  for (const z of zoneSet) z._dead ? zoneSet.delete(z) : out.push(z)
  return out
}

// ---- simulated reduced motion: from import on, matchMedia gives (prefers-reduced-motion…) queries a list
// that devtools controls; while simulating it matches as if the system asked for reduced motion, and its
// change event fires both ways, so mugitu's responsive() runs again. Other queries are the browser's own.
// CSS @media cannot be reached from the page.
// One copy does this even if devtools is loaded twice (another URL is another module): the first copy wraps
// matchMedia and keeps the switch on window; a second copy drives that same switch.
const MEDIA = Symbol.for('mugitu.devtools.media')
// the query with each reduced-motion test swapped for one that is always true (reduce) or false (no-preference)
const simQ = q => q.replace(/\(\s*prefers-reduced-motion\s*(?::\s*([\w-]+)\s*)?\)/gi, (_, v) => v && v.toLowerCase() === 'no-preference' ? '(max-width: -1px)' : '(min-width: 0px)')

// wraps matchMedia; returns the switch: on → state (undefined: just the state)
function simulate(mm) {
  let rm = false
  const heard = new Set() // lists with change listeners: the ones to tell
  class Media extends EventTarget {
    constructor(q, real) {
      super()
      this.media = real.media
      this._q = q; this._real = real; this._sim = null; this._fs = new Set(); this._on = null
      this._last = this.matches
      this._relay = () => this._fire()
    }
    get matches() { return rm ? (this._sim ||= mm.call(window, simQ(this._q))).matches : this._real.matches }
    get onchange() { return this._on }
    set onchange(f) {
      if (this._on) this.removeEventListener('change', this._on)
      this._on = typeof f === 'function' ? f : null
      if (this._on) this.addEventListener('change', this._on)
    }
    addEventListener(t, f, o) {
      super.addEventListener(t, f, o)
      if (t === 'change' && f && !this._fs.has(f)) { this._fs.add(f); if (this._fs.size === 1) this._watch(true) }
    }
    removeEventListener(t, f, o) {
      super.removeEventListener(t, f, o)
      if (t === 'change' && this._fs.delete(f) && !this._fs.size) this._watch(false)
    }
    addListener(f) { this.addEventListener('change', f) }
    removeListener(f) { this.removeEventListener('change', f) }
    // listened to: follow the real query and the simulated one (a resize can change either)
    _watch(on) {
      const sim = this._sim ||= mm.call(window, simQ(this._q))
      for (const l of [this._real, sim]) l[on ? 'addEventListener' : 'removeEventListener']('change', this._relay)
      if (on) { this._last = this.matches; heard.add(this) } else heard.delete(this)
    }
    _fire() {
      const m = this.matches
      if (m === this._last) return
      this._last = m
      let e
      try { e = new MediaQueryListEvent('change', { matches: m, media: this.media }) }
      catch { e = new Event('change'); Object.defineProperties(e, { matches: { value: m }, media: { value: this.media } }) }
      this.dispatchEvent(e)
    }
  }
  window.matchMedia = function matchMedia(q) {
    const real = mm.call(window, q)
    return /prefers-reduced-motion/i.test(q) ? new Media(String(q), real) : real
  }
  return on => {
    if (on === undefined || !!on === rm) return rm
    rm = !!on
    for (const l of [...heard]) l._fire()
    return rm
  }
}
const media = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
  ? window[MEDIA] || (window[MEDIA] = simulate(window.matchMedia)) : null

// reducedMotion(true): (prefers-reduced-motion: reduce) matches; false: the real value again. No argument: whether it is on
export function reducedMotion(on) { return media ? media(on) : false }

export const _size = () => roots.size // tests: how many roots are kept

// the panel's frame tab turns layout watching on only if nobody else had
export const _watching = () => !!saved

const frame = () => ({
  fps: last.fps, ms: last.ms, phases: { ...last.phases }, layoutReads: { ...last.layoutReads },
  history: last.history.slice(), lastForced: last.lastForced && { ...last.lastForced }
})

// closed with its × or the shortcut: it stays closed for this tab's session (open() clears it)
const CLOSED = 'mugitu-devtools-closed'
const store = (on) => { try { on ? sessionStorage.setItem(CLOSED, '1') : sessionStorage.removeItem(CLOSED) } catch {} }
export function _userClose() { store(true); devtools.close() }

// open() mounts the panel (and returns it; before the DOM is ready it waits for it and returns null); close()
// takes it away and puts back what it changed: speeds, play states, and the frame meter if the panel turned it
// on. It also forgets the mistakes noted so far
export const devtools = {
  open() {
    if (panel || typeof document === 'undefined') return panel
    store(false)
    if (document.readyState === 'loading' || !document.body) {
      if (!pending) document.addEventListener('DOMContentLoaded', pending = () => { pending = null; devtools.open() }, { once: true })
      return null
    }
    meterWas = metering
    rmWas = reducedMotion()
    meter(true)
    // made with no scope collecting: a scope the caller is inside must not take the panel's jobs on revert
    const prev = setCollector(null)
    try { panel = mount() }
    catch (e) { if (!meterWas) meter(false); throw e }
    finally { setCollector(prev) }
    return panel
  },
  close() {
    if (pending) { document.removeEventListener('DOMContentLoaded', pending); pending = null }
    records.clear()
    if (!panel) return
    const p = panel
    panel = null
    p.destroy()
    if (!meterWas) meter(false)
    reducedMotion(rmWas)
  },
  toggle() { return panel || pending ? devtools.close() : devtools.open() },
  get isOpen() { return !!panel },
  list,
  tweensOf,
  frame,
  warnings,
  zones,
  reducedMotion
}

// Alt+Shift+D toggles the panel (Alt+D is the address bar on Windows and Linux). Keys typed in a
// field of the page are the page's; inside the panel itself (its select) the shortcut still closes it.
// One listener even if this file is loaded twice (another URL is another module)
const KEY = Symbol.for('mugitu.devtools.key')
if (typeof window !== 'undefined' && !window[KEY]) {
  window[KEY] = true
  window.addEventListener('keydown', e => {
    if (!e.altKey || !e.shiftKey || e.code !== 'KeyD' || e.ctrlKey || e.metaKey || e.repeat) return
    const path = e.composedPath ? e.composedPath() : [e.target]
    const inPanel = path.some(n => n && n.hasAttribute && n.hasAttribute('data-mugitu-devtools'))
    const t = path[0]
    if (!inPanel && t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return
    e.preventDefault()
    // the shortcut speaks for the copy that was loaded first
    panel || pending ? _userClose() : devtools.open()
  })
}

// importing it opens the panel (once the DOM is ready), unless it was closed by hand earlier in this tab's
// session. Once per page, even if this file is loaded twice
const AUTO = Symbol.for('mugitu.devtools.auto')
if (typeof window !== 'undefined' && typeof document !== 'undefined' && !window[AUTO]) {
  window[AUTO] = true
  let closed = false
  try { closed = sessionStorage.getItem(CLOSED) != null } catch {}
  if (!closed) devtools.open()
}
