// mugitu/svg: trace (draw a stroke) and morph (change a shape), plus svg.* helpers. Importing it registers both keys.
import { registerProp } from './plugins.js'
import { parse, stringify, shapeToRaw, measure } from './geom.js'

const PI = Math.PI, r4 = v => +v.toFixed(4)

// the stroke's length, the way the reference measures each shape (a rect with corners is measured with them); a
// non-scaling stroke is drawn in screen pixels, so its length is too
function length(el) {
  const n = k => parseFloat(el.getAttribute(k)) || 0, tag = el.tagName.toLowerCase()
  let L
  if (tag === 'circle') L = 2 * PI * n('r')
  else if (tag === 'ellipse') { const a = n('rx'), b = n('ry'), h = ((a - b) / (a + b)) ** 2; L = PI * (a + b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))) }
  else if (tag === 'rect') L = n('rx') || n('ry') ? measure(shapeToRaw(el)).total : 2 * (n('width') + n('height'))
  else if (tag === 'line') L = Math.hypot(n('x2') - n('x1'), n('y2') - n('y1'))
  else if (tag === 'polyline' || tag === 'polygon') {
    const p = el.getAttribute('points').trim().split(/[\s,]+/).map(Number)
    if (tag === 'polygon') p.push(p[0], p[1])
    L = 0
    for (let i = 2; i < p.length; i += 2) L += Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])
  } else L = el.getTotalLength()
  if (getComputedStyle(el).vectorEffect === 'non-scaling-stroke') {
    const m = el.getScreenCTM()
    m && (L *= (Math.hypot(m.a, m.b) + Math.hypot(m.c, m.d)) / 2)
  }
  return L
}

// what is drawn now, in px along the stroke: a plain stroke counts as drawn past its end, like the reference
function traced(el) {
  const cs = getComputedStyle(el), d = cs.strokeDasharray
  if (!d || d === 'none') return { start: 0, end: length(el) + 1 }
  const start = -parseFloat(cs.strokeDashoffset) || 0
  return { start, end: start + parseFloat(d) }
}

// a trace value → [start, end] in px, and its flags. Numbers are fractions; strings take % or px ("20% 80%", "40px")
function pos(v, L) {
  const px = x => typeof x === 'number' ? x * L : /%/.test(x) ? parseFloat(x) * L / 100 : parseFloat(x)
  let s, e, wrap = true, live = false
  if (typeof v === 'number') { s = 0; e = v * L }
  else if (typeof v === 'string') {
    const w = v.trim().split(/\s+/).filter(x => !(x === 'nowrap' ? (wrap = false, 1) : x === 'live' ? (live = true, 1) : 0))
    w.length > 1 ? (s = px(w[0]), e = px(w[1])) : (s = 0, e = px(w[0]))
  } else ({ start: s = 0, end: e = 1, wrap = true, live = false } = v, s = px(s), e = px(e))
  if (s > e) [s, e] = [e, s]
  // nothing drawn sits a thousandth before its point, like the reference
  if (s === e) s = e = s - 0.001
  return { s, e, wrap, live }
}

function draw(el, s, e, L, wrap) {
  const st = el.style, dash = e - s
  let off = -s, gap = L - dash + 0.1
  // reaching the end from inside: nudged 0.005 so no seam shows, like the reference
  if (e >= L && s) { off += s > 0 ? 0.005 : -0.005; gap += 0.005 }
  st.strokeDashoffset = off
  st.strokeDasharray = !dash ? '0px, 999999px' : dash > L ? 'none' : `${r4(dash)}px, ${wrap ? r4(gap) : 999999}px`
}

registerProp('trace', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const st = t.style, orig = [st.strokeDasharray, st.strokeDashoffset], nss = getComputedStyle(t).vectorEffect === 'non-scaling-stroke'
  let L = length(t)
  const many = Array.isArray(v), from = tw._mode === 'from', now = traced(t)
  // (a plain stroke reads a pixel past its end, but animates from and to its length, like the reference)
  const cur = { s: now.start, e: Math.min(now.end, L), wrap: true }
  const a = many ? pos(v[0], L) : from ? pos(v, L) : cur, b = many ? pos(v[v.length - 1], L) : from ? cur : pos(v, L)
  const flags = from ? a : b, live = flags.live || nss
  // a plain stroke drawn whole is already there: nothing to write
  const idle = !from && !many && st.strokeDasharray === '' && getComputedStyle(t).strokeDasharray === 'none' && b.s === 0 && b.e === L
  return {
    t, k: 'trace', i,
    render(e) { if (idle) return; if (live) L = length(t); draw(t, a.s + (b.s - a.s) * e, a.e + (b.e - a.e) * e, L, flags.wrap) },
    revert() { st.strokeDasharray = orig[0]; st.strokeDashoffset = orig[1]; t.getAttribute('style') === '' && t.removeAttribute('style') }
  }
})

export const svg = {
  length, traced,
  parse, stringify
}
