// mugitu/auto: HTML data- attributes that call the same API. A [data-world] is a physics() world, with its bodies, statics,
// sensors, links and buttons; a [data-reveal] fades in once when it scrolls into view. The page is scanned on load. Pages that change without a reload call auto.scan(root) and auto.revert(root) (no
// MutationObserver: it would cost on every page)
import { track } from './engine.js'
import { scope } from './scope.js'
import { split } from './split.js'
import { tweenFrom } from './tween.js'
import './scroll.js'
import { physics } from './world.js'

// 'gravity.y: 2200; rotate: false' → { gravity: { y: 2200 }, rotate: false }
export const parse = s => {
  const o = {}
  for (const p of (s || '').split(';')) {
    const i = p.indexOf(':')
    if (i < 0) continue
    const ks = p.slice(0, i).split('.').map(k => k.trim()), last = ks.pop(), v = p.slice(i + 1).trim()
    if ([...ks, last].some(k => k === '__proto__' || k === 'constructor' || k === 'prototype')) continue // an attribute never reaches Object.prototype
    let t = o
    for (const k of ks) t = t[k] ||= {}
    t[last] = v === 'true' ? true : v === 'false' ? false : v === '' || isNaN(v) ? v : +v
  }
  return o
}

const done = new WeakMap() // an element → { s: its scope, W: its world }
const all = (sel, root) => [...(root.matches?.(sel) ? [root] : []), ...root.querySelectorAll(sel)]

const world = st => {
  const $ = s => [...st.querySelectorAll(s)], ac = new AbortController(), signal = ac.signal
  track({ revert: () => ac.abort() })
  const o = parse(st.dataset.world), g = $('[data-grab]').length
  if (typeof o.gravity === 'number') o.gravity = { y: o.gravity } // 'gravity: 2200' is the pull down
  if (g || o.pointer) o.pointer = { ...(g && { grab: '[data-grab]' }), ...o.pointer } // pointer.* keeps data-grab
  const W = physics({ stage: st, wait: true, ...o })
  W.statics($('[data-static]'))
  for (const el of $('[data-sensor]')) W.sensor(el, { on: { change: n => { el.dataset.count = n } } })
  // a body, or the pieces of a split text, added on load, on a click on it, or when the world enters the screen
  for (const el of $('[data-body],[data-bodies]')) {
    const t = el.dataset.bodies, els = t ? split(el, t)[t] : el, go = () => signal.aborted || W.add(els), when = el.dataset.drop
    if (when === 'click') el.addEventListener('click', go, { once: true, signal })
    else if (when === 'enter') {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); go() } })
      io.observe(st); signal.addEventListener('abort', () => io.disconnect())
    } else go()
  }
  // hangs from a point of the stage, in px or % of its size
  for (const el of $('[data-link]')) {
    const L = parse(el.dataset.link), r = st.getBoundingClientRect(), [x, y] = String(L.anchor ?? '50% 0').split(/\s+/).map((v, i) => v.endsWith('%') ? parseFloat(v) / 100 * (i ? r.height : r.width) : +v)
    W.add(el); W.link([x, y || 0], el, L)
  }
  for (const b of $('[data-home]')) b.addEventListener('click', () => W.home(b.dataset.home || st), { signal })
  for (const b of $('[data-push]')) b.addEventListener('click', () => { const P = parse(b.dataset.push); W.push(P.target, P) }, { signal })
  return W
}

export const auto = {
  // once per element: a second scan finds the world the first one made
  scan(root = document) {
    for (const el of all('[data-reveal]', root)) if (!done.has(el))
      done.set(el, { s: scope(() => { const o = parse(el.dataset.reveal); tweenFrom(el, { autoAlpha: 0, y: 40, duration: 0.8, ...o, scroll: { el, once: true, ...o.scroll } }); track({ revert: () => done.delete(el) }) }) })
    return all('[data-world]', root).map(st => {
      if (!done.has(st)) { let W; const s = scope(() => { W = world(st); track({ revert: () => done.delete(st) }) }); done.set(st, { s, W }) } // an outer scope may revert it too
      return done.get(st).W
    })
  },
  revert(root = document) { for (const el of all('[data-world],[data-reveal]', root)) { done.get(el)?.s.revert(); done.delete(el) } }
}

if (typeof document !== 'undefined') document.readyState === 'loading' ? addEventListener('DOMContentLoaded', () => auto.scan(), { once: true }) : auto.scan()
