import { useEffect, useLayoutEffect, useRef } from 'react'
import { scope } from './scope.js'

// layout effect in the browser (runs before paint: no flash), plain effect on the server (no SSR warning)
const useIso = typeof document !== 'undefined' ? useLayoutEffect : useEffect

// one scope per component, rooted at its element: fn runs inside it on mount and when deps change, and everything
// it made is reverted first and on unmount (StrictMode's first mount included). wrap() is stable across renders.
export function useMugitu(fn, { root, deps = [] } = {}) {
  const s = useRef()
  s.current ||= scope(null, { root })
  useIso(() => { const sc = s.current; sc.add(fn); return () => sc.revert() }, deps)
  return { scope: s.current, wrap: s.current.wrap }
}
