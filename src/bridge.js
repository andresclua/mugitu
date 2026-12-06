// mugitu/physics/bridge: another physics engine moves the elements. Its step runs at a fixed 1/120 s in the engine's
// update phase; each pair's body is read and written to its target: an element through the transform cache (x and y from
// where the layout put it, rotate in degrees), an object through map (times scale; rotate as the engine gives it)
import { engine } from './engine.js'
import { setter, read } from './control.js'

const DT = 1 / 120, setPath = (o, p, v) => { const k = p.split('.'), last = k.pop(); k.reduce((a, c) => a[c], o)[last] = v }

export function bridge({ step, pairs, read: get, scale = 1, map }) {
  const m = { x: 'x', y: 'y', rotate: 'rotation', ...map }
  // an element's origin: where the body is now, less the element's current offset
  const ps = pairs.map(([b, t]) => {
    if (!t.nodeType) return { b, t }
    const p = get(b)
    return { b, t, ox: p.x - (+read(t, 'x') || 0), oy: p.y - (+read(t, 'y') || 0), w: ['x', 'y', 'rotate'].map(k => setter(t, k)) }
  })
  let acc = 0, running = true
  const off = engine.add(dt => {
    if (!running) return
    acc = Math.min(acc + dt, 1 / 20)
    while (acc >= DT - 1e-9) { step(DT); acc -= DT }
    for (const q of ps) {
      const p = get(q.b)
      if (q.w) { q.w[0](p.x - q.ox); q.w[1](p.y - q.oy); q.w[2](p.rotate * 180 / Math.PI) }
      else { setPath(q.t, m.x, p.x * scale); setPath(q.t, m.y, p.y * scale); m.rotate && setPath(q.t, m.rotate, p.rotate) }
    }
  }, 'update')
  return { kill: off, pause() { running = false }, play() { running = true } }
}
