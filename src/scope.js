import { setCollector, track } from './engine.js'
import { setScopeRoot } from './targets.js'

// collects everything with revert() created inside fn (and inside wrap/add later)
export function scope(fn, { root } = {}) {
  const items = []
  const inside = f => (...args) => {
    const prevC = setCollector(x => items.push(x)), prevR = root !== undefined ? setScopeRoot(root) : null
    try { return f(...args) } finally { setCollector(prevC); if (root !== undefined) setScopeRoot(prevR) }
  }
  const self = {
    items,
    add(f) { return inside(f)() },
    wrap: inside,
    revert() { for (let i = items.length; i--;) items[i].revert(); items.length = 0 }
  }
  track(self)
  fn && inside(fn)()
  return self
}

// media queries → scopes made and undone as they change
export function responsive(map, fn) {
  const offs = []
  const self = { revert() { offs.splice(0).forEach(f => f()) } }
  track(self)
  if (typeof matchMedia !== 'function') return self
  if (map.conditions) {
    const mqs = Object.entries(map.conditions).map(([k, q]) => [k, matchMedia(q)])
    let s = null, last
    const sync = () => {
      // queries that flip together each fire their own change, all of them after every list is up to date
      const now = mqs.map(([, mq]) => +mq.matches).join('')
      if (now === last) return
      last = now
      s && s.revert(); s = null
      const c = {}
      for (const [k, mq] of mqs) c[k] = mq.matches
      if (mqs.some(([, mq]) => mq.matches)) s = scope(() => fn(c))
    }
    for (const [, mq] of mqs) mq.addEventListener('change', sync)
    offs.push(() => { for (const [, mq] of mqs) mq.removeEventListener('change', sync); s && s.revert() })
    sync()
  } else {
    for (const [q, f] of Object.entries(map)) {
      const mq = matchMedia(q)
      let s = null
      const sync = () => {
        if (mq.matches && !s) s = scope(f)
        else if (!mq.matches && s) { s.revert(); s = null }
      }
      mq.addEventListener('change', sync)
      offs.push(() => { mq.removeEventListener('change', sync); s && s.revert() })
      sync()
    }
  }
  return self
}
