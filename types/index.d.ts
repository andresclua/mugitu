export type Target = string | Element | object | ArrayLike<Element> | null | undefined | Target[]
export type Targets = Target
export type EasingFn = (t: number) => number
export type EasingName =
  | 'linear'
  | `${'in' | 'out' | 'inOut'}${1 | 2 | 3 | 4 | 5 | 'Sine' | 'Expo' | 'Circ' | 'Back' | 'Elastic' | 'Bounce'}`
export type Easing = EasingName | EasingFn | [number, number, number, number]
export type Value = number | string
/** in an array of keyframes, null is the current value */
export type PropValue = Value | (Value | null)[] | ((index: number, target: any, targets: any[]) => Value | Value[])

export interface LagObject {
  each?: number
  total?: number
  from?: 'start' | 'center' | 'end' | number
  grid?: [number, number]
  axis?: 'x' | 'y'
}
export type Lag = number | LagObject | ((index: number, target: any, targets: any[]) => number)

export interface Callbacks<A> {
  onStart?: (anim: A) => void
  onUpdate?: (anim: A) => void
  onComplete?: (anim: A) => void
  onRepeat?: (anim: A) => void
  onReverseComplete?: (anim: A) => void
  onInterrupt?: (anim: A) => void
}

export interface TweenOptions extends Callbacks<Tween> {
  duration?: number
  delay?: number
  easing?: Easing
  easingEach?: Easing
  /** needs `import 'mugitu/path'`: number arrays become a curve through their values (x with y: a path), this curved */
  bend?: number
  /** with bend: each x/y point counts from the one before */
  relative?: boolean
  lag?: Lag
  repeat?: number
  repeatDelay?: number
  yoyo?: boolean
  paused?: boolean
  immediateRender?: boolean
  overwrite?: boolean
  clearProps?: string | true
  modify?: Record<string, (value: any, target: any) => any>
  round?: string | Record<string, number>
  keyframes?: Record<`${number}%`, Record<string, Value>>
  id?: string
  data?: unknown
  /** needs `import 'mugitu/scroll'` */
  scroll?: import('./scroll.js').ScrollVars
}

export type TweenVars = TweenOptions & {
  x?: PropValue; y?: PropValue; z?: PropValue; xPercent?: PropValue; yPercent?: PropValue
  rotate?: PropValue; rotateX?: PropValue; rotateY?: PropValue
  scale?: PropValue; scaleX?: PropValue; scaleY?: PropValue; skewX?: PropValue; skewY?: PropValue
  autoAlpha?: PropValue; transformOrigin?: string; svgOrigin?: string
  /** needs `import 'mugitu/svg'` */
  trace?: import('./svg.js').TraceValue | import('./svg.js').TraceValue[]
  /** needs `import 'mugitu/svg'` */
  morph?: import('./svg.js').MorphValue
  /** needs `import 'mugitu/path'` */
  along?: import('./path.js').AlongValue
  /** needs `import 'mugitu/text'` */
  write?: import('./text.js').WriteValue
  /** needs `import 'mugitu/text'` */
  scramble?: import('./text.js').ScrambleValue
  /** needs `import 'mugitu/physics/launch'` */
  launch?: import('./physics.js').LaunchValue
  [prop: string]: unknown
}

export interface Animation extends PromiseLike<void> {
  play(): this
  pause(): this
  resume(): this
  reverse(): this
  restart(): this
  seek(time: number | string): this
  kill(): this
  revert(): this
  invalidate(): this
  isActive(): boolean
  addCleanup(fn: () => void): void
  /** the scroll zone, when created with `scroll` (needs `import 'mugitu/scroll'`) */
  readonly zone?: import('./scroll.js').Zone
  progress: number
  time: number
  timeScale: number
  iteration: number
  totalProgress: number
  totalTime: number
  readonly duration: number
  readonly totalDuration: number
  readonly paused: boolean
  readonly reversed: boolean
}
export interface Tween extends Animation {}

export type Position = number | string
export interface SequenceOptions extends Callbacks<Sequence> {
  defaults?: TweenOptions
  repeat?: number
  repeatDelay?: number
  yoyo?: boolean
  paused?: boolean
  delay?: number
  /** needs `import 'mugitu/scroll'` */
  scroll?: import('./scroll.js').ScrollVars
}
export interface Sequence extends Animation {
  tweenTo(targets: Targets, vars: TweenVars, position?: Position): this
  tweenFrom(targets: Targets, vars: TweenVars, position?: Position): this
  tweenFromTo(targets: Targets, vars: TweenVars, position?: Position): this
  set(targets: Targets, vars: TweenVars, position?: Position): this
  call(fn: () => void, position?: Position): this
  add(child: Animation | (() => void), position?: Position): this
  label(name: string, position?: Position): this
  addPause(position?: Position): this
  removePause(position: Position): this
  removeLabel(name: string): this
  remove(child: Animation | string): this
  clear(): this
  playTo(to: Position, options?: { from?: Position }): this
  readonly currentLabel: string | undefined
  nextLabel(): string | undefined
  prevLabel(): string | undefined
  readonly labels: Record<string, number>
  readonly children: Animation[]
}

export function tweenTo(targets: Targets, vars: TweenVars): Tween
export function tweenFrom(targets: Targets, vars: TweenVars): Tween
export function tweenFromTo(targets: Targets, vars: TweenVars): Tween
export function set(targets: Targets, vars: TweenVars): Tween
export function defaults(vars: TweenOptions): TweenOptions
export function sequence(vars?: SequenceOptions): Sequence

export function spring(o?: { stiffness?: number; damping?: number; mass?: number; velocity?: number }): EasingFn & { duration: number }
export function back(overshoot?: number): EasingFn
export function elastic(amplitude?: number, period?: number): EasingFn
export function steps(n: number): EasingFn

export function kill(targets: Targets, options?: { complete?: boolean }): void
export function isAnimating(targets: Targets): boolean
export function wait(seconds: number, fn?: () => void): Animation
export function read(target: Target, prop: string, unit?: string): any
export function setter(target: Targets, prop: string, unit?: string): (value: Value) => void
export function follow(target: Targets, prop: string, options?: { duration?: number, easing?: Easing }): (value: number) => void

export interface Scope {
  revert(): void
  add<T>(fn: () => T): T
  wrap<F extends (...args: any[]) => any>(fn: F): F
}
export function scope(fn?: () => void, options?: { root?: Element | { current: Element | null } | null }): Scope
export function responsive<C extends Record<string, string>>(
  options: { conditions: C }, fn: (conditions: { [K in keyof C]: boolean }) => void): { revert(): void }
export function responsive(map: Record<string, () => void>): { revert(): void }

export interface Adapter {
  test(target: any): boolean
  get(target: any, prop: string): any
  set(target: any, prop: string, value: any): void
}
export function adapter(a: Adapter): () => void

export type Phase = 'read' | 'update' | 'render'
export const engine: {
  time: number
  timeScale: number
  fps: number
  lagSmoothing: number
  manual: boolean
  add(fn: (dt: number) => void | false, phase?: Phase): () => void
  tick(dt: number): void
  flush(): void
}
