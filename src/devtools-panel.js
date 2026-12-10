// mugitu/devtools: the panel. Plain DOM in a shadow root on one fixed element; it talks to the page
// only through devtools.js (list, frame, warnings) and the animations' own API. Made inside own(), so
// its own motion never lists. destroy() puts back every speed and play state it changed.
import { devtools, own, _dead, tweensOf, watchLayout, _watching, elName, safe, _userClose } from './devtools.js'
import { optionHandler } from './plugins.js'
import { engine } from './engine.js'
import { GLOBAL } from './tween.js'
import { codeFor, modeName } from './devtools-code.js'
import { mix } from './parse.js'

const SPEEDS = [0.1, 0.25, 0.5, 1, 2]
const TABS = ['timeline', 'inspector', 'frame', 'scroll', 'warnings']
const TAB_NAME = { timeline: 'Timeline', inspector: 'Inspector', frame: 'Frame', scroll: 'Scroll', warnings: 'Warnings' }
const COLORS = ['#fff447', '#f4f1e6', '#e02bd1']

const CSS = `
:host{all:initial;position:fixed;left:16px;right:16px;bottom:16px;height:470px;z-index:2147483000;display:block}
*{box-sizing:border-box}
.panel{position:relative;contain:strict;height:100%;background:#12110f;border:1px solid #2b2a24;border-radius:18px;box-shadow:0 -20px 60px rgba(0,0,0,.6);display:flex;flex-direction:column;font:13px/1.35 'Schibsted Grotesk',system-ui,-apple-system,'Segoe UI',sans-serif;color:#f4f1e6;overflow:hidden}
.mono,select,.speeds button,.stats,.tl,.all{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
button{font:inherit;cursor:pointer;color:inherit}
button:disabled{opacity:.35;cursor:default}
button:focus-visible,select:focus-visible{outline:2px solid #fff447;outline-offset:2px}
.top{display:flex;align-items:center;gap:14px;padding:12px 16px;border-bottom:1px solid #2b2a24;flex-wrap:wrap;row-gap:8px;min-width:0}
.logo{display:flex;align-items:center;gap:8px;font-weight:900;font-size:15px;flex:none}
.pick{display:flex;align-items:center;gap:6px;color:#a9a597;min-width:0;flex:none}
select{background:#1b1a16;color:#f4f1e6;border:1px solid #2b2a24;border-radius:8px;padding:6px 8px;font-weight:600;font-size:12px;max-width:260px}
.ctl{display:flex;gap:6px;margin-left:6px;flex:none}
.ctl button{width:34px;height:34px;border-radius:9px;border:1px solid #2b2a24;background:#1b1a16;font-size:12px}
.ctl .play{width:44px;border:0;background:#fff447;color:#0a0a09;font-weight:900}
.ctl .loop{width:auto;padding:0 10px;background:transparent;color:#a9a597;font-weight:600;white-space:nowrap}
.ctl .loop[aria-pressed=true]{border-color:#e02bd1;color:#e02bd1}
.speeds{display:flex;background:#1b1a16;border-radius:9px;padding:3px;gap:2px;flex:none}
.speeds button{border:0;border-radius:7px;padding:6px 9px;font-weight:600;font-size:12px;background:transparent;color:#a9a597}
.speeds button[aria-pressed=true]{background:#f4f1e6;color:#0a0a09}
.stats{margin-left:auto;display:flex;gap:10px;align-items:center;font-weight:600;font-size:12px;flex:none}
.fps{color:#fff447}.lay{color:#a9a597}
.wcount{background:#2b2a24;color:#a9a597;border-radius:99px;padding:3px 9px}
.wcount.on{background:#e02bd1;color:#0a0a09}
.close{width:30px;height:30px;border-radius:8px;border:0;background:transparent;color:#a9a597;font-size:18px}
.tabs{display:flex;gap:4px;padding:8px 16px 0}
.tabs button{border:0;border-radius:9px 9px 0 0;padding:9px 16px;font-weight:700;background:transparent;color:#a9a597}
.tabs button[aria-selected=true]{background:#1f1d18;color:#fff447}
.body{flex:1;min-height:0;padding:14px 16px 16px;border-top:1px solid #2b2a24;overflow:auto}
.empty{color:#a9a597;padding:28px 0;text-align:center}
.empty b{display:block;color:#f4f1e6;font-size:15px;margin-bottom:6px}
.tl{display:grid;grid-template-columns:190px 1fr;row-gap:8px;font-size:12px;position:relative;user-select:none}
.ruler{position:relative;height:40px;color:#6f6b5f;border-bottom:1px solid #2b2a24;cursor:ew-resize;touch-action:none}
.ruler .tick{position:absolute;bottom:4px;transform:translateX(-50%);white-space:nowrap}
.ruler .tick:first-child{transform:none}.ruler .tick.last{transform:translateX(-100%)}
.ruler .lab{position:absolute;top:0;color:#fff447;white-space:nowrap}
.zone{position:absolute;top:0;bottom:-1px;background:rgba(224,43,209,.12);border-left:1px solid #e02bd1;border-right:1px solid #e02bd1;pointer-events:none}
.clock{color:#6f6b5f;align-self:end;padding-bottom:4px}
.name{color:#a9a597;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding-top:5px}
.lane{position:relative;height:28px;background:#171612;border-radius:6px}
.bar{position:absolute;top:3px;bottom:3px;border-radius:5px;display:flex;align-items:center;overflow:hidden;border:0;padding:0;min-width:3px;color:#0a0a09}
.bar span{padding:0 8px;font-weight:600;white-space:nowrap}
.bar.call{background:#a9a597}
.over{position:absolute;left:190px;right:0;top:0;bottom:-6px;pointer-events:none}
.head{position:absolute;top:0;bottom:0;width:2px;margin-left:-1px;background:#f4f1e6}
.head i{position:absolute;top:-4px;left:-6px;width:14px;height:14px;border-radius:50%;background:#f4f1e6;pointer-events:auto;cursor:ew-resize;touch-action:none}
.hint{margin:14px 0 0;color:#6f6b5f;font-size:12px}
.all{display:flex;flex-direction:column;gap:6px;font-size:12px}
.all button{display:grid;grid-template-columns:1fr 90px 140px 90px 120px;gap:12px;align-items:center;text-align:left;background:#171612;border:0;border-radius:10px;padding:9px 12px}
.all .k,.all .w{color:#6f6b5f}.all .s{color:#a9a597}.all .s.run{color:#fff447}
.prog{height:6px;background:#1f1d18;border-radius:3px;overflow:hidden}.prog i{display:block;height:100%;background:#fff447}
.card{background:#171612;border-radius:12px;padding:14px}
.rows{display:flex;flex-direction:column;gap:8px}
.warn{display:grid;grid-template-columns:16px 1fr auto;gap:12px;align-items:start;background:#171612;border-radius:12px;padding:8px 14px}
.dot{width:10px;height:10px;border-radius:50%;margin-top:4px}
.sub{color:#a9a597;margin-top:2px}.where{color:#6f6b5f;font-size:12px}
.hl{position:fixed;pointer-events:none;border:2px solid #e02bd1;border-radius:4px;background:rgba(224,43,209,.08)}
.insp{display:grid;grid-template-columns:1.1fr 1fr 1.2fr;gap:16px;min-height:100%}
.insp .card{display:flex;flex-direction:column;gap:10px;min-width:0}
.ihead{display:flex;justify-content:space-between;align-items:center;gap:10px}
.sel{color:#e02bd1;font-weight:600;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.pickb{flex:none;border:1px solid #2b2a24;background:#1b1a16;border-radius:8px;padding:5px 10px;font-weight:600;font-size:12px}
.pickb[aria-pressed=true]{border-color:#e02bd1;color:#e02bd1}
.tws{display:flex;flex-direction:column;gap:6px;font-size:12px}
.tws button{display:flex;justify-content:space-between;gap:10px;text-align:left;background:#1f1d18;border:1px solid transparent;border-radius:8px;padding:8px 10px;color:#a9a597}
.tws button[aria-pressed=true]{border-color:#fff447;color:#f4f1e6}
.tws button span:last-child{color:#fff447;flex:none}
.vals{display:grid;grid-template-columns:auto 1fr;gap:6px 14px;font-size:12px}
.vals .k{color:#6f6b5f}
.curve{width:100%;height:150px;overflow:visible}
.ename{font-weight:600;font-size:12px;color:#fff447}
.insp a{color:#a9a597;font-size:12px}
.tw{display:grid;grid-template-columns:70px 1fr 52px;align-items:center;gap:8px;color:#a9a597}
.tw input{accent-color:#fff447;min-width:0}
.tw output{font-size:12px;color:#f4f1e6}
.code{margin:0;background:#0a0a09;border-radius:8px;padding:10px;font-size:12px;line-height:1.5;white-space:pre-wrap;word-break:break-word;color:#f4f1e6}
.copy{align-self:flex-start;background:#fff447;color:#0a0a09;border:0;border-radius:8px;padding:8px 14px;font-weight:800}
.frame{display:grid;grid-template-columns:1.3fr 1fr;gap:16px}
.chead{display:flex;justify-content:space-between;margin-bottom:10px}
.chead span,.legend{font-size:12px;color:#a9a597}
.chart{position:relative;display:flex;align-items:flex-end;gap:1px;height:120px;border-bottom:1px solid #2b2a24}
.chart span{flex:1;min-width:0;border-radius:1px 1px 0 0}
.chart .budget{position:absolute;left:0;right:0;bottom:50%;border-top:1px dashed #6f6b5f;pointer-events:none}
.legend{display:flex;gap:16px;margin-top:10px}
.legend i{display:inline-block;width:9px;height:9px;border-radius:2px;margin-right:5px}
.phases{display:flex;flex-direction:column;gap:9px;font-size:12px}
.ph{display:grid;grid-template-columns:90px 1fr 60px;align-items:center;gap:8px}
.ph .pbar{height:10px;background:#1f1d18;border-radius:5px;overflow:hidden}.ph .pbar i{display:block;height:100%;background:#fff447}
.ph .ms{text-align:right}
.forced{margin-top:6px;padding:10px;border-radius:8px;background:rgba(224,43,209,.12)}
.forced.none{background:#1f1d18;color:#a9a597}
.zones{display:flex;flex-direction:column;gap:10px;font-size:12px}
.zrow{display:grid;grid-template-columns:220px 1fr 160px auto;align-items:center;gap:16px;background:#171612;border-radius:12px;padding:12px 14px}
.zn,.zr{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.zn{font-weight:600}.zr{color:#6f6b5f}
.track{position:relative;height:12px;background:#1f1d18;border-radius:6px}
.track i{position:absolute;left:0;top:0;bottom:0;border-radius:6px;background:#fff447}
.track b{position:absolute;top:-3px;width:2px;height:18px;margin-left:-1px;background:#6f6b5f}
.zb{display:flex;gap:6px}.zb button{background:#1f1d18;border:1px solid #2b2a24;border-radius:7px;padding:5px 9px;white-space:nowrap}
.zb .mk{background:transparent;color:#a9a597}.zb .mk[aria-pressed=true]{border-color:#e02bd1;color:#e02bd1}
.rm{display:flex;align-items:center;gap:8px;color:#a9a597;margin-top:12px}.rm input{accent-color:#fff447;margin:0}
.rm + .hint{margin-top:6px}
`

const LOGO = '<svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true"><rect x="1" y="1" width="7" height="7" rx="2" fill="#fff447"/><rect x="10" y="1" width="7" height="7" rx="2" fill="#e02bd1"/><rect x="1" y="10" width="7" height="7" rx="2" fill="#e02bd1"/><rect x="10" y="10" width="7" height="7" rx="2" fill="#fff447"/></svg>'

// h('button.play', { 'aria-label': 'Play' }, 'II'): an element; children are nodes or text
function h(sel, attrs, ...kids) {
  const [tag, ...cls] = sel.split('.')
  const el = document.createElement(tag || 'div')
  if (cls.length) el.className = cls.join(' ')
  for (const k in attrs || {}) {
    const v = attrs[k]
    if (v == null || v === false) continue
    if (k === 'style') el.style.cssText = v
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v)
    else el.setAttribute(k, v === true ? '' : v)
  }
  for (const c of kids.flat(Infinity)) if (c != null && c !== false) el.append(c)
  return el
}

// writes only on change: a panel that sits still does not dirty the page's style or layout
const text = (el, v) => { if (el._t !== v) { el._t = v; el.textContent = v } }
const attr = (el, k, v) => { if (el.getAttribute(k) !== v) el.setAttribute(k, v) }
const prop = (el, k, v) => { if (el[k] !== v) el[k] = v }
const css = (el, k, v) => { const c = el._c || (el._c = {}); if (c[k] !== v) { c[k] = v; el.style[k] = v } }

// ruler steps: the first one that gives at most 8 ticks
const STEPS = [0.1, 0.25, 0.5, 1, 2, 5, 10, 30, 60]
const stepFor = D => STEPS.find(s => D / s <= 7) || STEPS[STEPS.length - 1]

const fmt = t => (Math.round(t * 100) / 100).toString()
const pct = x => +(x * 100).toFixed(4) + '%'
const clamp = (x, a, b) => Math.min(Math.max(x, a), b)
const span = a => a.duration || a.totalDuration || 1 // the ruler's length
const num = v => typeof v === 'number' ? fmt(v) : String(v)
const R = x => Math.round(x * 1e8) / 1e8
const topOf = a => { while (a._parent) a = a._parent; return a }

const esc = s => typeof window !== 'undefined' && window.CSS && window.CSS.escape ? window.CSS.escape(s) : s
// a selector for one element: #id, else tag.classes, with :nth-child(n) when that matches more than it
function guessOne(t) {
  if (t.id) return '#' + esc(t.id)
  const s = t.tagName.toLowerCase() + [...t.classList].map(c => '.' + esc(c)).join('')
  const p = t.parentElement
  if (!p || document.querySelectorAll(s).length < 2) return s
  return s + ':nth-child(' + ([...p.children].indexOf(t) + 1) + ')'
}
// a selector for exactly the elements a tween moves. Several: a class they all share (or tag.classes) that
// matches exactly them; none: the selector of one of them (el, the picked one) and how many it covers
function guess(ts, el) {
  if (ts.length < 2) return { sel: guessOne(ts[0]), note: '' }
  const same = s => { const all = document.querySelectorAll(s); return all.length === ts.length && ts.every(t => [...all].includes(t)) }
  const shared = [...ts[0].classList].filter(c => ts.every(t => t.classList.contains(c)))
  const tag = ts[0].tagName.toLowerCase(), oneTag = ts.every(t => t.tagName === ts[0].tagName)
  const tries = shared.map(c => '.' + esc(c))
  if (oneTag) tries.push(...shared.map(c => tag + '.' + esc(c)), tag + shared.map(c => '.' + esc(c)).join(''))
  for (const s of tries) if (same(s)) return { sel: s, note: '' }
  return { sel: guessOne(el && ts.includes(el) ? el : ts[0]), note: ': matches 1 of ' + ts.length + ' targets' }
}

// what goes in copied code: plain values only (an element or a class instance is not code); functions stay
// (codeFor prints them as a comment)
const isPlain = v => v == null || typeof v !== 'object' || Array.isArray(v) || Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null
// copies: original -> its copy, so a value that holds itself gives a copy that holds itself (codeFor prints
// that as a comment); past 10 levels the value is passed as it is (codeFor stops there too)
function plain(v, copies = new Map(), d = 0) {
  if (!v || typeof v !== 'object') return v
  if (copies.has(v)) return copies.get(v)
  if (d > 10) return v
  if (Array.isArray(v)) {
    const a = []; copies.set(v, a)
    for (const x of v) if (isPlain(x)) a.push(plain(x, copies, d + 1))
    return a
  }
  const o = {}; copies.set(v, o)
  for (const k in v) if (isPlain(v[k])) o[k] = plain(v[k], copies, d + 1)
  return o
}

// keys the panel changed on a tween: always printed
const tweaked = new WeakMap()

// a tween as the code the user wrote, as it is now: its props, then the options the user gave (vars also holds
// the global defaults and the sequence's defaults: a key equal to those is left out), plus what was tweaked;
// el: the picked element, for the selector when no selector matches every target
export function codeOf(tw, el) {
  const v = tw.vars, out = {}, t = tweaked.get(tw)
  const defs = (tw._parent && tw._parent._defaults) || {}
  for (const k in tw._props) if (isPlain(tw._props[k])) out[k] = plain(tw._props[k])
  for (const k in v) {
    if (k in out || v[k] === undefined || !isPlain(v[k])) continue
    const dflt = k in defs ? defs[k] : GLOBAL[k]
    if (!(t && t.has(k)) && (k in defs || k in GLOBAL) && v[k] === dflt) continue
    out[k] = plain(v[k])
  }
  const ts = tw._targets || [], els = ts.length && ts.every(t => t && t.nodeType === 1)
  let pos = null
  const p = tw._parent
  if (p) {
    const at = R(tw._start - tw._delay)
    pos = Object.keys(p.labels).find(k => p.labels[k] === at)
    if (pos == null) pos = at
  }
  const g = els ? guess(ts, el) : null
  const code = codeFor({ mode: tw._mode, target: g ? g.sel : '@@target', vars: out, pos, inSequence: !!p })
  return g ? code + ' // selector guessed by devtools' + g.note : code.replace("'@@target'", 'target /* not an element */')
}

// a keyframe track's value at its first (0) or last (1) point
const mixEnd = (kf, at = 1) => { const x = kf[at ? kf.length - 1 : 0][1]; return mix(x, x, 1) }
const label = e => e.name + ' · ' + e.kind + (e.zone ? ' · scroll' : ' · ' + fmt(e.anim.duration) + 's')
const stateOf = a => _dead(a) ? 'killed' : a.paused ? 'paused' : a.isActive() ? 'playing' : 'done'
const rowProps = c => {
  if (c.children) return 'sequence'
  if (!c._props) return 'call'
  const lag = c.vars && typeof c.vars.lag === 'number' ? ' · lag ' + c.vars.lag : ''
  return Object.keys(c._props).join(', ') + lag
}

// ---- scroll zones as text ----
const DEF_FROM = { element: 'top', screen: 'bottom' }, DEF_TO = { element: 'bottom', screen: 'top' }
const spec = (v, d) => v == null ? d.element + ' ' + d.screen : typeof v === 'function' ? 'function' : typeof v === 'object' ? (v.element ?? d.element) + ' ' + (v.screen ?? d.screen) : String(v)
const zoneName = z => (z.el ? elName(z.el) : 'scroll zone') + (z.vars.pin ? ' · pinned' : '')
const zoneRange = z => spec(z.vars.from ?? (z.vars.pin ? 'top top' : undefined), DEF_FROM) + ' → ' + spec(z.vars.to, DEF_TO)
const STATES = ['waiting', 'active', 'done']
const STATE_COLOR = { waiting: '#6f6b5f', active: '#fff447', done: '#a9a597', off: '#6f6b5f' }
function zoneState(z) {
  const st = z._off ? 'off' : STATES[z._state] || 'waiting'
  if (st !== 'active') return st
  const dir = z._x ? (z.direction > 0 ? 'right' : 'left') : (z.direction > 0 ? 'down' : 'up')
  return st + ' · ' + z.progress.toFixed(2) + ' · ' + dir
}
// snap points, 0…1: a step or a list (functions and labels are known only when snapping)
function snaps(v) {
  const to = v && typeof v === 'object' && !Array.isArray(v) ? v.to : v
  if (Array.isArray(to)) return to.filter(x => typeof x === 'number' && x >= 0 && x <= 1)
  if (typeof to === 'number' && to > 0) { const out = []; for (let i = 0; i * to <= 1 + 1e-9 && i <= 100; i++) out.push(i * to); return out }
  return []
}
const BUDGET = 1000 / 60, PHASES = ['read', 'animations', 'update', 'flush', 'render']

export function mount() {
  return own(() => build())
}

function build() {
  const host = document.createElement('mugitu-devtools')
  host.setAttribute('data-mugitu-devtools', '')
  // inline and !important: page CSS (div{position:relative}, *{transition:…}) cannot move it. No layout or paint
  // containment and no transform on the host: the picked element's outline is position:fixed against the viewport
  // (the panel inside it is contained instead)
  const HOST = { position: 'fixed', left: '16px', right: '16px', bottom: '16px', top: 'auto', width: 'auto', height: '470px',
    'z-index': '2147483000', display: 'block', margin: '0', padding: '0', transition: 'none', animation: 'none', contain: 'size style',
    transform: 'none', filter: 'none', 'will-change': 'auto' }
  for (const k in HOST) host.style.setProperty(k, HOST[k], 'important')
  const root = host.attachShadow({ mode: 'open' })
  const saved = new Map() // animation -> { ts, paused } as before the panel first touched it
  let engineTs = null // engine.timeScale before "All on the page" changed it; null: untouched
  let entries = [], sel = null, inspected = null, current = 'timeline'
  let picked = null, picking = null, insp = null, hlOn = null, copied = 0 // insp: the live parts of the inspector view
  let range = null // { anim, a, b }
  let allSpeed = 1, allPaused = false, frameN = 0, sig = '', allSig = '', fpsAt = 0
  let head = null, clock = null, zone = null, ruler = null, allRows = null
  let fview = null, zview = null, wview = null // the live parts of the frame, scroll and warnings views
  let watching = false // layout watched for the frame tab
  const marked = new Map() // zone -> its vars.markers before the panel toggled them

  const touch = a => { if (!saved.has(a)) saved.set(a, { ts: a.timeScale, paused: a.paused }) }
  const one = () => sel && sel !== 'all' ? sel.anim : null
  const touchEngine = () => { if (engineTs == null) engineTs = engine.timeScale }
  const untouchEngine = () => { if (engineTs != null) { engine.timeScale = engineTs; engineTs = null } allPaused = false }
  const refresh = () => { entries = devtools.list() }

  // ---- top bar ----
  const select = h('select', { 'aria-label': 'Animation', onchange: () => {
    const v = select.value
    panel.select(v === 'all' ? 'all' : entries[+v] || null)
  } })
  const btn = (cls, label, text, act) => h('button.' + cls, { type: 'button', 'aria-label': label, onclick: act }, text)
  const bStart = btn('start', 'Back to start', '|◂', () => panel.seek(0))
  const bPlay = btn('play', 'Pause', 'II', () => panel.playPause())
  const bStep = btn('step', 'Next frame', '▸|', () => panel.step())
  const bLoop = h('button.loop', { type: 'button', 'aria-pressed': 'false', onclick: () => {
    const a = one(); if (!a) return
    range ? panel.loop(null) : panel.loop(0, span(a))
  } }, 'Loop')
  const speedBtns = SPEEDS.map(x => h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => panel.speed(x) }, x + '×'))
  const fps = h('span.fps', null, '— fps'), lay = h('span.lay', { title: 'Layout reads this frame, counted while the Frame tab is shown' }, '— layouts'), wcount = h('span.wcount', null, '0 warnings')
  const top = h('header.top', null,
    h('span.logo', null, Object.assign(h('span'), { innerHTML: LOGO }).firstChild, 'devtools'),
    h('label.pick', null, 'Animation', select),
    h('div.ctl', null, bStart, bPlay, bStep, bLoop),
    h('div.speeds', { role: 'group', 'aria-label': 'Speed' }, speedBtns),
    h('div.stats', null, fps, lay, wcount, h('button.close', { type: 'button', 'aria-label': 'Close devtools', title: 'Close (Alt+Shift+D)', onclick: _userClose }, '×'))
  )

  // ---- tabs ----
  const tabBtns = {}
  const tabs = h('div.tabs', { role: 'tablist' }, TABS.map(t => tabBtns[t] = h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', onclick: () => panel.tab(t) }, TAB_NAME[t])))
  const body = h('div.body', { role: 'tabpanel' })
  const shell = h('div.panel', null, top, tabs, body)
  const hl = h('div.hl', { hidden: true })
  root.append(h('style', null, CSS), hl, shell) // the outline under the panel

  // ---- the outline on the page: one layout read, at pick time and on scroll or resize (events, never a frame job) ----
  function outline(el) {
    hlOn = el && el.isConnected ? el : null
    prop(hl, 'hidden', !hlOn)
    if (!hlOn) return
    const r = hlOn.getBoundingClientRect()
    css(hl, 'left', r.left - 2 + 'px'); css(hl, 'top', r.top - 2 + 'px')
    css(hl, 'width', r.width + 4 + 'px'); css(hl, 'height', r.height + 4 + 'px')
  }
  const reoutline = () => { if (hlOn) outline(hlOn) }
  addEventListener('scroll', reoutline, { capture: true, passive: true })
  addEventListener('resize', reoutline, { passive: true })

  // crosshair: the next click on the page picks what is under the pointer and never reaches the page;
  // Escape cancels; clicks in the panel are the panel's
  const inPanel = e => (e.composedPath ? e.composedPath() : []).includes(host)
  function startPicking() {
    if (picking) return
    const block = e => { e.preventDefault(); e.stopImmediatePropagation() }
    const on = {
      click: e => { if (inPanel(e)) return; block(e); const t = e.composedPath()[0]; stopPicking(); if (t && t.nodeType === 1) panel.pick(t) },
      pointermove: e => { if (!inPanel(e)) { const t = e.composedPath()[0]; if (t !== hlOn && t && t.nodeType === 1) outline(t) } },
      keydown: e => { if (e.key === 'Escape') { block(e); stopPicking() } }
    }
    for (const k of ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'auxclick', 'dblclick', 'contextmenu']) on[k] = e => { if (!inPanel(e)) block(e) }
    for (const k in on) addEventListener(k, on[k], true)
    const cursor = h('style', { 'data-mugitu-devtools': '' }, '*{cursor:crosshair!important}')
    document.head.append(cursor)
    picking = { on, cursor }
    if (insp) { attr(insp.pickb, 'aria-pressed', 'true'); text(insp.pickb, 'Click an element · Esc') }
  }
  function stopPicking() {
    if (!picking) return
    for (const k in picking.on) removeEventListener(k, picking.on[k], true)
    picking.cursor.remove()
    picking = null
    if (insp) { attr(insp.pickb, 'aria-pressed', 'false'); text(insp.pickb, '⌖ Pick') }
    outline(current === 'inspector' ? subject() : null)
  }
  // the element the inspector is about: the one picked, else the inspected tween's first target
  const subject = () => picked || (inspected && inspected.anim._targets && inspected.anim._targets.find(t => t && t.nodeType === 1)) || null

  function options() {
    select.replaceChildren(
      ...entries.map((e, i) => h('option', { value: String(i) }, label(e))),
      h('option', { value: 'all' }, 'All on the page (' + entries.length + ')')
    )
    if (!entries.length && sel !== 'all') select.replaceChildren(h('option', { value: '' }, 'Nothing is animating'))
    select.value = sel === 'all' ? 'all' : sel ? String(entries.findIndex(e => e.anim === sel.anim)) : ''
  }

  function controls() {
    const a = one(), all = sel === 'all'
    for (const b of [bStart, bStep, bLoop]) prop(b, 'disabled', !a)
    prop(bPlay, 'disabled', !a && !all)
    const playing = a ? !a.paused && a.isActive() : all ? !allPaused : false
    text(bPlay, playing ? 'II' : '▶')
    attr(bPlay, 'aria-label', playing ? 'Pause' : 'Play')
    attr(bLoop, 'aria-pressed', range ? 'true' : 'false')
    text(bLoop, range ? 'Loop ' + fmt(range.a) + '–' + fmt(range.b) + 's' : 'Loop')
    const sp = a ? a.timeScale : all ? allSpeed : null
    speedBtns.forEach((b, i) => { prop(b, 'disabled', !a && !all); attr(b, 'aria-pressed', String(SPEEDS[i] === sp)) })
  }

  // ---- timeline ----
  function timeline() {
    head = clock = zone = ruler = allRows = null
    allSig = ''
    if (sel === 'all') {
      allRows = h('div.all')
      allList()
      return [allRows, h('p.hint', null, 'Pause and speed apply to the whole page · pick one animation to scrub, step or loop it')]
    }
    if (!sel) return h('div.empty', null, h('b', null, 'Nothing is animating'), 'Animations show up here as soon as they start.')
    const a = sel.anim, D = span(a)
    const kids = a.children ? a.children : [a]
    ruler = h('div.ruler', { onpointerdown: drag })
    const step = stepFor(D)
    for (let i = 0; i * step <= D + 1e-9; i++) {
      const x = i * step / D
      ruler.append(h('span.tick' + (x > 0.95 ? '.last' : ''), { style: 'left:' + pct(x) }, fmt(i * step) + (i ? '' : 's')))
    }
    for (const k in a.labels || {}) ruler.append(h('span.lab', { style: 'left:' + pct(clamp(a.labels[k] / D, 0, 1)) }, '▾ ' + k))
    zone = h('span.zone', { hidden: true })
    ruler.append(zone)
    clock = h('span.clock')
    const rows = kids.map((c, i) => {
      const e = c === a ? sel : sel.children.find(x => x.anim === c)
      const left = c === a ? 0 : clamp((c._start || 0) / D, 0, 1)
      const w = clamp(c.totalDuration / D, 0, 1 - left)
      const cls = c._props || c.children ? '' : '.call'
      return [
        h('span.name', { title: e ? e.name + (e.where ? ' · ' + e.where : '') : 'call()' }, e ? e.name : 'call()'),
        h('div.lane', null, h('button.bar' + cls, {
          type: 'button', style: 'left:' + pct(left) + ';width:' + pct(w) + (cls ? '' : ';background:' + COLORS[i % 3]),
          title: rowProps(c), onclick: () => { inspected = e || null; picked = null; panel.tab('inspector') }
        }, h('span', null, rowProps(c))))
      ]
    })
    head = h('div.head', null, h('i', { onpointerdown: drag }))
    paint()
    return [
      h('div.tl', null, clock, ruler, rows, h('div.over', null, head)),
      h('p.hint', null, 'Drag the playhead to scrub · shift-drag across the ruler to set a loop · click a bar to inspect that tween')
    ]
  }

  function allList() {
    if (!allRows) return
    const s = entries.map(e => e.name + stateOf(e.anim) + Math.round(e.anim.progress * 100)).join('|')
    if (s === allSig) return
    allSig = s
    allRows.replaceChildren(...(entries.length ? entries.map(e => {
      const st = stateOf(e.anim)
      return h('button', { type: 'button', onclick: () => panel.select(e) },
        h('span', null, e.name), h('span.k', null, e.kind), h('span.w', null, e.where || '—'),
        h('span.s' + (st === 'playing' ? '.run' : ''), null, st),
        h('span.prog', null, h('i', { style: 'width:' + pct(clamp(e.anim.progress, 0, 1)) })))
    }) : [h('div.empty', null, h('b', null, 'Nothing is animating'), 'Animations show up here as soon as they start.')]))
  }

  // pointer on the ruler or the playhead: seek (pauses); with shift on the ruler: set the loop
  function drag(ev) {
    const a = one(); if (!a || !ruler) return
    ev.preventDefault()
    const r = ruler.getBoundingClientRect(), D = span(a) // an event, not the engine's frame
    const at = x => clamp((x - r.left) / (r.width || 1), 0, 1) * D
    const el = ev.currentTarget, id = ev.pointerId
    const t0 = at(ev.clientX), looping = ev.shiftKey && el === ruler
    const move = e => looping ? panel.loop(Math.min(t0, at(e.clientX)), Math.max(t0, at(e.clientX))) : panel.seek(at(e.clientX))
    // the element keeps the pointer; up, cancel or a lost capture all end the drag
    const end = e => {
      el.removeEventListener('pointermove', move)
      for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.removeEventListener(k, end)
      if (e.type === 'pointerup' && looping && Math.abs(at(e.clientX) - t0) < D / 100) panel.loop(null)
    }
    try { el.setPointerCapture(id) } catch {}
    el.addEventListener('pointermove', move)
    for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(k, end)
    if (!looping) panel.seek(t0)
  }

  // the playhead, the clock and the loop zone, from the animation's time (no layout read)
  function paint() {
    const a = one(); if (!a || !head) return
    const D = span(a)
    css(head, 'left', pct(clamp(a.time / D, 0, 1)))
    text(clock, fmt(a.time) + ' / ' + fmt(D) + 's')
    prop(zone, 'hidden', !range)
    if (range) { css(zone, 'left', pct(range.a / D)); css(zone, 'width', pct((range.b - range.a) / D)) }
  }

  // ---- frame: the last 120 frames against the budget, this frame by phase, the last forced layout ----
  function frameView() {
    const bars = Array.from({ length: 120 }, () => h('span'))
    const ph = PHASES.map(k => ({ k, ms: h('span.ms'), bar: h('i') }))
    const forced = h('div.forced')
    fview = { bars, ph, forced, key: null }
    framePaint()
    return h('div.frame', null,
      h('div.card', null,
        h('div.chead', null, h('b', null, 'Last 120 frames'), h('span.mono', null, 'budget 16.6 ms')),
        h('div.chart', { role: 'img', 'aria-label': 'Frame times of the last 120 frames' }, bars, h('i.budget')),
        h('div.legend.mono', null, h('span', null, h('i', { style: 'background:#fff447' }), 'ok'), h('span', null, h('i', { style: 'background:#e02bd1' }), 'forced layout'))),
      h('div.card.phases.mono', null, h('b', { style: "font-family:'Schibsted Grotesk',system-ui,sans-serif;font-size:13px" }, 'This frame, by phase'),
        ph.map(p => h('div.ph', null, h('span.sub', null, p.k), h('span.pbar', null, p.bar), p.ms)), forced))
  }
  // a few times a second (from the frame job): heights rounded to 1%, so a steady page writes nothing
  function framePaint() {
    if (!fview) return
    const f = devtools.frame(), H = f.history, skip = 120 - H.length
    fview.bars.forEach((b, i) => {
      const x = H[i - skip]
      css(b, 'height', x ? Math.round(clamp(x.ms / (2 * BUDGET), 0, 1) * 100) + '%' : '0%')
      css(b, 'background', !x ? 'transparent' : x.forced ? '#e02bd1' : '#fff447')
      css(b, 'minHeight', x ? '2px' : '0')
    })
    for (const p of fview.ph) {
      const v = Math.max(0, f.phases[p.k] || 0)
      text(p.ms, v.toFixed(1) + ' ms')
      css(p.bar, 'width', Math.round(clamp(v / BUDGET, 0, 1) * 100) + '%') // against the frame budget
      // reads in the animations gap (a tween's onUpdate) count as update reads
      const hit = f.layoutReads[p.k === 'animations' ? 'update' : p.k] > 0 && p.k !== 'read' && p.k !== 'flush'
      css(p.bar, 'background', hit ? '#e02bd1' : '#fff447')
    }
    const lf = f.lastForced, key = lf ? lf.phase + lf.prop + lf.where : ''
    if (key === fview.key) return
    fview.key = key
    attr(fview.forced, 'class', 'forced' + (lf ? '' : ' none'))
    fview.forced.replaceChildren(...(lf
      ? ['Layout forced in ', h('b', null, lf.phase), ': ' + lf.prop + ' read outside the read phase' + (lf.where ? ' · ' + lf.where : '')]
      : ['No forced layout since the panel opened.']))
  }

  // ---- scroll: every live zone, its range, progress, state and snap points ----
  function scrollView() {
    const zs = devtools.zones(), mk = !!optionHandler('markers')
    zview = { zs, rows: [] }
    if (!zs.length) return h('div.empty', null, h('b', null, 'No scroll zones'), 'Zones made with scroll or scrollZone show up here.')
    const out = h('div.zones.mono', null, zs.map(z => {
      const fill = h('i'), state = h('span'), mkb = h('button.mk', { type: 'button', 'aria-pressed': String(!!z.vars.markers), disabled: !mk,
        title: mk ? 'Show where the zone starts and ends' : 'Markers need the markers module', onclick: () => panel.markers(z, !z.vars.markers) }, mk ? 'markers' : "import 'mugitu/markers'")
      zview.rows.push({ z, fill, state, mkb })
      return h('div.zrow', null,
        h('div', { style: 'min-width:0' }, h('div.zn', { title: zoneName(z) }, zoneName(z)), h('div.zr', { title: zoneRange(z) }, zoneRange(z))),
        h('div.track', null, fill, snaps(z.vars.snap).map(x => h('b', { style: 'left:' + pct(x) }))),
        state,
        h('div.zb', null,
          h('button', { type: 'button', onclick: () => panel.scrollToZone(z, false) }, 'to start'),
          h('button', { type: 'button', onclick: () => panel.scrollToZone(z, true) }, 'to end'),
          mkb))
    }))
    zonePaint()
    return out
  }
  // each frame on the scroll tab, from the zones' own numbers (no layout read); writes only on change
  function zonePaint() {
    if (!zview) return
    for (const r of zview.rows) {
      const st = zoneState(r.z)
      css(r.fill, 'width', (Math.round(r.z.progress * 1000) / 10) + '%')
      text(r.state, st)
      css(r.state, 'color', STATE_COLOR[st.split(' ')[0]])
      attr(r.mkb, 'aria-pressed', String(!!r.z.vars.markers))
    }
  }
  // zones made or killed since the view was built: build it again
  function rezone() {
    if (!zview) return
    const now = devtools.zones(), was = zview.zs
    if (now.length !== was.length || now.some((z, i) => z !== was[i])) show()
  }
  // markers on or off for a zone, drawn by mugitu/markers (an event, never a frame job)
  function drawMarkers(z, on) {
    const draw = optionHandler('markers')
    if (!draw || z._dead) return
    if (on) {
      if (!z.vars.markers) z.vars.markers = true
      const sc = z._sc, win = sc === window
      draw(z, win ? (z._x ? innerWidth : innerHeight) : (z._x ? sc.clientWidth : sc.clientHeight))
    } else {
      z.vars.markers = false
      if (z._m) { z._m.forEach(e => e.remove()); z._m = null }
      if (z._mp != null) { z._sc.style.position = z._mp; z._mp = null }
    }
  }

  // ---- warnings: a row each, then the reduced-motion switch ----
  function warningsView() {
    wview = { list: h('div.rows'), sig: null }
    warnPaint(devtools.warnings())
    const box = h('input', { type: 'checkbox', onchange: () => devtools.reducedMotion(box.checked) })
    box.checked = devtools.reducedMotion()
    wview.box = box
    return [wview.list, h('label.rm', null, box, 'Simulate reduced motion'),
      h('p.hint', null, "CSS @media can't be simulated from the page: use your browser's rendering settings.")]
  }
  function warnPaint(ws) {
    if (!wview) return
    prop(wview.box || {}, 'checked', devtools.reducedMotion())
    const sig = ws.map(w => w.level + w.title + w.hint + w.where + w.count).join('|')
    if (sig === wview.sig) return
    wview.sig = sig
    wview.list.replaceChildren(...(ws.length ? ws.map(w => h('div.warn', null,
      h('span.dot', { style: 'background:' + (w.level === 'info' ? '#fff447' : '#e02bd1') }),
      h('div', null, h('div', { style: 'font-weight:600' }, w.title + (w.count > 1 ? ' ×' + w.count : '')), h('div.sub', null, w.hint)),
      h('span.where.mono', null, w.where || ''))) : [h('div.empty', null, h('b', null, 'No warnings'), 'Common mistakes in what is running show up here.')]))
  }

  const views = { timeline, inspector, frame: frameView, scroll: scrollView, warnings: warningsView }
  // same: a rebuild for the same subject (from a frame job) keeps the outline as it is, with no layout read
  const show = same => { clearTimeout(copied); insp = fview = zview = wview = null; body.replaceChildren(...[views[current]()].flat()); if (!same) outline(current === 'inspector' ? subject() : null) }

  // ---- inspector ----
  function inspector() {
    const pickb = h('button.pickb', { type: 'button', 'aria-pressed': String(!!picking), onclick: () => picking ? stopPicking() : startPicking() }, picking ? 'Click an element · Esc' : '⌖ Pick')
    const el = subject()
    if (!inspected && !el) {
      insp = { pickb, list: [] }
      return h('div.empty', null, h('b', null, 'Nothing picked'), 'Pick an element on the page, or click a bar in the timeline. ', pickb)
    }
    const a = inspected && inspected.anim
    const list = listFor(el)
    const sub = (picked ? 'Picked with the crosshair' : 'From the timeline') + ' · ' + list.length + (list.length === 1 ? ' tween moves it' : ' tweens move it')
    const first = h('div.card', null,
      h('div.ihead', null, h('span.sel.mono', { title: el ? guessOne(el) : '' }, el ? guessOne(el) : inspected.name), pickb),
      h('div.sub', { style: 'margin-top:-6px' }, sub),
      h('div.tws.mono', null, list.map(e => h('button', { type: 'button', 'aria-pressed': String(e === inspected || (inspected && e.anim === inspected.anim)), onclick: () => { inspected = e; show() } },
        h('span', null, (e.parent ? e.parent.name + ' › ' : '') + (e.kind === 'tween' ? modeName(e.anim._mode) : 'sequence') + (e.where ? ' · ' + e.where : '')),
        h('span', null, fmt(e.anim.duration) + 's')))))
    insp = { pickb, anim: a, rows: [], inited: !!(a && a._tracks), list: list.map(e => e.anim), at: el && a && a._targets ? Math.max(0, a._targets.indexOf(el)) : 0 }
    if (!a || inspected.kind !== 'tween') {
      if (a) first.append(h('div.mono.sub', null, rowProps(a)))
      return h('div.insp', null, first)
    }
    // per prop, on the subject: the value now and the end value (read from the tween's own tracks, not the page)
    const vals = h('div.vals.mono')
    if (a._tracks) {
      for (const tr of a._all()) {
        if (tr.render || (el && tr.t !== el && a._targets.includes(el))) continue
        const end = !tr.kf ? tr.b : mixEnd(tr.kf)
        const now = h('span'), row = { tr, now, end: num(end) }
        insp.rows.push(row)
        vals.append(h('span.k', null, tr.k), h('span', null, now, ' → ' + row.end))
      }
    } else for (const k in a._props) vals.append(h('span.k', null, k), h('span', null, '— → ' + num(a._props[k])))
    first.append(vals)
    // the curve, 60 points, and a dot where the tween is
    const ease = a._ease, P = []
    for (let i = 0; i < 60; i++) { const p = i / 59; P.push((i ? 'L' : 'M') + (10 + 180 * p).toFixed(1) + ' ' + (120 - 110 * ease(p)).toFixed(1)) }
    const NS = 'http://www.w3.org/2000/svg', svg = (tag, at) => { const n = document.createElementNS(NS, tag); for (const k in at) n.setAttribute(k, at[k]); return n }
    const ename = typeof a.vars.easing === 'string' ? a.vars.easing : typeof a.vars.easing === 'function' ? 'custom' : GLOBAL.easing
    const dot = svg('circle', { r: 6, fill: '#e02bd1' })
    const curve = svg('svg', { class: 'curve', viewBox: '0 0 200 130', role: 'img', 'aria-label': ename + ' curve' })
    curve.append(svg('path', { d: 'M10 120 H190 M10 120 V10', stroke: '#2b2a24', fill: 'none' }), svg('path', { class: 'curve', d: P.join(''), stroke: '#fff447', 'stroke-width': 3, fill: 'none' }), dot)
    insp.dot = dot
    const second = h('div.card', null, h('div.ihead', null, h('b', null, 'Easing'), h('span.ename.mono', null, ename)), curve,
      h('a', { href: 'https://mugitu.js.org/tools/easing', target: '_blank', rel: 'noopener' }, 'Open in the easing editor'))
    // tweak: duration and delay, live; the code below follows
    const D = a._each != null ? a._each : a._dur
    const slider = (name, v, max) => {
      const out = h('output.mono', null, fmt(v) + 's')
      const input = h('input', { type: 'range', min: name === 'duration' ? '0.05' : '0', max: String(max), step: '0.05', value: String(v), 'aria-label': name,
        oninput: () => panel.tweak(inspected, { [name]: +input.value }) })
      insp[name] = { input, out }
      return h('label.tw', null, name, input, out)
    }
    insp.code = h('pre.code.mono', null, codeOf(a, el))
    insp.copyb = h('button.copy', { type: 'button', onclick: () => panel.copy(inspected) }, 'Copy code')
    const third = h('div.card', null, h('b', null, 'Tweak'),
      slider('duration', D, Math.max(2, Math.ceil(D * 2))), slider('delay', a._delay, Math.max(1, Math.ceil(a._delay * 2))),
      insp.code, insp.copyb)
    live()
    return h('div.insp', null, first, second, third)
  }

  // the tweens shown for an element; the inspected one stays while it lives, even finished (a finished
  // tween leaves the element's registry)
  function listFor(el) {
    const list = el ? tweensOf(el) : []
    if (inspected && !list.some(e => e.anim === inspected.anim)) list.push(inspected)
    return list
  }

  // the inspector's moving parts, from the tween's own state (no layout read); each write only on change
  function live() {
    const a = insp && insp.anim
    if (!a || !insp.dot) return
    if (!!a._tracks !== insp.inited) { show(true); return } // it started: its tracks exist now
    for (const r of insp.rows) {
      const tr = r.tr
      const v = tr.direct ? tr.t[tr.k] : tr.last !== undefined ? tr.last : !tr.kf ? tr.a : mixEnd(tr.kf, 0)
      text(r.now, num(v))
    }
    let p = a.progress
    if (a._each != null) p = a._each ? clamp((a.time - (a._offsets[insp.at] || 0)) / a._each, 0, 1) : 1
    p = clamp(p, 0, 1)
    attr(insp.dot, 'cx', (10 + 180 * p).toFixed(1))
    attr(insp.dot, 'cy', (120 - 110 * a._ease(p)).toFixed(1))
  }

  function stats() {
    const f = devtools.frame(), n = f.layoutReads.read + f.layoutReads.update + f.layoutReads.render
    const now = performance.now()
    if (now - fpsAt > 500) { fpsAt = now; text(fps, (f.fps ? Math.round(f.fps) : '—') + ' fps') } // a readout, twice a second
    text(lay, (_watching() ? n : '—') + (n === 1 && _watching() ? ' layout' : ' layouts')) // counted only while watched
    const ws = devtools.warnings(), w = ws.length
    warnPaint(ws)
    text(wcount, w + (w === 1 ? ' warning' : ' warnings'))
    attr(wcount, 'class', 'wcount' + (w > 0 ? ' on' : ''))
    text(tabBtns.warnings, 'Warnings' + (w ? ' ' + w : ''))
  }

  // the list changed (an animation started or left): new options, and a pick if there was none
  function sync() {
    refresh()
    const s = entries.map(e => e.name + e.kind).join('|') + entries.length
    if (sel && sel !== 'all' && !entries.some(e => e.anim === sel.anim)) { range = null; sel = entries[0] || null; if (current === 'timeline') show() }
    else if (!sel && entries.length) { sel = entries[0]; if (current === 'timeline') show() }
    if (s !== sig) { sig = s; options() }
    allList()
    if (current === 'inspector') restale()
  }

  // the inspector follows kills and new tweens on its element: a killed tween leaves it, a new one joins
  // (compared by identity, every 15 frames; a rebuild here reads no layout)
  function restale() {
    if (!insp) return
    if (inspected && _dead(topOf(inspected.anim))) inspected = null
    const el = subject()
    if (el && !inspected) inspected = tweensOf(el)[0] || null
    const now = listFor(el).map(e => e.anim), was = insp.list
    if (now.length === was.length && now.every((a, i) => a === was[i]) && (!!inspected === !!insp.anim)) return
    show(true)
    if (!subject()) outline(null)
  }

  // ---- jobs: the loop after the animations advance, the drawing in render. Both catch: a throw here would
  // stop the engine's frame loop, and every animation of the page with it ----
  const offLoop = engine.add(safe(() => {
    if (!range) return
    const a = range.anim
    if (!a.paused && (a.totalTime >= range.b - 1e-9 || !a.isActive())) a.seek(range.a)
  }), 'update')
  const offDraw = engine.add(safe(() => {
    paint(); controls()
    if (current === 'inspector') live()
    if (current === 'scroll') zonePaint()
    if (++frameN % 15 === 0) {
      sync(); stats()
      framePaint(); rezone()
    }
  }), 'render')

  const panel = {
    root,
    select(e) {
      if (e !== 'all' && e && !entries.some(x => x.anim === e.anim)) refresh()
      if (range && (e === 'all' || !e || e.anim !== range.anim)) range = null
      // leaving "All on the page" gives the page its engine speed back; entering starts from it
      if (sel === 'all' && e !== 'all') untouchEngine()
      if (sel !== 'all' && e === 'all') { allSpeed = engine.timeScale; allPaused = false }
      sel = e === 'all' ? 'all' : e || null
      options(); controls()
      if (current === 'timeline') show()
    },
    tab(name) {
      if (!views[name]) return
      current = name
      // layout reads are counted only while the frame tab shows them (and left alone if someone else turned it on)
      if (name === 'frame' && !watching && !_watching()) { watchLayout(true); watching = true }
      else if (name !== 'frame' && watching) { watchLayout(false); watching = false }
      for (const t of TABS) attr(tabBtns[t], 'aria-selected', String(t === name))
      show()
    },
    seek(t) {
      const a = one(); if (!a) return
      touch(a)
      a.pause()
      a.seek(clamp(t, 0, a.totalDuration === Infinity ? span(a) : a.totalDuration))
      paint(); controls()
    },
    loop(a, b) {
      const an = one()
      if (a == null || !an) { range = null; paint(); controls(); return }
      if (b < a) [a, b] = [b, a]
      range = { anim: an, a: Math.max(0, a), b: Math.max(a, b) }
      if (an.totalTime < range.a || an.totalTime > range.b) an.seek(range.a)
      paint(); controls()
    },
    speed(x) {
      const a = one()
      if (a) { touch(a); a.timeScale = x }
      else if (sel === 'all') { touchEngine(); allSpeed = x; if (!allPaused) engine.timeScale = x }
      controls()
    },
    playPause() {
      const a = one()
      if (a) {
        touch(a)
        if (!a.paused && a.isActive()) a.pause()
        else if (a.totalTime >= a.totalDuration && !range) a.restart()
        else a.resume()
      } else if (sel === 'all') {
        touchEngine()
        allPaused = !allPaused
        engine.timeScale = allPaused ? 0 : allSpeed
      }
      controls()
    },
    step() {
      const a = one(); if (!a) return
      panel.seek(a.totalTime + 1 / 60)
    },
    // the inspector on an element: the tweens that move it, the first one open
    pick(el) {
      picked = el || null
      const list = picked ? tweensOf(picked) : []
      inspected = list[0] || null
      panel.tab('inspector')
    },
    startPicking,
    // scrolls the zone's scroller to where the zone starts (or ends): the browser's own scroll, at once
    // (devtools does not load mugitu/scroll, and a jump works with the page paused)
    scrollToZone(z, end) {
      const sc = z._sc, to = end ? z.end : z.start
      if (sc && sc.scrollTo) sc.scrollTo({ [z._x ? 'left' : 'top']: to, behavior: 'instant' })
    },
    // the zone's markers on or off; close puts back what the page had
    markers(z, on) {
      if (!optionHandler('markers') || z._dead) return
      if (!marked.has(z)) marked.set(z, z.vars.markers)
      if (on && marked.get(z)) z.vars.markers = marked.get(z) // the page's own options (colors, indent)
      drawMarkers(z, on)
      zonePaint()
    },
    // a tween's own duration or delay, live: later children of its sequence stay where they are, the
    // sequences around it grow or shrink to hold it. Deliberate edits: they stay after close (copy them)
    tweak(e, { duration, delay } = {}) {
      const a = e && e.anim
      if (!a || e.kind !== 'tween') return
      let t = tweaked.get(a); if (!t) tweaked.set(a, t = new Set())
      if (duration != null && duration >= 0) {
        t.add('duration')
        if (a._each != null) { a._each = duration; a._dur = Math.max(0, ...a._offsets) + duration }
        else a._dur = duration
        a.vars.duration = duration
      }
      if (delay != null && delay >= 0) {
        t.add('delay')
        if (a._parent) a._start = R(a._start + delay - a._delay)
        a._delay = delay
        a.vars.delay = delay
      }
      for (let p = a._parent; p; p = p._parent) {
        p.children = p.children.slice().sort((x, y) => x._start - y._start)
        p._dur = p._end()
      }
      const top = topOf(a)
      if (top.paused) top.seek(top.totalTime) // a paused one shows the change now
      if (insp && insp.anim === a) {
        const D = a._each != null ? a._each : a._dur
        text(insp.duration.out, fmt(D) + 's'); prop(insp.duration.input, 'value', String(D))
        text(insp.delay.out, fmt(a._delay) + 's'); prop(insp.delay.input, 'value', String(a._delay))
        text(insp.code, codeOf(a, subject()))
      }
    },
    // the tween as code (tweaks included), to the clipboard too
    copy(e) {
      const a = e && e.anim
      if (!a || e.kind !== 'tween') return ''
      const code = codeOf(a, subject())
      try { const p = navigator.clipboard && navigator.clipboard.writeText(code); if (p) p.catch(() => {}) } catch {}
      if (insp && insp.anim === a) {
        text(insp.copyb, 'Copied')
        clearTimeout(copied); copied = setTimeout(() => insp && insp.copyb && text(insp.copyb, 'Copy code'), 1200)
      }
      return code
    },
    destroy() {
      stopPicking(); clearTimeout(copied)
      removeEventListener('scroll', reoutline, { capture: true })
      removeEventListener('resize', reoutline)
      sel = null; range = null // a drag still in progress does nothing now
      offLoop(); offDraw()
      if (intro) intro.cancel()
      if (watching) { watchLayout(false); watching = false }
      for (const [z, was] of marked) {
        if (z._dead || !!z.vars.markers === !!was) continue
        if (was) { z.vars.markers = was; drawMarkers(z, true) } else { drawMarkers(z, false); z.vars.markers = was }
      }
      marked.clear()
      untouchEngine() // only if the panel changed it
      for (const [a, s] of saved) {
        if (_dead(a)) continue
        a.timeScale = s.ts
        if (s.paused) a.pause()
        else if (a.paused) a.resume()
      }
      saved.clear()
      host.remove()
    }
  }

  refresh()
  sel = entries[0] || null
  sig = entries.map(e => e.name + e.kind).join('|') + entries.length
  options()
  panel.tab('timeline')
  stats(); controls()
  document.body.append(host)
  // the entrance is the browser's (Web Animations), not the engine's: a paused or stopped engine
  // (timeScale 0, manual) must not leave the panel invisible
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const intro = still || !shell.animate ? null
    : shell.animate([{ transform: 'translateY(24px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 250, easing: 'cubic-bezier(0.33, 1, 0.68, 1)' })
  return panel
}
