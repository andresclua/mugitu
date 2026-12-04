// DOM and SVG elements: one composed transform, batched writes (one per element per frame), unit conversion.
import { addFlusher, inTick } from './engine.js'
import { parse } from './parse.js'

const TF = { x: 'px', y: 'px', z: 'px', xPercent: '%', yPercent: '%', rotate: 'deg', rotateX: 'deg', rotateY: 'deg',
  scale: '', scaleX: '', scaleY: '', skewX: 'deg', skewY: 'deg' }
const NEUTRAL = { x: 0, y: 0, z: 0, xPercent: 0, yPercent: 0, rotate: 0, rotateX: 0, rotateY: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 }
const UNITLESS = /^(opacity|zIndex|fontWeight|lineHeight|flex|flexGrow|flexShrink|order|zoom|fillOpacity|strokeOpacity|scrollTop|scrollLeft|autoAlpha)$/
const DEG = 180 / Math.PI
const r4 = x => Math.round(x * 1e4) / 1e4
const kebab = k => k.startsWith('--') ? k : k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())

const caches = new WeakMap()
const dirty = new Set()

export const isEl = t => typeof Element !== 'undefined' && t instanceof Element
const isSvg = el => typeof SVGElement !== 'undefined' && el instanceof SVGElement

function cache(el) {
  let c = caches.get(el)
  if (!c) caches.set(el, c = { tf: null, tfDirty: false, styles: new Map() })
  return c
}

function readTransform(el) {
  const tf = { ...NEUTRAL }
  const s = getComputedStyle(el).transform
  if (!s || s === 'none') return tf
  const m = new DOMMatrix(s)
  tf.x = r4(m.m41); tf.y = r4(m.m42); tf.z = r4(m.m43)
  if (m.is2D) {
    const { a, b, c, d } = m, r = Math.atan2(b, a)
    const c2 = c * Math.cos(r) + d * Math.sin(r), d2 = -c * Math.sin(r) + d * Math.cos(r)
    tf.rotate = r4(r * DEG); tf.scaleX = r4(Math.hypot(a, b)); tf.scaleY = r4(d2); tf.skewX = r4(Math.atan2(c2, d2) * DEG)
  }
  return tf
}

const tfOf = el => { const c = cache(el); return c.tf || (c.tf = readTransform(el)) }

function compose(t) {
  let s = ''
  if (t.xPercent || t.yPercent) s += `translate(${t.xPercent}%, ${t.yPercent}%) `
  if (t.z) s += `translate3d(${t.x}px, ${t.y}px, ${t.z}px) `
  else if (t.x || t.y) s += `translate(${t.x}px, ${t.y}px) `
  if (t.rotate) s += `rotate(${t.rotate}deg) `
  if (t.rotateY) s += `rotateY(${t.rotateY}deg) `
  if (t.rotateX) s += `rotateX(${t.rotateX}deg) `
  if (t.skewX || t.skewY) s += `skew(${t.skewX}deg, ${t.skewY}deg) `
  if (t.scaleX !== 1 || t.scaleY !== 1) s += `scale(${t.scaleX}, ${t.scaleY}) `
  // all zero: like the reference, a transform that does nothing but is still a transform. It keeps the
  // layer, and so the element still makes a stacking context and a containing block for fixed children
  return s.trim() || 'translate(0px, 0px)'
}

function writeEl(el) {
  const c = caches.get(el)
  if (!c) return
  if (c.tfDirty) { el.style.transform = compose(c.tf); c.tfDirty = false }
  for (const [k, v] of c.styles) {
    if (k.startsWith('--')) el.style.setProperty(k, v)
    else el.style[k] = v
  }
  c.styles.clear()
}

addFlusher(() => { for (const el of dirty) writeEl(el); dirty.clear() })

function queue(el) {
  if (inTick()) dirty.add(el)
  else writeEl(el) // outside the frame loop (set, setter, seek) the write is immediate
}

// pixels per one unit, for converting between px, %, em, rem, vw, vh; NaN when it can't be measured
function pxPer(el, k, unit) {
  switch (unit) {
    case 'px': case '': return 1
    case 'vw': return innerWidth / 100
    case 'vh': return innerHeight / 100
    case 'rem': return parseFloat(getComputedStyle(document.documentElement).fontSize)
    case 'em': return parseFloat(getComputedStyle(k === 'fontSize' ? el.parentElement || el : el).fontSize)
    case '%': {
      const p = el.parentElement
      if (!p) return NaN
      if (k === 'fontSize') return parseFloat(getComputedStyle(p).fontSize) / 100
      const vertical = /^(height|top|bottom|minHeight|maxHeight)$/.test(k)
      return (vertical ? p.clientHeight : p.clientWidth) / 100
    }
  }
  return NaN
}

const unitOf = v => { const m = /^-?[\d.]+(?:e[-+]?\d+)?([a-z%]+)$/i.exec(String(v).trim()); return m ? m[1] : null }

// SVG: attributes the element already has (r, cx, d…) stay attributes even when CSS knows the name
function attrMode(el, k) { return isSvg(el) && !k.startsWith('--') && (el.hasAttribute(k) || !(k in el.style)) }

export const dom = {
  test: isEl,

  get(el, k) {
    if (k in TF) return k === 'scale' ? tfOf(el).scaleX : tfOf(el)[k]
    const c = cache(el)
    if (c.styles.has(k)) return c.styles.get(k)
    if (k === 'autoAlpha') return parseFloat(getComputedStyle(el).opacity)
    if (k.startsWith('--')) return getComputedStyle(el).getPropertyValue(k).trim() || '0'
    if (attrMode(el, k)) { const a = el.getAttribute(k); return a == null ? '0' : a }
    if (k in el.style) return getComputedStyle(el)[k]
    return el[k]
  },

  set(el, k, v) {
    if (k in TF) {
      const tf = tfOf(el), n = typeof v === 'number' ? v : parseFloat(v) || 0
      if (k === 'scale') tf.scaleX = tf.scaleY = n
      else tf[k] = n
      cache(el).tfDirty = true
      return queue(el)
    }
    const c = cache(el)
    if (k === 'autoAlpha') {
      c.styles.set('opacity', String(v))
      c.styles.set('visibility', +v === 0 ? 'hidden' : 'inherit')
    } else if (k === 'transformOrigin' || k === 'svgOrigin') {
      if (isSvg(el)) c.styles.set('transformBox', k === 'svgOrigin' ? 'view-box' : 'fill-box')
      c.styles.set('transformOrigin', k === 'svgOrigin' ? String(v).trim().split(/\s+/).map(x => x + (unitOf(x) ? '' : 'px')).join(' ') : v)
    } else if (k.startsWith('--') || (k in el.style && !attrMode(el, k))) {
      c.styles.set(k, typeof v === 'number' && !k.startsWith('--') && !UNITLESS.test(k) ? v + 'px' : String(v))
    } else if (attrMode(el, k)) {
      return el.setAttribute(k, v)
    } else {
      el[k] = v
      return
    }
    queue(el)
  },

  read(el, k, unit) {
    const v = dom.get(el, k)
    if (!unit) return typeof v === 'number' ? v : parseFloat(v)
    const from = unitOf(v) || (k in TF ? TF[k] : 'px')
    return r4(parseFloat(v) * pxPer(el, k, from) / pxPer(el, k, unit))
  },

  // values for a track: resolve units so start and end share the end's unit
  prep(el, k, vals) {
    if (k in TF) return vals.map(v => parse(typeof v === 'number' ? v : parseFloat(v) || 0))
    const lengthy = k in el.style && !UNITLESS.test(k) && !k.startsWith('--') && !attrMode(el, k)
    const end = vals[vals.length - 1]
    const endUnit = unitOf(end) || (lengthy && typeof end === 'number' ? 'px' : null)
    return vals.map(v => {
      if (lengthy && endUnit) {
        const u = unitOf(v) || (typeof v === 'number' || /^-?[\d.]+$/.test(String(v).trim()) ? 'px' : null)
        if (u && u !== endUnit) {
          const f = pxPer(el, k, u) / pxPer(el, k, endUnit)
          const n = parseFloat(v) * (isFinite(f) && f > 0 ? f : 1)
          return parse(r4(n) + endUnit)
        }
        if (u) return parse(parseFloat(v) + endUnit)
      }
      return parse(v)
    })
  },

  // what revert() puts back: the inline value (not the computed one), or null for attributes/properties
  snapshot(el, k) {
    const names = k in TF ? ['transform'] : k === 'autoAlpha' ? ['opacity', 'visibility']
      : k === 'transformOrigin' || k === 'svgOrigin' ? ['transform-origin', 'transform-box']
      : k.startsWith('--') || (k in el.style && !attrMode(el, k)) ? [kebab(k)] : null
    return names && { k, props: names.map(n => [n, el.style.getPropertyValue(n)]) }
  },

  restore(el, snap) {
    for (const [n, v] of snap.props) v ? el.style.setProperty(n, v) : el.style.removeProperty(n)
    if (!el.getAttribute('style')) el.removeAttribute('style')
    const c = caches.get(el)
    if (!c) return
    if (snap.k in TF) { c.tf = null; c.tfDirty = false }
    for (const [n] of snap.props) c.styles.delete(n.replace(/-([a-z])/g, (_, x) => x.toUpperCase()))
    c.styles.delete(snap.k)
  },

  clear(el, props) {
    const c = cache(el)
    if (props === 'all' || props === true) {
      el.removeAttribute('style'); c.tf = null; c.tfDirty = false; c.styles.clear(); dirty.delete(el)
      return
    }
    let tf = false
    for (const k of String(props).split(',').map(s => s.trim())) {
      if (k in TF) { tf = true; if (c.tf) { if (k === 'scale') c.tf.scaleX = c.tf.scaleY = 1; else c.tf[k] = NEUTRAL[k] } }
      else { c.styles.delete(k); el.style.removeProperty(kebab(k === 'autoAlpha' ? 'opacity' : k)); if (k === 'autoAlpha') el.style.removeProperty('visibility') }
    }
    if (tf) {
      const all = c.tf && Object.keys(NEUTRAL).every(k => c.tf[k] === NEUTRAL[k])
      if (all) { el.style.removeProperty('transform'); c.tf = null; c.tfDirty = false } else { c.tfDirty = true; writeEl(el) }
    }
  }
}

