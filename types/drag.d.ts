import type { Targets } from './index.js'

type Handler = (this: Drag, e?: PointerEvent) => void | false
type Range = { min?: number; max?: number }
type SnapRule = number | number[] | ((v: number) => number)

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
  /** bounds: an element (or selector) it stays inside, or ranges */
  within?: string | Element | { x?: Range; y?: Range; rotate?: Range }
  /** 0: a hard edge; 0–1: that share of the way past it (it goes back on release) */
  stretch?: number
  /** 0–1: how much the element lags the pointer (0.5: half the move) */
  weight?: number
  /** while dragging (live, or always without fling) or on the landing: a step, values, a function, per axis, or points within a radius */
  snap?: SnapRule | { x?: SnapRule; y?: SnapRule; rotate?: SnapRule; values?: number[]; points?: { x: number; y: number }[]; radius?: number; live?: boolean }
  /** inertia on release: true, or its decay (default 1000: |v| / decay seconds) and duration bounds (default 0.5 … 2 s);
   * it lands where snap and within say, known before it renders (landing) */
  fling?: boolean | { decay?: number; duration?: number | { min?: number; max?: number } }
  /** near the edge of a scrolling ancestor (or the window) it scrolls: speed (1) and margin in px (40) */
  edgeScroll?: number | { speed?: number; margin?: number }
  /** a world from mugitu/physics: the body follows the drag and is thrown on release (no fling) */
  world?: import('./physics.js').World
  /** the first direction of the drag is the only one */
  lock?: boolean
  /** the press keeps its default (text selection, focus) */
  passthrough?: boolean
  /** the context menu opens on a long press / right click */
  contextMenu?: boolean
  /** false: links, buttons and fields inside are pressed as usual instead of dragging */
  grabClickables?: boolean
  /** what counts as clickable for grabClickables: false */
  isClickable?: (el: Element) => boolean
  /** returning false from drag or move undoes that move */
  on?: { press?: Handler; start?: Handler; drag?: Handler; move?: Handler; release?: Handler; end?: Handler; click?: Handler; fling?: Handler; rest?: Handler; lock?: (this: Drag, axis: 'x' | 'y') => void }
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
  /** where the fling lands, known from the release */
  landing: { x?: number; y?: number; rotate?: number }
  flinging: boolean
  dragging: boolean
  pressed: boolean
  enabled: boolean
  /** the axis lock chose */
  locked: 'x' | 'y' | null
  /** the position read again from the element and the bounds measured again */
  refresh(): this
  setWithin(within: DragVars['within']): this
  /** start dragging from an event of anywhere (center: the element's center jumps under the pointer) */
  grab(e: PointerEvent, opts?: { center?: boolean }): this
  drop(): this
  /** 'right', 'left-up'… from where the drag started, by velocity, or from another element ('clockwise'… with rotate) */
  direction(from?: 'start' | 'velocity' | Element | string): string
  /** seconds since the last drag ended (0 while dragging, Infinity before any) */
  sinceDrag(): number
  enable(): this
  disable(): this
  kill(): void
}

export interface DragFn {
  (target: Element, vars?: DragVars): Drag
  /** one Drag per element: a Drag when there is one, an array when there are several */
  (targets: Targets, vars?: DragVars): Drag | Drag[]
  /** the drag on an element */
  get(el: Targets): Drag | undefined
}
export const drag: DragFn
/** whether two elements overlap: at all, by more than n px each way, or by a share ('50%') of the smaller one's area */
export function overlaps(a: Targets, b: Targets, threshold?: number | string): boolean
