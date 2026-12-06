export type GestureEvent = 'up' | 'down' | 'left' | 'right' | 'change' | 'changeX' | 'changeY' | 'turnX' | 'turnY' | 'press' | 'release' | 'start' | 'drag' | 'end' | 'enter' | 'leave' | 'move' | 'click' | 'wheel' | 'lock' | 'rest'

export interface GestureOptions {
  /** what to listen to (default window); a selector takes the first match */
  target?: Window | Element | string
  /** any of 'wheel touch pointer scroll' (default 'wheel touch pointer'); 'touch' hears non-mouse pointers only */
  input?: string
  /** px the summed delta must reach before the change callbacks fire (default 0: any movement) */
  threshold?: number
  /** px from the press before a drag starts (default 0) */
  dragThreshold?: number
  /** a drag keeps the axis it starts on */
  lock?: boolean
  /** active listeners that cancel the wheel and pointer moves */
  prevent?: boolean
  /** multiplies the wheel deltas (-1 turns them around) */
  wheelScale?: number
  /** multiplies the scroll deltas */
  scrollScale?: number
  /** sum the events of a frame and fire once (default true) */
  perFrame?: boolean
  /** events that start inside these are skipped */
  ignore?: string | Element | Element[]
  /** return false to skip an event */
  filter?: (e: Event, isPointer: boolean) => boolean
  /** seconds without events before on.rest (default 0.25) */
  restDelay?: number
  on?: Partial<Record<GestureEvent, (g: Gesture) => void>>
}

export interface Gesture {
  readonly target: Window | Element
  /** the deltas of the last change, px */
  dx: number
  dy: number
  /** px per second; 0 half a second after the last movement */
  vx: number
  vy: number
  dragging: boolean
  pressed: boolean
  enabled: boolean
  enable(): this
  disable(): this
  kill(): void
}

/** wheel, touch, pointer and scroll as one stream of deltas with direction callbacks */
export function gesture(options: GestureOptions): Gesture
