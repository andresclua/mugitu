let scopeRoot = null
export const setScopeRoot = r => { const prev = scopeRoot; scopeRoot = r; return prev }

const unref = r => (r && 'current' in r && !(typeof Element !== 'undefined' && r instanceof Element) ? r.current : r)

export function toArray(t, root = scopeRoot) {
  if (t == null) return []
  if (typeof t === 'string') {
    const base = unref(root) || (typeof document !== 'undefined' ? document : null)
    return base ? [...base.querySelectorAll(t)] : []
  }
  if (Array.isArray(t)) return t.flatMap(x => toArray(x, root))
  if (typeof t === 'object' && typeof t.length === 'number' && typeof t !== 'function' && !(typeof Element !== 'undefined' && t instanceof Element) && typeof t.item === 'function') return [...t]
  return [t]
}
