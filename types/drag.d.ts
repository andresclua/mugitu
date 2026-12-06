import type { Targets } from './index.js'

type Handler = (this: Drag, e?: PointerEvent) => void | false
type Range = { min?: number; max?: number }

export interface DragVars {
  /** what the pointer moves: x, y, both, or the rotation around the center */
  axis?: 'x' | 'y' | 'xy' | 'rotate'
  /** the element is pressed from here instead (a selector inside it, or an element) */
  handle?: string | Element
  /** cursor while idle and while pressed; false leaves it alone */
  cursor?: { idle?: string; active?: string } | false
  /** pressing brings it above the others (z-index) */
  raise?: boolean
  /** px the pointer moves before it counts as a drag (less is a click) */
  threshold?: number
  /** the browser may still scroll along the axis that is not dragged (touch) */
  nativeScroll?: boolean
  /** returning false from drag or move undoes that move */
  on?: { press?: Handler; start?: Handler; drag?: Handler; move?: Handler; release?: Handler; end?: Handler; click?: Handler }
}

export interface Drag {
  readonly el: Element
  x: number
  y: number
  rotate: number
  /** the change of the last move */
  dx: number
  dy: number
  pointer: { x: number; y: number }
  dragging: boolean
  pressed: boolean
  enabled: boolean
  enable(): this
  disable(): this
  kill(): void
}

export interface DragFn {
  (targets: Element | string, vars?: DragVars): Drag | Drag[]
  /** the drag on an element */
  get(el: Targets): Drag | undefined
}
export const drag: DragFn
