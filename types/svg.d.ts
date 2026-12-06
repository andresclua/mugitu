/** A path as cubics: one flat array per subpath, [x0, y0, c1x, c1y, c2x, c2y, x, y, …] */
export type RawPath = number[][]
type Shape = string | Element

export interface TraceVars {
  /** fractions 0–1, or strings with % or px ("20%", "40px") */
  start?: number | string
  end?: number | string
  /** false: what passes the end does not wrap to the start */
  wrap?: boolean
  /** measure the length on every frame (automatic with vector-effect: non-scaling-stroke) */
  live?: boolean
}
export type TraceValue = number | string | TraceVars

export interface MorphVars {
  to: Shape
  mode?: 'linear' | 'rotational'
  /** rotational: the point each shape turns about */
  pivot?: string | { from: string; to: string }
  startPoint?: 'auto' | 'reverse' | number | Record<number, number>
  pair?: 'size' | 'position' | 'complexity'
  decimals?: number
  handles?: 'angle' | 'linear'
  /** needs import 'mugitu/svg-even' */
  even?: boolean | number | { points?: number; keepCorners?: boolean; curviness?: number }
  /** false: the element's d is left alone (draw it yourself in on.frame) */
  updatePath?: boolean
  on?: { frame?: (path: RawPath, el: Element) => void }
}
export type MorphValue = Shape | MorphVars

export interface Svg {
  length(el: Element): number
  traced(el: Element): { start: number; end: number }
  toPath(el: Element, options?: { replace?: boolean }): SVGPathElement
  match(a: Shape, b: Shape, options?: Partial<MorphVars>): [RawPath, RawPath] & { startPoint: number }
  parse(d: string): RawPath
  stringify(path: RawPath, decimals?: number): string
  defaults(vars: Partial<Pick<MorphVars, 'mode' | 'pair' | 'decimals' | 'handles'>>): void
  pointAt(path: Shape, p: number, options?: { angle?: boolean }): { x: number; y: number; angle?: number }
  measure(path: Shape): { total: number; segs: number[][] }
  slice(path: Shape, start: number, end: number): string
  /** from's own transform that lays it on to; pivot in fractions of each box (default its corner) */
  alignMatrix(from: Element, to: Element, options?: { pivot?: { x: number; y: number } }): DOMMatrix
}
export declare const svg: Svg
