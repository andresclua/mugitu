// DOM and SVG elements: one composed transform, batched writes (one per element per frame), unit conversion.
import { addFlusher, inTick, engine } from './engine.js'
import { parse, r4 } from './parse.js'

const TF = { x: 'px', y: 'px', z: 'px', xPercent: '%', yPercent: '%', rotate: 'deg', rotateX: 'deg', rotateY: 'deg',
  scale: '', scaleX: '', scaleY: '', skewX: 'deg', skewY: 'deg' }
const NEUTRAL = { x: 0, y: 0, z: 0, xPercent: 0, yPercent: 0, rotate: 0, rotateX: 0, rotateY: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 }
const UNITLESS = /^(opacity|zIndex|fontWeight|lineHeight|flex|flexGrow|flexShrink|order|zoom|fillOpacity|strokeOpacity|scrollTop|scrollLeft|autoAlpha)$/
const DEG = 180 / Math.PI
const camel = k => k.startsWith('--') ? k : k.replace(/-([a-z])/g, (_, x) => x.toUpperCase())
const kebab = k => k.startsWith('--') ? k : k.replace(/[A-Z]/g, m => '-' + m.toLowerCase())

// a plain number written as text: '12', '-.5', '1e-05' (not '.' or '1.2.3')
const NUM = /^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/
const caches = new WeakMap()
const dirty = []

export const isEl = t => typeof Element !== 'undefined' && t instanceof Element
const isSvg = el => typeof SVGElement !== 'undefined' && el instanceof SVGElement

function cache(el) {
  let c = caches.get(el)
  if (!c) caches.set(el, c = { el, tf: null, tfDirty: false, d3: false, styles: {}, q: false, o: null })
  return c
}

// getComputedStyle always resolves a transform's percent to a fixed pixel (the used value); an inline
// "style.transform" is the specified value and keeps the percent literally. When it is pure translate(s)
// and nothing else touches the matrix (no rotate/scale, inline or via their own CSS properties), reread
// it from that literal text instead of losing the percent to a number that won't follow a later resize.
function inlinePercent(el, cs) {
  const s = el.style.transform
  if (!s || cs.rotate !== 'none' || cs.scale !== 'none') return null
  const px = { x: 0, y: 0, z: 0 }, pct = { x: 0, y: 0 }
  const put = (axis, v, p) => v.endsWith('%') ? p[axis] += parseFloat(v) : px[axis] += parseFloat(v) || 0
  const rest = s.replace(/(\w+)\(([^)]*)\)/g, (_, fn, raw) => {
    const a = raw.split(',').map(x => x.trim())
    if (fn === 'translateX') put('x', a[0], pct)
    else if (fn === 'translateY') put('y', a[0], pct)
    else if (fn === 'translateZ') put('z', a[0], px)
    else if (fn === 'translate' || fn === 'translate3d') { put('x', a[0], pct); if (a[1]) put('y', a[1], pct); if (a[2]) put('z', a[2], px) }
    else return '?' // some other function: give up, let the matrix below handle the whole thing as before
    return ''
  }).trim()
  return rest ? null : { px, pct }
}

function readTransform(el) {
  const tf = { ...NEUTRAL, n: 1 }, cs = getComputedStyle(el), s = cs.transform
  if (s && s !== 'none') {
    const ip = inlinePercent(el, cs)
    if (ip) { tf.x = ip.px.x; tf.y = ip.px.y; tf.z = ip.px.z; tf.xPercent = ip.pct.x; tf.yPercent = ip.pct.y } else {
      const m = new DOMMatrix(s)
      tf.x = r4(m.m41); tf.y = r4(m.m42); tf.z = r4(m.m43)
      if (m.is2D) {
        const { a, b, c, d } = m, r = Math.atan2(b, a)
        const c2 = c * Math.cos(r) + d * Math.sin(r), d2 = -c * Math.sin(r) + d * Math.cos(r)
        tf.rotate = r4(r * DEG); tf.scaleX = r4(Math.hypot(a, b)); tf.scaleY = r4(d2); tf.skewX = r4(Math.atan2(c2, d2) * DEG)
      }
    }
  }
  // the CSS translate / rotate / scale properties (Tailwind v4…) fold in, like the reference; n = 0: the first write sets them
  // to none. Only when there was something to fold: writing none on every element costs time and changes nothing on screen.
  // ponytail: exact alone; with a transform too they are added on top, and only deg rotations are read
  const [tx, ty] = cs.translate.split(' '), [sx, sy = sx] = cs.scale.split(' '), r = parseFloat(cs.rotate)
  if (tx !== 'none') {
    tf.n = 0
    tx.endsWith('%') ? tf.xPercent = parseFloat(tx) : tf.x += parseFloat(tx)
    if (ty) ty.endsWith('%') ? tf.yPercent = parseFloat(ty) : tf.y += parseFloat(ty)
  }
  if (sx !== 'none') { tf.n = 0; tf.scaleX *= sx; tf.scaleY *= sy }
  if (r) { tf.n = 0; tf.rotate += r }
  return tf
}

const tfOf = (el, c = cache(el)) => c.tf ||= readTransform(el)

// d3: a tween is mid-way, so the transform goes 3D (its own layer) like the reference; at rest it is 2D
function compose(t, d3) {
  let s = ''
  if (t.xPercent || t.yPercent) s += `translate(${t.xPercent}%, ${t.yPercent}%) `
  if (t.z || d3) s += `translate3d(${t.x}px, ${t.y}px, ${t.z}px) `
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

function write(c) {
  const el = c.el
  const s = el.style
  if (c.tfDirty) {
    // CSS properties folded in by readTransform: their inline values are kept (o) for revert, only on these elements
    c.tf.n || (c.tf.n = 1, c.o = [s.translate, s.rotate, s.scale], s.translate = s.rotate = s.scale = 'none')
    s.transform = compose(c.tf, c.d3)
    c.tfDirty = false
  }
  // pending styles: the keys stay (one shape per element), a written value goes back to null
  const p = c.styles
  for (const k in p) { const v = p[k]; v != null && (k[0] === '-' ? s.setProperty(k, v) : s[k] = v); p[k] = null }
}

// a mark on the element's cache instead of a Set: no hashing per write
addFlusher(() => { for (const c of dirty) { c.q = false; write(c) } dirty.length = 0 })

function queue(c) {
  if (!inTick()) write(c) // outside the frame loop (set, setter, seek) the write is immediate
  else if (!c.q) { c.q = true; dirty.push(c) }
}

// pixels per one unit, for converting between px, %, em, rem, vw, vh; NaN when it can't be measured
function pxPer(el, k, unit) {
  // the layout it measures includes what a seek has queued so far
  if (unit !== 'px' && unit) engine.flush()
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
    if (k in TF) return tfOf(el)[k === 'scale' ? 'scaleX' : k]
    const p = cache(el).styles[k]
    if (p != null) return p
    if (k === 'autoAlpha') { const o = cache(el).styles.opacity; return parseFloat(o != null ? o : getComputedStyle(el).opacity) }
    if (k.startsWith('--')) return getComputedStyle(el).getPropertyValue(k).trim() || '0'
    if (attrMode(el, k)) { const a = el.getAttribute(k); return a == null ? '0' : a }
    if (k in el.style) return getComputedStyle(el)[k]
    return el[k]
  },

  set(el, k, v) {
    const w = dom.writer(el, k)
    if (w) return w(v)
    const c = cache(el)
    if (k === 'autoAlpha') {
      c.styles.opacity = String(v)
      c.styles.visibility = +v === 0 ? 'hidden' : 'inherit'
    } else if (k === 'transformOrigin' || k === 'svgOrigin') {
      if (isSvg(el)) c.styles.transformBox = k === 'svgOrigin' ? 'view-box' : 'fill-box'
      c.styles.transformOrigin = k === 'svgOrigin' ? String(v).trim().split(/\s+/).map(x => x + (unitOf(x) ? '' : 'px')).join(' ') : v
    } else return void (attrMode(el, k) ? el.setAttribute(k, v) : el[k] = v)
    queue(c)
  },

  read(el, k, unit) {
    const v = dom.get(el, k)
    if (!unit) return typeof v === 'number' ? v : parseFloat(v)
    const from = unitOf(v) || (k in TF ? TF[k] : 'px')
    return r4(parseFloat(v) * pxPer(el, k, from) / pxPer(el, k, unit))
  },

  // the writer of one key, decided once (a track keeps it): transform parts and styles; null for the rest
  writer(el, k) {
    const c = cache(el)
    if (k in TF) return (v, mid) => {
      const tf = tfOf(el, c), n = typeof v === 'number' ? v : parseFloat(v) || 0
      k === 'scale' ? tf.scaleX = tf.scaleY = n : tf[k] = n
      c.tfDirty = true
      c.d3 = mid
      queue(c)
    }
    // styles wait in the element's queue too: a write between two tweens' first reads would make the browser restyle each time
    const cv = k.startsWith('--')
    if (cv || (k !== 'transformOrigin' && k in el.style && !attrMode(el, k))) {
      const px = !cv && !UNITLESS.test(k), z = k === 'zIndex' // zIndex steps through whole numbers, like the reference
      return v => { c.styles[k] = z ? '' + Math.round(v) : typeof v === 'number' && px ? v + 'px' : String(v); queue(c) }
    }
    return null
  },

  // values for a track: resolve units so start and end share the end's unit
  prep(el, k, vals) {
    if (k in TF) return vals.map(v => parse(typeof v === 'number' ? v : parseFloat(v) || 0))
    const lengthy = k in el.style && !UNITLESS.test(k) && !k.startsWith('--') && !attrMode(el, k)
    // a unitless number read back as text ('1' for opacity) animates as a number: same text written, no string mixing
    if (UNITLESS.test(k)) vals = vals.map(v => NUM.test(v) ? +v : k === 'zIndex' ? 0 : v) // zIndex 'auto' counts as 0
    // transformOrigin is not animated: the end value from the first frame, like the reference
    const end = vals[vals.length - 1]
    if (k === 'transformOrigin') vals = vals.map(() => end)
    const endUnit = unitOf(end) || (lengthy && typeof end === 'number' ? 'px' : null)
    return vals.map(v => {
      if (lengthy && endUnit) {
        const u = unitOf(v) || (NUM.test(v) ? 'px' : null)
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
    const c = caches.get(el), s = el.style
    for (const [n, v] of snap.props) v ? s.setProperty(n, v) : s.removeProperty(n)
    if (c?.o && snap.k in TF) { [s.translate, s.rotate, s.scale] = c.o; c.o = null }
    if (!el.getAttribute('style')) el.removeAttribute('style')
    if (!c) return
    if (snap.k in TF) { c.tf = null; c.tfDirty = false }
    for (const [n] of snap.props) c.styles[camel(n)] = null
    c.styles[snap.k] = null
  },

  // orig: optional { key: value before the tween touched it }, so clearing one transform component
  // can go back to what it was (CSS included) instead of a hardcoded neutral
  clear(el, props, orig) {
    const c = cache(el)
    const restoreCss = () => { if (c.o) { const s = el.style; [s.translate, s.rotate, s.scale] = c.o; c.o = null } }
    if (props === 'all' || props === true) {
      restoreCss()
      el.removeAttribute('style'); c.tf = null; c.tfDirty = false; c.styles = {}
      return
    }
    let tf = false
    for (let k of String(props).split(',').map(s => s.trim())) {
      if (k === 'transform') { tf = true; if (c.tf) for (const tk in NEUTRAL) c.tf[tk] = orig && tk in orig ? orig[tk] : NEUTRAL[tk]; continue }
      if (k in TF) {
        tf = true
        if (c.tf) {
          if (k === 'scale') { const v = orig && 'scale' in orig ? orig.scale : 1; c.tf.scaleX = c.tf.scaleY = v }
          else c.tf[k] = orig && k in orig ? orig[k] : NEUTRAL[k]
        }
        continue
      }
      // 'background-color' or backgroundColor; autoAlpha is not a style, so it clears nothing (like the reference)
      k = camel(k); c.styles[k] = null; el.style.removeProperty(kebab(k))
    }
    if (tf && c.tf) {
      const all = Object.keys(NEUTRAL).every(k => c.tf[k] === NEUTRAL[k])
      if (all) { restoreCss(); el.style.removeProperty('transform'); c.tf = null; c.tfDirty = false } else { c.tfDirty = true; write(c) }
    }
  }
}

