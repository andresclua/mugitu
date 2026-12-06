export interface Bridge { kill(): void; pause(): void; play(): void }
export function bridge(options: {
  /** advances the other engine by dt seconds (a fixed 1/120) */
  step: (dt: number) => void
  /** [body, element or object] */
  pairs: [unknown, Element | object][]
  /** a body's center in stage px, rotate in radians */
  read: (body: any) => { x: number; y: number; rotate: number }
  scale?: number
  map?: { x?: string; y?: string; rotate?: string }
}): Bridge
