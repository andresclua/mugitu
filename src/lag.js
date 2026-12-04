// lag → (i, target, targets) => delay in seconds
export function lagFn(lag) {
  if (typeof lag === 'function') return lag
  if (typeof lag === 'number') return i => i * lag
  const { each, total, from = 'start', grid, axis } = lag
  return (i, _t, targets) => {
    const n = targets ? targets.length : 1
    let d, max
    if (grid) {
      const [c, r] = grid, x = i % c, y = i / c | 0
      const [fx, fy] = from === 'center' ? [(c - 1) / 2, (r - 1) / 2]
        : from === 'end' ? [c - 1, r - 1]
        : from === 'start' ? [0, 0] : [from % c, from / c | 0]
      const dist = (a, b) => axis === 'x' ? Math.abs(a) : axis === 'y' ? Math.abs(b) : Math.hypot(a, b)
      d = dist(x - fx, y - fy)
      max = Math.max(dist(fx, fy), dist(c - 1 - fx, fy), dist(fx, r - 1 - fy), dist(c - 1 - fx, r - 1 - fy))
    } else {
      const f = from === 'center' ? (n - 1) / 2 : from === 'end' ? n - 1 : from === 'start' ? 0 : from
      d = Math.abs(i - f)
      max = Math.max(f, n - 1 - f)
    }
    const step = total != null ? (max ? total / max : 0) : (each ?? 0.1)
    return d * step
  }
}
