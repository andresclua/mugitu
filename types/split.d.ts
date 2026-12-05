import type { Targets } from './index.js'

export interface SplitVars {
  /** wrap each line, word or char in a box with overflow: clip, for reveals */
  mask?: 'lines' | 'words' | 'chars'
  /** split again when the width changes or a font loads */
  autoSplit?: boolean
  /** classes for the pieces; `++` becomes the piece's index from 1 */
  classes?: { char?: string, word?: string, line?: string }
  /** 'auto': the text goes to aria-label and the pieces are aria-hidden */
  aria?: 'auto' | 'hidden' | 'none'
  /** CSS variables --char-index, --word-index, --line-index on the pieces (from 0, per element) and --*-total on the element */
  index?: boolean
  /** false: no line elements; each word carries --line-index instead (faster; no line masks) */
  lineBoxes?: boolean
  on?: { split?: (self: Split) => { revert(): unknown } | void, revert?: (self: Split) => void }
}

export interface Split {
  chars: HTMLElement[]
  words: HTMLElement[]
  lines: HTMLElement[]
  masks: HTMLElement[]
  elements: Element[]
  revert(): void
}

/** Splits text into chars, words and/or lines ('lines,words,chars'), keeping the HTML inside. */
export function split(target: Targets, type?: string, vars?: SplitVars): Split
