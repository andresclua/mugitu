import type { World } from './physics.js'
/** reads `data-` attributes and calls the same API; the page is scanned on load */
export declare const auto: {
  /** builds the worlds and reveals inside root (once per element); returns the worlds */
  scan(root?: Element | Document): World[]
  /** takes back everything scan made inside root */
  revert(root?: Element | Document): void
}
/** 'gravity.y: 2200; rotate: false' → { gravity: { y: 2200 }, rotate: false } */
export function parse(s: string): Record<string, unknown>
