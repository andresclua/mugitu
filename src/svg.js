// mugitu/svg: trace (draw a stroke) and morph (change a shape), plus svg.* helpers. Importing it registers both keys.
import { registerProp } from './plugins.js'
import { parse, stringify, shapeToRaw, measure, split, pointAt, slice } from './geom.js'
import { globalMatrix, own, size } from './matrix.js'

const PI = Math.PI, r4 = v => Math.round(v * 1e4) / 1e4

// the stroke's length, the way the reference measures each shape (a rect with corners is measured with them); a
// non-scaling stroke is drawn in screen pixels, so its length is too
function length(el, cs = getComputedStyle(el)) {
  const n = k => parseFloat(el.getAttribute(k)) || 0, tag = el.tagName.toLowerCase()
  let L
  if (tag === 'circle') L = 2 * PI * n('r')
  else if (tag === 'ellipse') { const a = n('rx'), b = n('ry'), h = ((a - b) / (a + b)) ** 2; L = PI * (a + b) * (1 + 3 * h / (10 + Math.sqrt(4 - 3 * h))) }
  // straight pieces measure exactly; a rect with corners is measured with them
  else if (/^(rect|line|poly)/.test(tag)) L = measure(shapeToRaw(el)).total
  else L = el.getTotalLength()
  if (cs.vectorEffect === 'non-scaling-stroke') {
    const m = el.getScreenCTM()
    m && (L *= (Math.hypot(m.a, m.b) + Math.hypot(m.c, m.d)) / 2)
  }
  return L
}

// what is drawn now, in px along the stroke: a plain stroke counts as drawn past its end, like the reference
function traced(el, cs = getComputedStyle(el), L = length(el, cs)) {
  const d = cs.strokeDasharray
  if (!d || d === 'none') return { start: 0, end: L + 1 }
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

// (m keeps what was written last: a value that does not change is not written again)
function draw(st, s, e, L, wrap, m) {
  const dash = e - s
  let off = -s, gap = L - dash + 0.1
  // reaching the end from inside: nudged 0.005 so no seam shows, like the reference
  if (e >= L && s) { off += s > 0 ? 0.005 : -0.005; gap += 0.005 }
  const da = !dash ? '0px, 999999px' : dash > L ? 'none' : `${r4(dash)}px, ${wrap ? r4(gap) : 999999}px`
  off !== m.o && (st.strokeDashoffset = m.o = off)
  da !== m.d && (st.strokeDasharray = m.d = da)
}

registerProp('trace', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const st = t.style, orig = [st.strokeDasharray, st.strokeDashoffset], cs = getComputedStyle(t), nss = cs.vectorEffect === 'non-scaling-stroke', m = {}
  let L = length(t, cs), k = 1
  const L0 = L
  const many = Array.isArray(v), from = tw._mode === 'from', now = traced(t, cs, L)
  // (a plain stroke reads a pixel past its end, but animates from and to its length, like the reference)
  const cur = { s: now.start, e: Math.min(now.end, L), wrap: true }
  const a = many ? pos(v[0], L) : from ? pos(v, L) : cur, b = many ? pos(v[v.length - 1], L) : from ? cur : pos(v, L)
  const flags = from ? a : b, live = flags.live || nss
  // a plain stroke drawn whole is already there: nothing to write
  const idle = !from && !many && st.strokeDasharray === '' && cs.strokeDasharray === 'none' && b.s === 0 && b.e === L
  return {
    t, k: 'trace', i,
    render(e) { if (idle) return; if (live) k = (L = length(t, cs)) / L0; draw(st, (a.s + (b.s - a.s) * e) * k, (a.e + (b.e - a.e) * e) * k, L, flags.wrap, m) },
    revert() { st.strokeDasharray = orig[0]; st.strokeDashoffset = orig[1]; m.o = m.d = null; t.getAttribute('style') === '' && t.removeAttribute('style') }
  }
})

// ---- morph

const D = { mode: 'linear', pair: 'size', decimals: 2, handles: 'angle' }
const $ = v => typeof v === 'string' ? document.querySelector(v) : v
const isD = v => typeof v === 'string' && /^\s*[Mm]/.test(v)
const toRaw = v => Array.isArray(v) ? v : isD(v) ? parse(v) : shapeToRaw($(v))

// a subpath's box, center and number of segments; a closed one loses a closing segment too short to see, like the reference
// the box of every point of a raw path: [x0, y0, width, height]
function box(raw) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity
  for (const s of raw) for (let i = 0; i < s.length; i += 2) { x0 = Math.min(x0, s[i]); x1 = Math.max(x1, s[i]); y0 = Math.min(y0, s[i + 1]); y1 = Math.max(y1, s[i + 1]) }
  return [x0, y0, x1 - x0, y1 - y0]
}
function info(s) {
  const k = s.length
  if (s.closed && k > 8 && Math.hypot(s[k - 2] - s[k - 8], s[k - 1] - s[k - 7]) < 0.1) { const c = s.closed; s = s.slice(0, -6); s.closed = c }
  // the box of its anchors, like the reference
  const [x, y, w, h] = box([s.filter((_, i) => i % 6 < 2)])
  return { s, cx: x + w / 2, cy: y + h / 2, size: w * h, n: (s.length - 2) / 6 }
}
// a subpath that is only a point (it grows from there): as many segments as its partner
const dot = (o, n, closed) => { const d = [o.cx, o.cy]; for (let i = 0; i < n * 6; i++) d.push(i & 1 ? o.cy : o.cx); d.closed = closed; return d }

// segments until there are n: each one cut in equal pieces, the extra pieces going to the last ones, like the reference
function grow(s, n) {
  const m = (s.length - 2) / 6, out = s.slice(0, 2)
  for (let j = 0; j < m; j++) {
    let g = s.slice(j * 6, j * 6 + 8)
    for (let k = ~~(n / m) + (j >= m - n % m); k > 1; k--) { const [h, r] = split(g, 1 / k); out.push(...h.slice(2)); g = r }
    out.push(...g.slice(2))
  }
  out.closed = s.closed
  return out
}

const rev = s => { const o = [s[s.length - 2], s[s.length - 1]]; for (let i = s.length - 8; i >= 0; i -= 6) o.push(s[i + 4], s[i + 5], s[i + 2], s[i + 3], s[i], s[i + 1]); o.closed = s.closed; return o }
const rot = (s, k) => { if (!k) return s; const body = s.slice(2 + k * 6).concat(s.slice(2, 2 + k * 6)), o = [body[body.length - 2], body[body.length - 1], ...body]; o.closed = s.closed; return o }
// the travel of a's anchors to b's when b starts at its anchor k (closed: b's last anchor is its first), the shapes' centres
// laid on each other (o: the centre of a minus the centre of b), so a shape that only moves does not turn; stops past best
const cost = (a, b, k, n, best, ox, oy) => { let c = 0; for (let i = 0, j = k * 6, e = n * 6; i <= e && c < best; i += 6, j += 6) { k && j >= e && (j -= e); const x = a[i] - b[j] - ox, y = a[i + 1] - b[j + 1] - oy; c += x * x + y * y } return c }

// two shapes made the same: the same subpaths, paired (pair), with the same segments, b turned to start where travel is least
function match(a, b, o = {}) {
  const { pair = D.pair, startPoint = 'auto', fill } = o
  let A = toRaw(a).map(info), B = toRaw(b).map(info)
  const key = pair === 'complexity' ? 'n' : 'size'
  // by size, biggest first; sizes within 10 % of each other go by position (left, then top), like the reference
  const by = (p, q) => key === 'size' && Math.abs(q.size - p.size) < (p.size + q.size) / 20 ? p.cx - q.cx || p.cy - q.cy : q[key] - p[key]
  A.sort(by); B.sort(by)
  if (pair === 'position') { const left = B.slice(); B = A.map(x => { let j = 0, d = Infinity; left.forEach((y, k) => { const e = Math.hypot(x.cx - y.cx, x.cy - y.cy); if (e < d) { d = e; j = k } }); return left.splice(j, 1)[0] }).filter(Boolean).concat(left) }
  const ra = [], rb = []
  let first
  for (let i = 0; i < Math.max(A.length, B.length); i++) {
    const p = A[i], q = B[i], ox = p && q ? p.cx - q.cx : 0, oy = p && q ? p.cy - q.cy : 0
    let x = p ? p.s : dot(q, q.n, q.s.closed), y = q ? q.s : dot(p, p.n, p.s.closed)
    let n = Math.max((x.length - 2) / 6, (y.length - 2) / 6)
    if (o.even) {
      if (!svg._even) throw new Error("import 'mugitu/svg-even' to use even")
      ;[x, y] = svg._even(x, y, o.even); n = (x.length - 2) / 6
    } else { x = grow(x, n); y = grow(y, n) }
    // where b starts: every rotation (closed), and backwards too where nothing is filled; or as asked
    const sp = typeof startPoint === 'object' ? startPoint[i] : i ? 'auto' : startPoint
    let k = 0, back = sp === 'reverse' || sp < 0
    if (sp === 'auto') {
      let best = Infinity
      for (const r of fill === 'none' || !y.closed ? [0, 1] : [0]) {
        const yy = r ? rev(y) : y
        for (let j = 0; j < (y.closed ? n : 1); j++) { const c = cost(x, yy, j, n, best, ox, oy); if (c < best) { best = c; k = j; back = !!r } }
      }
    } else if (typeof sp === 'number') k = Math.abs(sp) % n
    y = rot(back ? rev(y) : y, k)
    if (!i) first = back ? -k : k
    ra.push(x); rb.push(y)
  }
  const out = [ra, rb]
  out.startPoint = rb.startPoint = first
  return out
}

// rotational: each anchor goes round the pivot (angle by the short way, radius, the pivot itself moving from its place in
// the start to its place in the end); a handle turns round its anchor (handles: 'angle') or round the pivot like an anchor
const ang = (a, b) => { let d = (b - a) % (2 * PI); return d > PI ? d - 2 * PI : d < -PI ? d + 2 * PI : d }
function pivotOf(raw, v) {
  const [x, y, w, h] = box(raw), [px, py = px] = String(v).trim().split(/\s+/).map(parseFloat)
  return [x + w * px / 100, y + h * py / 100]
}
function rotational(A, B, o) {
  const pv = o.pivot || '50% 50%', [ax, ay] = pivotOf(A, pv.from || pv), [bx, by] = pivotOf(B, pv.to || pv), hand = o.handles !== 'linear'
  // per point: the polar start [angle, radius], its change, and the anchor it hangs from (-1 for the pivot)
  const plan = A.map((a, j) => {
    const b = B[j], P = []
    for (let i = 0; i < a.length; i += 2) {
      const h = hand ? (i % 6 === 2 ? i - 2 : i % 6 === 4 ? i + 2 : -1) : -1
      const ox = h < 0 ? ax : a[h], oy = h < 0 ? ay : a[h + 1], qx = h < 0 ? bx : b[h], qy = h < 0 ? by : b[h + 1]
      const t0 = Math.atan2(a[i + 1] - oy, a[i] - ox), t1 = Math.atan2(b[i + 1] - qy, b[i] - qx)
      const r0 = Math.hypot(a[i] - ox, a[i + 1] - oy), r1 = Math.hypot(b[i] - qx, b[i + 1] - qy)
      P.push([t0, ang(t0, t1), r0, r1 - r0, h])
    }
    return P
  })
  return (e, cur) => {
    const px = ax + (bx - ax) * e, py = ay + (by - ay) * e
    plan.forEach((P, j) => {
      const c = cur[j]
      // anchors first, so the handles can hang from where they are now
      for (const pass of [0, 1]) P.forEach(([t, dt, r, dr, h], k) => {
        if ((h >= 0) !== !!pass) return
        const a = t + dt * e, R = r + dr * e
        c[k * 2] = (h < 0 ? px : c[h]) + Math.cos(a) * R
        c[k * 2 + 1] = (h < 0 ? py : c[h + 1]) + Math.sin(a) * R
      })
    })
  }
}

const str = (raw, d) => { const f = 10 ** d; return raw.map(s => { const o = []; for (let i = 0; i < s.length; i++) o.push(Math.trunc(s[i] * f) / f); return `M${o[0]} ${o[1]} C${o.slice(2).join(' ')}${s.closed ? ' z' : ''}` }).join(' ') }

registerProp('morph', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = { ...D, ...(v && v.to ? v : { to: v }) }, orig = t.getAttribute('d'), to = o.to
  const back = tw._mode === 'from', goal = isD(to) ? to : $(to).tagName.toLowerCase() === 'path' ? $(to).getAttribute('d') : stringify(shapeToRaw($(to)), 5)
  // tweenFrom: from the target to the element's own shape
  const end = back ? orig : goal, [A, B] = match(back ? goal : orig, end, { ...o, fill: getComputedStyle(t).fill })
  const cur = A.map(s => { const c = s.slice(); c.closed = s.closed; return c })
  const turn = o.mode === 'rotational' && rotational(A, B, o)
  return {
    t, k: 'morph', i,
    render(e, p) {
      if (turn) turn(e, cur)
      else for (let j = 0; j < A.length; j++) { const a = A[j], b = B[j], c = cur[j]; for (let n = 0; n < a.length; n++) c[n] = a[n] + (b[n] - a[n]) * e }
      o.on && o.on.frame && o.on.frame(cur, t)
      // the end is the target's own d, like the reference
      o.updatePath !== false && t.setAttribute('d', p === 1 ? end : str(cur, o.decimals))
    },
    revert() { t.setAttribute('d', orig) }
  }
})

const GEO = /^(x|y|width|height|rx|ry|cx|cy|r|x1|y1|x2|y2|points|d)$/
// a shape as a path with the same look: every attribute but its geometry is copied
function toPath(el, { replace = true } = {}) {
  el = $(el)
  if (el.tagName.toLowerCase() === 'path') return el
  const p = document.createElementNS(el.namespaceURI, 'path')
  for (const a of el.attributes) GEO.test(a.name) || p.setAttribute(a.name, a.value)
  p.setAttribute('d', stringify(shapeToRaw(el), 5))
  replace && el.replaceWith(p)
  return p
}

export const svg = {
  length, traced, match, toPath,
  parse, stringify,
  defaults: v => Object.assign(D, v),
  pointAt: (path, p, o = {}) => { const { x, y, angle } = pointAt(toRaw(path), p); return o.angle ? { x, y, angle } : { x, y } },
  measure: path => { const { total, segs } = measure(toRaw(path)); return { total, segs } },
  slice: (path, a, b) => stringify(slice(toRaw(path), a, b)),
  // from's own transform that lays it on to: to's scale and turn, from's pivot on to's (fractions of each box). Like the
  // reference, from's own turn is taken without its transform-origin, and an SVG element's frame starts at its box corner
  alignMatrix(from, to, { pivot: { x = 0, y = 0 } = {} } = {}) {
    const box = el => { const b = el.getBBox ? el.getBBox() : { x: 0, y: 0 }, [w, h] = el.getBBox ? [b.width, b.height] : size(el); return [b.x, b.y, w * x, h * y] }
    const o = own(from), L = new DOMMatrix([o.a, o.b, o.c, o.d, 0, 0]).multiply(globalMatrix(from).inverse()).multiply(globalMatrix(to))
    const [tx, ty, tw, th] = box(to), [fx, fy, fw, fh] = box(from), q = L.transformPoint({ x: tx + tw, y: ty + th })
    const M = new DOMMatrix([L.a, L.b, L.c, L.d, 0, 0]), f = M.transformPoint({ x: fw, y: fh })
    M.e = q.x - f.x - fx; M.f = q.y - f.y - fy
    return M
  }
}
