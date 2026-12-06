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
  const d = v && v.getAttribute ? v.tagName + v.getAttribute('d') + v.getAttribute('points') : v
  return typeof d === 'string' && last.d === d && last.n === n ? last : (last = { d, n, raw: toRaw(v) })
}

function track(t, raw, o, tw, i, ad, m = measure(raw, o.samples)) {
  const { start = 0, end = 1 } = o.span || {}, { x: ox = 0, y: oy = 0 } = o.offset || {}
  const snap = KEYS.map(k => ad.snapshot ? ad.snapshot(t, k) : ad.get(t, k)), al = o.alignTo, face = o.face === true ? 0 : o.face
  const x0 = parseFloat(ad.get(t, 'x')) || 0, y0 = parseFloat(ad.get(t, 'y')) || 0
  let C, turn = 0, px = 0, py = 0
  if (al === 'self') { px = raw[0][0]; py = raw[0][1] }
  else if (al) {
    // the path's units → t's own box (t's own place included, so the result adds to where t is)
    C = globalMatrix(t).inverse().multiply(globalMatrix($(al)))
    turn = Math.atan2(C.b, C.a) * 180 / Math.PI
    const { x = 0, y = 0 } = o.pivot || {}, [w, h] = t.getBBox ? [t.getBBox().width, t.getBBox().height] : size(t)
    px = w * x; py = h * y
  }
  return {
    t, k: 'along', i,
    render(e) {
      let f = start + (end - start) * e
      // round the loop, but an end that lands on a whole number stays there (1 is the end, not the start)
      f = f - Math.floor(f) || (f && e ? 1 : 0)
      const q = pointAt(raw, f, m), c = C ? C.transformPoint(q) : q, base = al ? 1 : 0
      ad.set(t, 'x', base * x0 + c.x - px + ox); ad.set(t, 'y', base * y0 + c.y - py + oy)
      face != null && ad.set(t, 'rotate', q.angle + turn + face)
    },
    revert() { KEYS.forEach((k, j) => ad.snapshot ? ad.restore(t, snap[j]) : ad.set(t, k, snap[j])) }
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
registerOption('relative', () => {})
registerOption('bend', (tw, c) => {
  const pr = tw._props
  if (!c || !pr) return
  if (nums(pr.x) && nums(pr.y) && pr.x.length === pr.y.length) {
    let x = 0, y = 0
    const P = pr.x.map((v, i) => tw.vars.relative ? [x += v, y += pr.y[i]] : [v, pr.y[i]])
    pr.along = { path: curve(P, c) }
    delete pr.x; delete pr.y
  }
  for (const k in pr) if (nums(pr[k])) {
    const s = curve1(pr[k], c), n = pr[k].length - 1, key = 'bend:' + k
    registerProp(key, (t, _, tw2, i, ad) => {
      const orig = ad.get(t, k)
      return {
        t, k, i,
        render(e) {
          const j = Math.min(n - 1, Math.floor(e * n)), u = e * n - j, o = j * 6 + 1, w = 1 - u
          ad.set(t, k, w * w * w * s[o] + 3 * w * w * u * s[o + 2] + 3 * w * u * u * s[o + 4] + u * u * u * s[o + 6])
        },
        revert() { ad.set(t, k, orig) }
      }
    })
    pr[key] = 1
    delete pr[k]
  }
  tw._tracks && tw.invalidate()
})

export const path = { _track: track }
