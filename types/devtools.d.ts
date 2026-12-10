export interface Entry {
  anim: import('./index.js').Animation
  kind: 'tween' | 'sequence'
  /** a tween: its first target's #id, else tag.class1.class2, plus " (n)" for several; a sequence: its first label, else "sequence" */
  name: string
  /** file.js:line of the code that made it; null when not known (made before devtools was imported) */
  where: string | null
  parent: Entry | null
  children: Entry[]
  zone: import('./scroll.js').Zone | null
}

export interface Frame {
  fps?: number
  ms?: number
  worst?: number
  jobs?: number
  animations?: number
}

export interface Warning {
  code: string
  message: string
  entry?: number
}

export const devtools: {
  open(): void
  close(): void
  toggle(): void
  readonly isOpen: boolean
  list(): Entry[]
  frame(): Frame
  warnings(): Warning[]
}

/** runs fn with the registry looking away: nothing made inside it is listed */
export function own<T>(fn: () => T): T
