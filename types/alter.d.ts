import type { Targets, Sequence, Tween, Animation, Callbacks, Easing, Lag } from './index.js'

export interface CaptureVars {
  /** extra CSS properties to capture and animate, comma separated ('backgroundColor,color') */
  props?: string
  /** skip rotation and skew: faster when nothing is rotated */
  simple?: boolean
}

export interface ElementState {
  element: Element
  id: string
  isVisible: boolean
  display: string
  position: string
  width: number
  height: number
  opacity: number
  bounds: { left: number, top: number, width: number, height: number }
  matrix: DOMMatrix
  props: Record<string, string | number>
}

export interface State {
  readonly elements: Element[]
  elementStates: ElementState[]
  idLookup: Record<string, ElementState>
  add(state: State): State
  compare(later: State): { changed: Element[], unchanged: Element[], enter: Element[], leave: Element[] }
  update(): State
  clear(): State
  makeAbsolute(): Element[]
  getProperty(el: Element, prop: string): string | number | undefined
}

export interface AlterVars extends Callbacks<Sequence>, CaptureVars {
  duration?: number
  delay?: number
  easing?: Easing
  lag?: Lag
  absolute?: boolean | Targets
  absoluteOnLeave?: boolean
  scale?: boolean
  nested?: boolean
  prune?: boolean
  fade?: boolean
  spin?: boolean | number | ((index: number, el: Element, els: Element[]) => number)
  zIndex?: number
  toggleClass?: string
  targets?: Targets
  on?: { enter?: (els: Element[]) => Animation | void, leave?: (els: Element[]) => Animation | void }
}

export interface FitVars extends AlterVars {
  fitChild?: Element
  getVars?: boolean
}

export interface GroupAction {
  /** returns the state the action animates from (kept in self.state) */
  capture?: (self: GroupAction) => State | void
  /** may wait for something (a fetch): the group goes on when every load called done() */
  load?: (done: () => void) => void
  apply?: (self: GroupAction) => void
  animate?: (self: GroupAction) => Animation | void
  state?: State
}

export interface Group {
  add(action: GroupAction | ((self: GroupAction) => Animation | void)): GroupAction
  run(skipCapture?: boolean): Sequence
  capture(): Group
  kill(): Group
  /** the sequence of the last run */
  timeline?: Sequence
}

export interface Alter {
  /** capture, change the layout, animate from where things were */
  (targets: Targets, change: () => void, vars?: AlterVars): Sequence
  capture(targets: Targets, vars?: CaptureVars): State
  from(state: State, vars?: AlterVars): Sequence
  to(state: State, vars?: AlterVars): Sequence
  fromTo(from: State, to: State, vars?: AlterVars): Sequence
  fit(el: Targets, dest: Targets | State, vars?: FitVars): Tween | Record<string, unknown> | null
  makeAbsolute(targets: Targets | State): Element[]
  get(el: Element): Sequence | undefined
  mapPoint(from: Element, to: Element, point: { x: number, y: number }): { x: number, y: number }
  group(id: string): Group
}

export const alter: Alter
