// mugitu/path: along (move along a stroke). Importing it registers the key.
import { registerProp, registerOption } from './plugins.js'
import { parse, shapeToRaw, measure, pointAt } from './geom.js'
import { globalMatrix, size } from './matrix.js'

const $ = v => typeof v === 'string' ? document.querySelector(v) : v
const isD = v => typeof v === 'string' && /^\s*[Mm]/.test(v)
const toRaw = v => Array.isArray(v) ? v : isD(v) ? parse(v) : shapeToRaw($(v))
const KEYS = ['x', 'y', 'rotate']

// the track that moves t along raw. x and y are the path's points (plus offset), or with alignTo: an element, the points
// laid on the screen where that element draws them, t's pivot on them; 'self': the path starts where t is. span picks the
// part (past 1 it goes round, start > end backwards); face turns t with the path (true, or that many degrees more)
// the last path read and measured: many targets on one path read it once
let last = {}
const read = (v, n) => {
  const d = v && v.getAttribute ? v.outerHTML : v
  return typeof d === 'string' && last.d === d && last.n === n ? last : (last = { d, n, raw: toRaw(v) })
}

function track(t, raw, o, tw, i, ad, m = measure(raw, o.samples)) {
  const { start = 0, end = 1 } = o.span || {}, { x: ox = 0, y: oy = 0 } = o.offset || {}
  const al = o.alignTo, face = o.face === true ? 0 : o.face, { x = 0, y = 0 } = o.pivot || {}
  // what it writes (overwrite sees these), face round the pivot: its transformOrigin too
  const ks = face == null ? KEYS.slice(0, 2) : al && al !== 'self' && o.pivot ? [...KEYS, 'transformOrigin'] : KEYS
  const snap = ks.map(k => ad.snapshot ? ad.snapshot(t, k) : ad.get(t, k))
  let x0 = parseFloat(ad.get(t, 'x')) || 0, y0 = parseFloat(ad.get(t, 'y')) || 0
  let C, turn = 0, px = 0, py = 0
  if (al === 'self') { px = raw[0][0]; py = raw[0][1] }
  else if (al) {
    // the path's units → t's own box (t's own place included, so the result adds to where t is)
    // HTML: measured from where t sits before its own transform, so a turned or moved t lands the same; its x and y are replaced
    const G = globalMatrix(t), O = G._o
    C = (O ? G.multiply(O.inverse()) : G).inverse().multiply(globalMatrix($(al)))
    turn = Math.atan2(C.b, C.a) * 180 / Math.PI
    const b = t.getBBox ? t.getBBox() : { x: 0, y: 0 }, [w, h] = t.getBBox ? [b.width, b.height] : size(t)
    px = b.x + w * x; py = b.y + h * y
    // the pivot where t's turn and scale at the start put it (none when the origin moves to the pivot: it stays put)
    if (O && !ks[3]) ({ x: px, y: py } = new DOMMatrix().translate(-x0, -y0).multiply(O).transformPoint({ x: px, y: py }))
    if (O) x0 = y0 = 0
    ks[3] && ad.set(t, 'transformOrigin', `${x * 100}% ${y * 100}%`)
  }
  return {
    t, k: 'along', ks, i,
    render(e) {
      // an easing past the ends stays at them
      e = e < 0 ? 0 : e > 1 ? 1 : e
      let f = start + (end - start) * e
      // round the loop; a whole number is the end (1) when going forward and not at the start, or backward at it
      f = f - Math.floor(f) || +((end > start) === (e > 0))
      const q = pointAt(raw, f, m), c = C ? C.transformPoint(q) : q, base = al ? 1 : 0
      ad.set(t, 'x', base * x0 + c.x - px + ox); ad.set(t, 'y', base * y0 + c.y - py + oy)
      face != null && ad.set(t, 'rotate', q.angle + turn + face)
    },
    revert() { ks.forEach((k, j) => ad.snapshot ? ad.restore(t, snap[j]) : ad.set(t, k, snap[j])) }
  }
}

// (ad: the tween's adapter for t, how x, y and rotate are read and written)
registerProp('along', (t, v, tw, i, ad) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = v && typeof v === 'object' && !v.nodeType && !Array.isArray(v) ? v : { path: v }
  const r = read(isD(o.path) ? o.path : $(o.path), o.samples)
  return track(t, r.raw, o, tw, i, ad, r.m ||= measure(r.raw, o.samples))
})

// ---- bend: keyframes joined by a curve through them
// the reference's curve through points: at each inner point the handles follow the sum of the two sides' directions, the
// one back (7·before + after) / 32 long and the one ahead (before + 7·after) / 32, times bend; the ends keep their handles
function curve(P, c) {
  const n = P.length - 1, out = [P[0][0], P[0][1]], h = []
  for (let i = 0; i <= n; i++) {
    if (!i || i === n) { h.push([P[i], P[i]]); continue }
    const [a, b, d] = [P[i - 1], P[i], P[i + 1]], d1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, d2 = Math.hypot(d[0] - b[0], d[1] - b[1]) || 1
    let ux = (b[0] - a[0]) / d1 + (d[0] - b[0]) / d2, uy = (b[1] - a[1]) / d1 + (d[1] - b[1]) / d2
    const u = Math.hypot(ux, uy) || 1, l1 = c * (7 * d1 + d2) / 32, l2 = c * (d1 + 7 * d2) / 32
    ux /= u; uy /= u
    h.push([[b[0] - ux * l1, b[1] - uy * l1], [b[0] + ux * l2, b[1] + uy * l2]])
  }
  for (let i = 0; i < n; i++) out.push(...h[i][1], ...h[i + 1][0], ...P[i + 1])
  return [out]
}

// the 1D curve, over the keyframes' even share of the time: Catmull-Rom slopes times bend (flat at the ends), so the
// slope does not jump at a keyframe. As [_, v0, _, c1, _, c2, _, v1, …], read like a path's y
function curve1(v, c) {
  const n = v.length - 1, m = v.map((_, i) => i && i < n ? c * (v[i + 1] - v[i - 1]) / 2 : 0), out = [0, v[0]]
  for (let i = 0; i < n; i++) out.push(0, v[i] + m[i] / 3, 0, v[i + 1] - m[i + 1] / 3, 0, v[i + 1])
  return out
}

// with bend, numeric arrays become curves: x and y together go along the path through their points (relative: each
// point counts from the one before), any other array follows its 1D curve
const nums = v => Array.isArray(v) && v.length > 2 && v.every(n => typeof n === 'number')
// the 1D track: v is { s: the curve, n: its pieces }
const bend1 = k => (t, { s, n }, tw, i, ad) => {
  const orig = ad.get(t, k)
  return {
    t, k, i,
    render(e) {
      const j = Math.max(0, Math.min(n - 1, Math.floor(e * n))), u = e * n - j, o = j * 6 + 1, w = 1 - u
      ad.set(t, k, w * w * w * s[o] + 3 * w * w * u * s[o + 2] + 3 * w * u * u * s[o + 4] + u * u * u * s[o + 6])
    },
    revert() { ad.set(t, k, orig) }
  }
}
// relative is no option of its own (a property may be called so): bend reads it, a true/false one, from the props
registerOption('bend', (tw, c) => {
  const pr = tw._props, rel = pr && pr.relative
  if (typeof rel === 'boolean') delete pr.relative
  if (!c || !pr) return
  if (nums(pr.x) && nums(pr.y) && pr.x.length === pr.y.length) {
    let x = 0, y = 0
    const P = pr.x.map((v, i) => rel ? [x += v, y += pr.y[i]] : [v, pr.y[i]])
    pr.along = { path: curve(P, c) }
    delete pr.x; delete pr.y
  }
  for (const k in pr) if (nums(pr[k])) {
    const key = 'bend:' + k
    registerProp(key, bend1(k))
    pr[key] = { s: curve1(pr[k], c), n: pr[k].length - 1 }
    delete pr[k]
  }
  // drawn already (from, fromTo): undo that first frame, then draw the curves' first one
  if (tw._tracks) { tw._undo(); tw.invalidate()._render(0) }
})

export const path = { _track: track }
