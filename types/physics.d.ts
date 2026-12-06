import type { Targets, Tween, Easing } from './index.js'
export * from './bridge.js'

type Num = number | ((i: number, target: unknown, targets: unknown[]) => number)
/** `tweenTo(t, { launch })`: physics as a formula (needs `import 'mugitu/physics/launch'` or `'mugitu/physics'`) */
export type LaunchValue =
  | { speed?: Num; angle?: Num; gravity?: Num; accel?: Num; accelAngle?: Num; air?: Num }
  | { [prop: string]: { speed?: Num; accel?: Num; air?: Num } }

export interface Body {
  el?: Element; obj?: object; x: number; y: number; vx: number; vy: number; angle: number; av: number
  w: number; h: number; r: number; static?: boolean; sensor?: boolean; sleep: boolean; kin?: boolean
}
export interface Link { length: number; stiffness: number; damping: number; rigid?: boolean }
export interface PhysicsOptions {
  /** the element whose box is the world (default the window), or a size for objects */
  stage?: Targets | { width: number; height: number }
  bodies?: Targets; statics?: Targets
  /** px/s² (default { x: 0, y: 2200 }) */
  gravity?: { x?: number; y?: number }
  air?: number; bounce?: number; friction?: number
  /** shrinks every element's collision shape by this many px */
  inset?: number; shape?: 'box' | 'circle'
  substeps?: boolean; rotate?: boolean
  /** don't add `bodies` yet (drop them later) */
  wait?: boolean
  /** grab: every body, or only those inside elements matching a selector */
  pointer?: { grab?: boolean | string; push?: number }
  /** objects: where x, y and rotate live, and the scale between their units and px */
  map?: { x?: string; y?: string; rotate?: string }; scale?: number
  debug?: boolean | CanvasRenderingContext2D
  on?: { hit?: (h: { speed: number; a: unknown; b: unknown }) => void; rest?: () => void }
}
export interface World {
  bodies: Body[]; gravity: { x: number; y: number }; timeScale: number; air: number; bounce: number; friction: number
  stats: { sub: number; pairs: number; awake: number }
  add(targets: Targets, body?: Partial<Body> & { shape?: 'box' | 'circle'; density?: number; group?: unknown }): Body[]
  statics(targets: Targets): Body[]
  remove(targets: Targets): void
  /** a zero-length step: alone it runs next frame; in a sequence, forward drops and backward homes */
  drop(targets: Targets): Tween
  home(targets: Targets, options?: { easing?: Easing; lag?: number }): Tween
  /** adds velocity: px/s, and spin in degrees/s */
  push(targets: Targets, v: { x?: number; y?: number; spin?: number }): void
  link(a: Targets | [number, number], b: Targets | [number, number], options?: Partial<Link>): Link
  unlink(link: Link): void
  sensor(targets: Targets, options?: { on?: { change?: (count: number) => void } }): void
  wake(): void; refresh(): void; play(): void; pause(): void; kill(): void
}
export declare const physics: {
  (options?: PhysicsOptions): World
  /** the world of a stage */
  get(stage: Targets): World | undefined
}
