export interface Entry {
  id: number
  kind: 'tween' | 'sequence' | 'scroll' | 'pin' | 'snap' | 'physics' | 'job'
  label: string
  targets: number
  progress: number
  duration: number
  paused: boolean
  parent: number | null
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
