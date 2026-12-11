export function clamp(min: number, max: number, value: number): number
export function clamp(min: number, max: number): (value: number) => number
export function mapRange(inMin: number, inMax: number, outMin: number, outMax: number, value: number): number
export function mapRange(inMin: number, inMax: number, outMin: number, outMax: number): (value: number) => number
export function normalize(min: number, max: number, value: number): number
export function normalize(min: number, max: number): (value: number) => number
export function interpolate<T>(a: T, b: T, progress: number): T
export function interpolate<T>(a: T, b: T): (progress: number) => T
export function random(min: number, max: number, step?: number): number
export function random(min: number, max: number, step: number, asFunction: true): () => number
export function random(min: number, max: number, asFunction: true): () => number
export function random<T>(values: T[]): T
export function random<T>(values: T[], asFunction: true): () => T
export function snap(increment: number | number[], value: number): number
export function snap(increment: number | number[]): (value: number) => number
export function wrap(min: number, max: number, value: number): number
export function wrap(min: number, max: number): (value: number) => number
export function wrap<T>(values: T[], index: number): T
export function wrap<T>(values: T[]): (index: number) => T
export function toArray(targets: unknown): any[]
export function onScreen(el: Element, ratio?: number): boolean
export function screenPosition(el: Element): number
export function damp(current: number, target: number, lambda: number, dt: number): number
export function damp(current: number, target: number, lambda: number): (dt: number) => number
export interface Pointer {
  /** position in the viewport, px */
  x: number
  y: number
  /** velocity in px/s, smoothed; 0 once the pointer has been still for 100 ms */
  readonly vx: number
  readonly vy: number
  /** px/s */
  readonly speed: number
  /** direction of travel in degrees: 0 right, 90 down */
  readonly angle: number
  /** removes the listener */
  kill(): void
}
export function pointer(): Pointer
/** An easing as a function of t (0–1): a name like 'out2' or 'inOutExpo', a cubic-bezier array, or a function. */
export function ease(easing: string | [number, number, number, number] | ((t: number) => number)): (t: number) => number
