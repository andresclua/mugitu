type Shape = string | Element

export interface AlongVars {
  /** a selector, an element or a d string */
  path: Shape
  /** fractions of the length; past 1 goes round, start > end goes backwards */
  span?: { start?: number; end?: number }
  offset?: { x?: number; y?: number }
  /** an element: the path is laid where that element draws it on screen; 'self': the path starts where the element is */
  alignTo?: 'self' | Shape
  /** with alignTo: the element's point that sits on the path, in fractions of its box */
  pivot?: { x?: number; y?: number }
  /** turn with the path: true, or that many degrees more */
  face?: boolean | number
  /** samples per curve for the length table (default 24) */
  samples?: number
}
export type AlongValue = Shape | AlongVars

export declare const path: {}
