// mugitu/path: along (move along a stroke). Importing it registers the key.
import { registerProp } from './plugins.js'
import { adapterFor } from './adapters.js'
import { parse, shapeToRaw, measure, pointAt } from './geom.js'

const $ = v => typeof v === 'string' ? document.querySelector(v) : v
const toRaw = v => Array.isArray(v) ? v : typeof v === 'string' && /^\s*[Mm]/.test(v) ? parse(v) : shapeToRaw($(v))
const KEYS = ['x', 'y', 'rotate']

// the track that moves t along raw: x and y are the path's points (plus offset); span picks the part, past 1 it goes round
function track(t, raw, o, tw, i) {
  const ad = adapterFor(t), m = measure(raw, o.samples), { start = 0, end = 1 } = o.span || {}, { x: ox = 0, y: oy = 0 } = o.offset || {}
  const snap = KEYS.map(k => ad.snapshot ? ad.snapshot(t, k) : ad.get(t, k))
  return {
    t, k: 'along', i,
    render(e) {
      let f = start + (end - start) * e
      // round the loop, but an end that lands on a whole number stays there (1 is the end, not the start)
      f = f - Math.floor(f) || (f && e ? 1 : 0)
      const q = pointAt(raw, f, m)
      ad.set(t, 'x', q.x + ox); ad.set(t, 'y', q.y + oy)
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
