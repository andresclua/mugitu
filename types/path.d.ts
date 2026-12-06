type Shape = string | Element

export interface AlongVars {
  /** a selector, an element or a d string */
  path: Shape
  /** fractions of the length; past 1 goes round, start > end goes backwards */
  span?: { start?: number; end?: number }
  offset?: { x?: number; y?: number }
  /** samples per curve for the length table (default 24) */
  samples?: number
}
export type AlongValue = Shape | AlongVars

export declare const path: {}
