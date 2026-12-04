// lag → (i, target, targets) => delay in seconds. Spreads like the reference library:
// a total (each × (n − 1), or each × max(rows, cols) on a grid) scaled by each target's distance from the origin,
// normalized between the nearest and the farthest target.
export function lagFn(lag) {
  if (typeof lag === 'function') return lag
  if (typeof lag === 'number') return i => i * lag
  // no 'from' means index 0, which on a grid is the first cell (not the 'start' corner)
  const { each = 0.1, total, from = 0, grid, axis } = lag
  let memo = null, memoFor = null
  const all = n => {
    const d = new Array(n)
    let base
    if (grid) {
      const [rows, cols] = grid
      const frac = { start: [0, 0], center: [0.5, 0.5], end: [1, 1] }[from]
      // a named origin sits at a fraction of the grid's extent; an index sits on its cell
      const ox = frac ? frac[0] * cols - 0.5 : from % cols, oy = frac ? frac[1] * rows - 0.5 : Math.floor(from / cols)
      for (let i = 0; i < n; i++) {
        const dx = (i % cols) - ox, dy = Math.floor(i / cols) - oy
        d[i] = axis === 'x' ? Math.abs(dx) : axis === 'y' ? Math.abs(dy) : Math.sqrt(dx * dx + dy * dy)
      }
      base = each * Math.max(rows, cols)
    } else {
      const o = from === 'center' ? (n - 1) / 2 : from === 'end' ? n - 1 : from === 'start' ? 0 : from
      for (let i = 0; i < n; i++) d[i] = Math.abs(i - o)
      base = each * (n - 1)
    }
    const min = Math.min(...d), span = Math.max(...d) - min, amount = total ?? base
    return d.map(x => span ? (x - min) / span * amount : 0)
  }
  return (i, _t, targets) => {
    const n = targets ? targets.length : 1
    if (memoFor !== targets || !memo || memo.length !== n) { memo = all(n); memoFor = targets }
    return memo[i]
  }
}
