// mugitu/path: along (move along a stroke). Importing it registers the key.
import { registerProp } from './plugins.js'
import { adapterFor } from './adapters.js'
import { parse, shapeToRaw, measure, pointAt } from './geom.js'
import { globalMatrix, size } from './matrix.js'

const $ = v => typeof v === 'string' ? document.querySelector(v) : v
const toRaw = v => Array.isArray(v) ? v : typeof v === 'string' && /^\s*[Mm]/.test(v) ? parse(v) : shapeToRaw($(v))
const KEYS = ['x', 'y', 'rotate']

// the track that moves t along raw. x and y are the path's points (plus offset), or with alignTo: an element, the points
// laid on the screen where that element draws them, t's pivot on them; 'self': the path starts where t is. span picks the
// part (past 1 it goes round, start > end backwards); face turns t with the path (true, or that many degrees more)
function track(t, raw, o, tw, i) {
  const ad = adapterFor(t), m = measure(raw, o.samples), { start = 0, end = 1 } = o.span || {}, { x: ox = 0, y: oy = 0 } = o.offset || {}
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

registerProp('along', (t, v, tw, i) => {
  if (typeof v === 'function') v = v(i, t, tw._targets)
  const o = v && typeof v === 'object' && !v.nodeType && !Array.isArray(v) ? v : { path: v }
  return track(t, toRaw(o.path), o, tw, i)
})

export const path = { _track: track }
