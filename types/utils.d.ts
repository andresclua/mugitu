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
