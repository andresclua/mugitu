// mugitu/svg-even: morph's even option. Both shapes get evenly spaced points along their length (a point every 4 px of
// the longer one, like the reference, or as many as asked), the outline kept: each handle follows the curve's tangent
import { svg } from './svg.js'
import { measure, pointAt } from './geom.js'

const R = Math.PI / 180

function even(s, n, corners, cv) {
  const raw = [s], m = measure(raw), L = m.total, out = [s[0], s[1]]
  out.closed = s.closed
  if (!L) { for (let i = 0; i < n * 6; i++) out.push(s[i & 1]); return out }
  const f = []
  for (let k = 0; k <= n; k++) f.push(k / n)
  // keepCorners: the nearest point moves onto every anchor that turns more than 30°
  if (corners) m.segs[0].forEach((at, j) => {
    const i = j * 6 + 6
    if (i + 8 > s.length && !s.closed) return
    const a = Math.atan2(s[i + 1] - s[i - 1], s[i] - s[i - 2]), b = Math.atan2((s[i + 3] ?? s[3]) - s[i + 1], (s[i + 2] ?? s[2]) - s[i])
    if (Math.abs(((b - a) / R + 540) % 360 - 180) > 30) { const k = Math.round(at / L * n); k > 0 && k < n && (f[k] = at / L) }
  })
  const at = t => pointAt(raw, Math.min(1, Math.max(0, t)), m), e = 1e-6
  for (let k = 0; k < n; k++) {
    const a = at(f[k]), b = at(f[k + 1]), h = Math.hypot(b.x - a.x, b.y - a.y) / 3 * cv
    const o = at(f[k] + e).angle * R, i = at(f[k + 1] - e).angle * R
    out.push(a.x + Math.cos(o) * h, a.y + Math.sin(o) * h, b.x - Math.cos(i) * h, b.y - Math.sin(i) * h, b.x, b.y)
  }
  return out
}

svg._even = (x, y, v) => {
  const o = typeof v === 'object' ? v : typeof v === 'number' ? { points: v } : {}
  const n = o.points || Math.ceil(Math.max(measure([x]).total, measure([y]).total) / 4) || 1, cv = o.curviness ?? 1
  return [even(x, n, o.keepCorners, cv), even(y, n, o.keepCorners, cv)]
}

export { svg }
