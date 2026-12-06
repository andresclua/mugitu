// Strokes as cubics (internal, shared by svg and path). A raw path is a list of subpaths; each is a flat array
// [x0,y0, c1x,c1y,c2x,c2y,x,y, …]: a start point, then groups of 6. A closed subpath carries .closed = true.

const NUM = /[a-zA-Z]|[-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?/g
const ARGS = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 }

// SVG arc (endpoint form) → cubics of at most 90° each (SVG 1.1, F.6.5)
function arc(out, x0, y0, rx, ry, phi, large, sweep, x, y) {
  // an arc that ends where it starts is left out (SVG F.6.2)
  if (x0 === x && y0 === y) return
  if (!rx || !ry) return out.push(x0, y0, x, y, x, y)
  const r = phi * Math.PI / 180, cos = Math.cos(r), sin = Math.sin(r)
  const dx = (x0 - x) / 2, dy = (y0 - y) / 2, x1 = cos * dx + sin * dy, y1 = -sin * dx + cos * dy
  rx = Math.abs(rx); ry = Math.abs(ry)
  const l = x1 * x1 / (rx * rx) + y1 * y1 / (ry * ry)
  if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l) }
  const n = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1, d = rx * rx * y1 * y1 + ry * ry * x1 * x1
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, n / d))
  const cx1 = k * rx * y1 / ry, cy1 = -k * ry * x1 / rx
  const cx = cos * cx1 - sin * cy1 + (x0 + x) / 2, cy = sin * cx1 + cos * cy1 + (y0 + y) / 2
  const ang = (ux, uy, vx, vy) => Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy)
  const t1 = ang(1, 0, (x1 - cx1) / rx, (y1 - cy1) / ry)
  let dt = ang((x1 - cx1) / rx, (y1 - cy1) / ry, (-x1 - cx1) / rx, (-y1 - cy1) / ry)
  if (!sweep && dt > 0) dt -= 2 * Math.PI
  else if (sweep && dt < 0) dt += 2 * Math.PI
  const parts = Math.ceil(Math.abs(dt) / (Math.PI / 2) - 1e-9) || 1, step = dt / parts, h = 4 / 3 * Math.tan(step / 4)
  const pt = (t, f) => {
    const c = Math.cos(t), s = Math.sin(t), ex = rx * (c - f * s), ey = ry * (s + f * c)
    return [cx + cos * ex - sin * ey, cy + sin * ex + cos * ey]
  }
  for (let i = 0, t = t1; i < parts; i++, t += step) {
    const [ax, ay] = pt(t, h), [bx, by] = pt(t + step, -h), [ex, ey] = i === parts - 1 ? [x, y] : pt(t + step, 0)
    out.push(ax, ay, bx, by, ex, ey)
  }
}

export function parse(d) {
  const tk = String(d).match(NUM) || [], raw = []
  let i = 0, cmd = '', x = 0, y = 0, sx = 0, sy = 0, cpx = 0, cpy = 0, prev = '', sub = null
  const start = () => { if (!sub) { sub = [x, y]; raw.push(sub) } }
  const C = (a, b, c, e, f, g) => { start(); sub.push(a, b, c, e, f, g); x = f; y = g }
  while (i < tk.length) {
    if (/[a-zA-Z]/.test(tk[i])) cmd = tk[i++]
    else if (!cmd) { i++; continue }
    const lo = cmd.toLowerCase(), rel = cmd !== cmd.toUpperCase() ? 1 : 0, n = ARGS[lo]
    // arc flags may be written together ("0 1080 0"): each is one digit
    if (lo === 'a') for (const j of [i + 3, i + 4]) { const f = tk[j]; f && f.length > 1 && /^[01]/.test(f) && tk.splice(j, 1, f[0], f.slice(1)) }
    const a = tk.slice(i, i + n).map(Number); i += n
    if (a.length < n) break
    const X = v => v + rel * x, Y = v => v + rel * y
    if (lo === 'm') {
      x = X(a[0]); y = Y(a[1]); sx = x; sy = y; sub = null; start()
      cmd = rel ? 'l' : 'L' // more pairs after a moveto are lines
    } else if (lo === 'z') {
      start()
      if (x !== sx || y !== sy) C(x + (sx - x) / 3, y + (sy - y) / 3, x + 2 * (sx - x) / 3, y + 2 * (sy - y) / 3, sx, sy)
      sub.closed = true; sub = null; x = sx; y = sy
    } else if (lo === 'l' || lo === 'h' || lo === 'v') {
      const ex = lo === 'v' ? x : X(a[0]), ey = lo === 'h' ? y : lo === 'v' ? Y(a[0]) : Y(a[1])
      C(x + (ex - x) / 3, y + (ey - y) / 3, x + 2 * (ex - x) / 3, y + 2 * (ey - y) / 3, ex, ey)
    } else if (lo === 'c' || lo === 's') {
      const r = /[cs]/.test(prev)
      const [c1x, c1y] = lo === 'c' ? [X(a[0]), Y(a[1])] : r ? [2 * x - cpx, 2 * y - cpy] : [x, y]
      const o = lo === 'c' ? 2 : 0, c2x = X(a[o]), c2y = Y(a[o + 1]), ex = X(a[o + 2]), ey = Y(a[o + 3])
      cpx = c2x; cpy = c2y; C(c1x, c1y, c2x, c2y, ex, ey)
    } else if (lo === 'q' || lo === 't') {
      const [qx, qy] = lo === 'q' ? [X(a[0]), Y(a[1])] : /[qt]/.test(prev) ? [2 * x - cpx, 2 * y - cpy] : [x, y]
      const o = lo === 'q' ? 2 : 0, ex = X(a[o]), ey = Y(a[o + 1])
      cpx = qx; cpy = qy; C(x + 2 / 3 * (qx - x), y + 2 / 3 * (qy - y), ex + 2 / 3 * (qx - ex), ey + 2 / 3 * (qy - ey), ex, ey)
    } else if (lo === 'a') {
      start(); const ex = X(a[5]), ey = Y(a[6])
      arc(sub, x, y, a[0], a[1], a[2], +!!a[3], +!!a[4], ex, ey); x = ex; y = ey
    }
    prev = lo
  }
  // a lone moveto draws nothing
  return raw.filter(s => s.length > 2)
}

const r = (v, d) => +v.toFixed(d)
export const stringify = (raw, d = 3) => raw.map(s => {
  let out = `M${r(s[0], d)},${r(s[1], d)}`
  for (let i = 2; i < s.length; i += 6) out += `${i === 2 ? ' C' : ' '}${r(s[i], d)},${r(s[i + 1], d)} ${r(s[i + 2], d)},${r(s[i + 3], d)} ${r(s[i + 4], d)},${r(s[i + 5], d)}`
  return s.closed ? out + 'z' : out
}).join(' ')

// a point (and the tangent) of one cubic [x0,y0,c1x,c1y,c2x,c2y,x,y] at t
export function cubicAt(s, t, o = 0) {
  const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, e = t * t * t
  return {
    x: a * s[o] + b * s[o + 2] + c * s[o + 4] + e * s[o + 6], y: a * s[o + 1] + b * s[o + 3] + c * s[o + 5] + e * s[o + 7],
    dx: 3 * (u * u * (s[o + 2] - s[o]) + 2 * u * t * (s[o + 4] - s[o + 2]) + t * t * (s[o + 6] - s[o + 4])),
    dy: 3 * (u * u * (s[o + 3] - s[o + 1]) + 2 * u * t * (s[o + 5] - s[o + 3]) + t * t * (s[o + 7] - s[o + 5]))
  }
}

// de Casteljau: one cubic → two
export function split(s, t, o = 0) {
  const L = (a, b) => a + (b - a) * t
  const [x0, y0, x1, y1, x2, y2, x3, y3] = s.slice(o, o + 8)
  const ax = L(x0, x1), ay = L(y0, y1), bx = L(x1, x2), by = L(y1, y2), cx = L(x2, x3), cy = L(y2, y3)
  const dx = L(ax, bx), dy = L(ay, by), ex = L(bx, cx), ey = L(by, cy), fx = L(dx, ex), fy = L(dy, ey)
  return [[x0, y0, ax, ay, dx, dy, fx, fy], [fx, fy, ex, ey, cx, cy, x3, y3]]
}

// lengths: total, and per subpath the running length at each segment's end; _s keeps each segment's table (N samples a cubic)
export function measure(raw, N = 24) {
  let total = 0
  const segs = [], _s = []
  raw.forEach((s, k) => {
    const ends = []
    for (let i = 0; i + 8 <= s.length; i += 6) {
      const tbl = [0]
      let len = 0, p = cubicAt(s, 0, i)
      for (let j = 1; j <= N; j++) { const q = cubicAt(s, j / N, i); len += Math.hypot(q.x - p.x, q.y - p.y); tbl.push(len); p = q }
      _s.push({ k, i, at: total, len, tbl })
      total += len
      ends.push(total)
    }
    segs.push(ends)
  })
  return { total, segs, _s }
}

// the segment and its t at a length along the path
function locate(m, at) {
  const s = m._s
  if (!s.length) return null
  let lo = 0, hi = s.length - 1
  while (lo < hi) { const mid = (lo + hi) >> 1; if (s[mid].at + s[mid].len < at) lo = mid + 1; else hi = mid }
  const g = s[lo], l = Math.min(Math.max(at - g.at, 0), g.len), tbl = g.tbl
  let j = 1
  const N = tbl.length - 1
  while (j < N && tbl[j] < l) j++
  const span = tbl[j] - tbl[j - 1]
  return { g, t: (j - 1 + (span ? (l - tbl[j - 1]) / span : 0)) / N }
}

export function pointAt(raw, p, m = measure(raw)) {
  const L = locate(m, p * m.total)
  if (!L) return { x: 0, y: 0, angle: 0 }
  const c = cubicAt(raw[L.g.k], L.t, L.g.i)
  return { x: c.x, y: c.y, angle: Math.atan2(c.dy, c.dx) * 180 / Math.PI }
}

// the piece between fractions a and b (a < b) of the whole length
export function slice(raw, a, b, m = measure(raw)) {
  const A = locate(m, a * m.total), B = locate(m, b * m.total), out = []
  if (!A) return out
  let sub = null
  for (const g of m._s) {
    if (g.at + g.len < A.g.at || g.at > B.g.at) continue
    let seg = raw[g.k].slice(g.i, g.i + 8)
    if (g === B.g) seg = split(seg, g === A.g ? B.t : B.t)[0]
    if (g === A.g) seg = g === B.g ? split(seg, B.t ? A.t / B.t : 0)[1] : split(seg, A.t)[1]
    if (!sub || sub.k !== g.k) { sub = seg.slice(0, 2); sub.k = g.k; out.push(sub) }
    sub.push(...seg.slice(2))
  }
  out.forEach(s => delete s.k)
  return out
}

// a shape element's outline as a raw path, drawn from where the browser starts it
export function shapeToRaw(el) {
  const n = k => parseFloat(el.getAttribute(k)) || 0, tag = el.tagName.toLowerCase()
  let d
  if (tag === 'path') d = el.getAttribute('d')
  else if (tag === 'rect') {
    const x = n('x'), y = n('y'), w = n('width'), h = n('height')
    let rx = el.hasAttribute('rx') ? n('rx') : n('ry'), ry = el.hasAttribute('ry') ? n('ry') : rx
    rx = Math.min(rx, w / 2); ry = Math.min(ry, h / 2)
    d = rx && ry
      ? `M${x + rx},${y}H${x + w - rx}A${rx},${ry} 0 0 1 ${x + w},${y + ry}V${y + h - ry}A${rx},${ry} 0 0 1 ${x + w - rx},${y + h}H${x + rx}A${rx},${ry} 0 0 1 ${x},${y + h - ry}V${y + ry}A${rx},${ry} 0 0 1 ${x + rx},${y}z`
      : `M${x},${y}H${x + w}V${y + h}H${x}z`
  } else if (tag === 'circle' || tag === 'ellipse') {
    const cx = n('cx'), cy = n('cy'), rx = tag === 'circle' ? n('r') : n('rx'), ry = tag === 'circle' ? rx : n('ry')
    d = `M${cx + rx},${cy}A${rx},${ry} 0 0 1 ${cx},${cy + ry}A${rx},${ry} 0 0 1 ${cx - rx},${cy}A${rx},${ry} 0 0 1 ${cx},${cy - ry}A${rx},${ry} 0 0 1 ${cx + rx},${cy}z`
  } else if (tag === 'line') d = `M${n('x1')},${n('y1')}L${n('x2')},${n('y2')}`
  else d = 'M' + el.getAttribute('points') + (tag === 'polygon' ? 'z' : '')
  return parse(d)
}
