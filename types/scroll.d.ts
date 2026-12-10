import type { Animation, Targets, Target, Easing, Tween, TweenOptions } from './index.js'

export type Edge = 'top' | 'center' | 'bottom' | 'left' | 'right' | `${number}%` | number | (string & {})
export interface Align { element?: Edge; screen?: Edge; clamp?: boolean }
/** alignment, `'+=600'` (a distance), an absolute px value, the short form `'top 80%'`, or a function read on refresh */
export type ScrollPos = Align | number | string | ((zone: Zone) => Align | number | string)
export type Action = 'play' | 'pause' | 'resume' | 'reverse' | 'restart' | 'reset' | 'complete'
type ZoneFn = (zone: Zone) => void

export interface SnapObject {
  to: number | number[] | 'labels' | 'labelsDirectional' | ((progress: number, zone: Zone) => number)
  /** go to the next point the way the scroll went instead of the nearest; on for numbers, arrays and 'labelsDirectional' */
  directional?: boolean
  duration?: number | { min?: number; max?: number }
  delay?: number
  easing?: Easing
}

export interface ScrollVars {
  el?: Target
  toEl?: Target
  from?: ScrollPos
  to?: ScrollPos
  axis?: 'x' | 'y'
  scroller?: Target
  on?: {
    enter?: Action | ZoneFn; leave?: Action | ZoneFn; enterBack?: Action | ZoneFn; leaveBack?: Action | ZoneFn
    toggle?: ZoneFn; update?: ZoneFn; refresh?: ZoneFn
  }
  attached?: boolean
  /** seconds to catch up with the scroll (attached) */
  friction?: number
  toggleClass?: string | { targets: Targets; className: string }
  once?: boolean
  markers?: boolean | { startColor?: string; endColor?: string; indent?: number }
  remeasure?: boolean
  fastEnd?: boolean
  inPin?: Target
  /** needs `import 'mugitu/pin'` */
  pin?: boolean | Target
  pinSpacing?: boolean
  pinReparent?: boolean
  anticipatePin?: number
  /** needs `import 'mugitu/snap'` */
  snap?: SnapObject['to'] | SnapObject
}

export interface Zone {
  readonly progress: number
  readonly direction: 1 | -1
  readonly velocity: number
  readonly isActive: boolean
  readonly start: number
  readonly end: number
  readonly animation: Animation | null
  refresh(): void
  disable(): void
  enable(): void
  kill(): void
  revert(): void
}

export interface BatchVars extends Omit<ScrollVars, 'el' | 'on'> {
  interval?: number
  max?: number
  on?: { [K in 'enter' | 'leave' | 'enterBack' | 'leaveBack']?: (elements: Element[], zones: Zone[]) => void }
}

export const scrollZone: {
  (vars: ScrollVars): Zone
  refresh(): void
  onRefresh(fn: () => void): () => void
  batch(targets: Targets, vars?: BatchVars): Zone[]
}

export function scrollTo(target: Target | number | 'max', vars?: TweenOptions & {
  offset?: number | { x?: number; y?: number }
  axis?: 'x' | 'y'
  scroller?: Target
  stopOnUser?: boolean
  on?: { stopped?: (tween: Tween) => void }
}): Tween
