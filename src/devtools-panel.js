// mugitu/devtools: the panel. Plain DOM in a shadow root on one fixed element; it talks to the page
// only through devtools.js (list, frame, warnings) and the animations' own API. Made inside own(), so
// its own motion never lists. destroy() puts back every speed and play state it changed.
import { devtools, own, _dead } from './devtools.js'
import { engine } from './engine.js'
import { tweenFromTo } from './tween.js'

const SPEEDS = [0.1, 0.25, 0.5, 1, 2]
const TABS = ['timeline', 'inspector', 'frame', 'scroll', 'warnings']
const TAB_NAME = { timeline: 'Timeline', inspector: 'Inspector', frame: 'Frame', scroll: 'Scroll', warnings: 'Warnings' }
const COLORS = ['#fff447', '#f4f1e6', '#e02bd1']

const CSS = `
:host{all:initial;position:fixed;left:16px;right:16px;bottom:16px;height:470px;z-index:2147483000;display:block}
*{box-sizing:border-box}
.panel{contain:strict;height:100%;background:#12110f;border:1px solid #2b2a24;border-radius:18px;box-shadow:0 -20px 60px rgba(0,0,0,.6);display:flex;flex-direction:column;font:13px/1.35 'Schibsted Grotesk',system-ui,-apple-system,'Segoe UI',sans-serif;color:#f4f1e6;overflow:hidden}
.mono,select,.speeds button,.stats,.tl,.all{font-family:'JetBrains Mono',ui-monospace,SFMono-Regular,Menlo,Consolas,monospace}
button{font:inherit;cursor:pointer;color:inherit}
button:disabled{opacity:.35;cursor:default}
button:focus-visible,select:focus-visible{outline:2px solid #fff447;outline-offset:2px}
.top{display:flex;align-items:center;gap:14px;padding:12px 16px;border-bottom:1px solid #2b2a24;flex-wrap:nowrap;min-width:0}
.logo{display:flex;align-items:center;gap:8px;font-weight:900;font-size:15px;flex:none}
.pick{display:flex;align-items:center;gap:6px;color:#a9a597;min-width:0}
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
const label = e => e.name + ' · ' + e.kind + (e.zone ? ' · scroll' : ' · ' + fmt(e.anim.duration) + 's')
const stateOf = a => _dead(a) ? 'killed' : a.paused ? 'paused' : a.isActive() ? 'playing' : 'done'
const rowProps = c => {
  if (c.children) return 'sequence'
  if (!c._props) return 'call'
  const lag = c.vars && typeof c.vars.lag === 'number' ? ' · lag ' + c.vars.lag : ''
  return Object.keys(c._props).join(', ') + lag
}

export function mount() {
  return own(() => build())
}

function build() {
  const host = document.createElement('mugitu-devtools')
  host.setAttribute('data-mugitu-devtools', '')
  // inline and !important: page CSS (div{position:relative}, *{transition:…}) cannot move it
  const HOST = { position: 'fixed', left: '16px', right: '16px', bottom: '16px', top: 'auto', width: 'auto', height: '470px',
    'z-index': '2147483000', display: 'block', margin: '0', padding: '0', transition: 'none', animation: 'none', contain: 'strict' }
  for (const k in HOST) host.style.setProperty(k, HOST[k], 'important')
  const root = host.attachShadow({ mode: 'open' })
  const saved = new Map() // animation -> { ts, paused } as before the panel first touched it
  let engineTs = null // engine.timeScale before "All on the page" changed it; null: untouched
  let entries = [], sel = null, inspected = null, current = 'timeline'
  let range = null // { anim, a, b }
  let allSpeed = 1, allPaused = false, frameN = 0, sig = '', allSig = '', frameSig = '', fpsAt = 0
  let head = null, clock = null, zone = null, ruler = null, allRows = null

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
  const fps = h('span.fps', null, '— fps'), lay = h('span.lay', null, '0 layouts'), wcount = h('span.wcount', null, '0 warnings')
  const top = h('header.top', null,
    h('span.logo', null, Object.assign(h('span'), { innerHTML: LOGO }).firstChild, 'devtools'),
    h('label.pick', null, 'Animation', select),
    h('div.ctl', null, bStart, bPlay, bStep, bLoop),
    h('div.speeds', { role: 'group', 'aria-label': 'Speed' }, speedBtns),
    h('div.stats', null, fps, lay, wcount, h('button.close', { type: 'button', 'aria-label': 'Close devtools', title: 'Close (Alt+Shift+D)', onclick: () => devtools.close() }, '×'))
  )

  // ---- tabs ----
  const tabBtns = {}
  const tabs = h('div.tabs', { role: 'tablist' }, TABS.map(t => tabBtns[t] = h('button', { type: 'button', role: 'tab', 'aria-selected': 'false', onclick: () => panel.tab(t) }, TAB_NAME[t])))
  const body = h('div.body', { role: 'tabpanel' })
  root.append(h('style', null, CSS), h('div.panel', null, top, tabs, body))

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
          title: rowProps(c), onclick: () => { inspected = e || null; panel.tab('inspector') }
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

  // ---- other tabs (filled in by later versions; each has an empty state) ----
  const rows = (items, empty) => items.length ? h('div.rows', null, items) : h('div.empty', null, empty)
  const views = {
    timeline,
    inspector: () => inspected
      ? h('div.card', null, h('div.mono', { style: 'color:#e02bd1;font-weight:600' }, inspected.name),
          h('div.sub', null, inspected.kind + (inspected.where ? ' · ' + inspected.where : '')),
          h('div.mono', { style: 'margin-top:12px' }, rowProps(inspected.anim)))
      : h('div.empty', null, h('b', null, 'Nothing picked'), 'Click a bar in the timeline to inspect that tween.'),
    frame: () => {
      const f = devtools.frame(), p = f.phases
      return h('div.card.mono', null, h('b', null, 'This frame, by phase'),
        Object.keys(p).map(k => h('div', { style: 'display:flex;justify-content:space-between;margin-top:6px' }, h('span.sub', null, k), h('span', null, p[k].toFixed(1) + ' ms'))))
    },
    scroll: () => {
      const z = entries.filter(e => e.zone)
      return rows(z.map(e => h('div.card.mono', null, e.name)), [h('b', null, 'No scroll zones'), 'Animations driven by scroll show up here.'])
    },
    warnings: () => rows(devtools.warnings().map(w => h('div.warn', null,
      h('span.dot', { style: 'background:' + (w.level === 'info' ? '#fff447' : '#e02bd1') }),
      h('div', null, h('div', { style: 'font-weight:600' }, w.title), h('div.sub', null, w.hint)),
      h('span.where.mono', null, w.where || ''))), [h('b', null, 'No warnings'), 'Common mistakes in what is running show up here.'])
  }
  const show = () => body.replaceChildren(...[views[current]()].flat())

  function stats() {
    const f = devtools.frame(), n = f.layoutReads.read + f.layoutReads.update + f.layoutReads.render
    const now = performance.now()
    if (now - fpsAt > 500) { fpsAt = now; text(fps, (f.fps ? Math.round(f.fps) : '—') + ' fps') } // a readout, twice a second
    text(lay, n + (n === 1 ? ' layout' : ' layouts'))
    const w = devtools.warnings().length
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
  }

  // ---- jobs: the loop after the animations advance, the drawing in render ----
  const offLoop = engine.add(() => {
    if (!range) return
    const a = range.anim
    if (!a.paused && (a.totalTime >= range.b - 1e-9 || !a.isActive())) a.seek(range.a)
  }, 'update')
  const offDraw = engine.add(() => {
    paint(); controls()
    if (++frameN % 15 === 0) {
      sync(); stats()
      if (current === 'frame') { const k = JSON.stringify(devtools.frame().phases); if (k !== frameSig) { frameSig = k; show() } }
    }
  }, 'render')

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
    destroy() {
      sel = null; range = null // a drag still in progress does nothing now
      offLoop(); offDraw()
      if (inTween) inTween.kill()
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
  const still = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
  const inTween = still ? null : tweenFromTo(host, { y: [24, 0], opacity: [0, 1], duration: 0.25, easing: 'out3' })
  return panel
}
