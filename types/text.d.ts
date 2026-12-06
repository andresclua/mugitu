type By = 'char' | 'word' | (string & {})

export interface WriteVars {
  value: string
  /** the step: a char (grapheme), a word, or text split by this string */
  by?: By
  classes?: { done?: string; pending?: string }
  /** a shorter new text is filled up to the old one: true (no-break spaces) or that char */
  pad?: boolean | string
  /** 'keep': spaces stay as written, else runs of them are one */
  spaces?: 'keep'
  /** the new text comes in from the end */
  reverse?: boolean
  /** only the steps that change count */
  diff?: boolean
  /** the duration from the steps: perChar seconds each, at most max */
  rate?: { perChar: number; max?: number }
  /** value is HTML, trusted like any markup the author writes (its inline handlers run; never pass user text): each element is one step */
  html?: boolean
  /** 'none': no aria-label nor aria-hidden span, the text written straight into the element (fastest; the screen reader
   * reads every step) */
  aria?: 'auto' | 'none'
}
export type WriteValue = string | WriteVars | ((index: number, target: any, targets: any[]) => string | WriteVars)

export interface ScrambleVars {
  /** the final text; true scrambles the text there now */
  value?: string | true
  chars?: 'upper' | 'lower' | 'mixed' | 'digits' | (string & {})
  /** seconds only scrambling before the text starts to show */
  hold?: number
  /** how often the scrambled chars change (1: every frame) */
  flicker?: number
  /** the length goes from the old text's to the new one's */
  growLength?: boolean
  by?: By
  reverse?: boolean
  classes?: { done?: string; pending?: string }
  /** 'none': no aria-label nor aria-hidden span (see WriteVars.aria) */
  aria?: 'auto' | 'none'
}
export type ScrambleValue = string | true | ScrambleVars | ((index: number, target: any, targets: any[]) => string | true | ScrambleVars)
