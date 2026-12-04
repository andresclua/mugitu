import { dom, isEl } from './dom.js'

// How values are read and written on a target. Last registered wins; then DOM elements; plain objects are the fallback.
const list = []

function path(t, k) {
  if (k.indexOf('.') < 0) return [t, k]
  const ks = k.split('.')
  for (let i = 0; i < ks.length - 1; i++) t = t[ks[i]]
  return [t, ks[ks.length - 1]]
}

export const objectAdapter = {
  get(t, k) { const [o, key] = path(t, k); return o[key] },
  set(t, k, v) { const [o, key] = path(t, k); o[key] = v }
}

export function adapter(a) {
  list.push(a)
  return () => { const i = list.indexOf(a); if (i >= 0) list.splice(i, 1) }
}

export function adapterFor(t) {
  for (let i = list.length; i--;) if (list[i].test(t)) return list[i]
  return isEl(t) ? dom : objectAdapter
}
