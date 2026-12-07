import type { Scope } from './index.js'

/** Runs fn inside a scope rooted at the component's element; reverts it on unmount and before fn runs again when deps change. */
export function useMugitu(
  fn: () => void,
  options?: { root?: { current: Element | null } | Element | null; deps?: readonly unknown[] }
): { scope: Scope; wrap: Scope['wrap'] }
