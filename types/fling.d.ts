import type { Targets, Tween, TweenOptions } from './index.js'

export interface FlingProp {
  /** px (or units) per second; 'auto': the velocity track() measured */
  velocity: number | 'auto'
  /** where it lands: a function of the natural end (and the velocity), the closest of some values, or a value */
  land?: number | number[] | ((natural: number, velocity: number) => number)
  min?: number
  max?: number
}
export type FlingVars = Omit<TweenOptions, 'duration' | 'easing'> & {
  /** how fast it slows down: the natural duration is |velocity| / decay (default 100) */
  decay?: number
  /** a fixed duration, or bounds for it (default 0.2 … 10 s) */
  duration?: number | { min?: number; max?: number }
} & { [prop: string]: FlingProp | unknown }

/** inertia from a velocity, landing where `land` says: the duration and the end are known when it starts */
export function fling(targets: Targets, vars: FlingVars): Tween
/** follows props of targets each frame, so velocity() can read them */
export function track(targets: Targets, props: string): { kill(): void }
/** the tracked velocity of a prop, per second (0 when not tracked) */
export function velocity(target: Targets, prop: string): number
