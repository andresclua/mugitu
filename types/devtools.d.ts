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
  /** frames per second, smoothed */
  fps: number
  /** the latest frame, ms */
  ms: number
  /** ms spent in each phase of the latest frame; animations: between read and update, flush: between update and render */
  phases: { read: number, animations: number, update: number, flush: number, render: number }
  /** layout reads in each phase of the latest frame (counted while watchLayout(true)) */
  layoutReads: { read: number, update: number, render: number }
  /** the last 120 frames; forced: a layout read outside the read phase */
  history: { ms: number, forced: boolean }[]
  /** the latest layout read outside the read phase (the first one of its frame); where: file.js:line */
  lastForced: { phase: 'update' | 'render', prop: string, where: string | null } | null
}

export interface Warning {
  level: 'error' | 'warn' | 'info'
  kind: 'empty' | 'fight' | 'layoutProp' | 'layoutRead' | 'detached'
  title: string
  hint: string
  /** file.js:line of the tween or read that caused it; null when not known, and always null for detached
   * (one warning counts every such tween) */
  where: string | null
  /** how many tweens made the same mistake at the same place (empty, layoutProp); 1 otherwise */
  count: number
}

/** a tween printed as the code that makes it: tweenTo('.card', { x: 10 }), or .tweenTo(..., pos) inside a sequence */
export function codeFor(t: { mode: 'to' | 'from' | 'fromTo', target: string, vars: object, pos?: string | number, inSequence: boolean }): string

/** the open panel (devtools.open() returns it) */
export interface Panel {
  readonly root: ShadowRoot
  select(e: Entry | 'all' | null): void
  tab(name: 'timeline' | 'inspector' | 'frame' | 'scroll' | 'warnings'): void
  seek(t: number): void
  loop(a: number | null, b?: number): void
  speed(x: number): void
  playPause(): void
  step(): void
  /** opens the inspector on an element: the tweens that move it, the first one shown */
  pick(el: Element): void
  /** crosshair: the next click on the page picks the element under it (the page never sees that click); Escape cancels */
  startPicking(): void
  /** changes that tween's own duration or delay, live; later children of its sequence stay in place. The change stays after close */
  tweak(e: Entry, v: { duration?: number, delay?: number }): void
  /** the tween as mugitu code (tweaks included), also written to the clipboard */
  copy(e: Entry): string
  /** scrolls the zone's scroller to where the zone starts (end: false) or ends (end: true) */
  scrollToZone(z: import('./scroll.js').Zone, end: boolean): void
  /** shows or hides the zone's markers (needs mugitu/markers); close puts back what the page had */
  markers(z: import('./scroll.js').Zone, on: boolean): void
  destroy(): void
}

/** the tweens that move an element, as entries (killed ones left out) */
export function tweensOf(el: Element): Entry[]

export const devtools: {
  /** shows the panel and returns it; null before the DOM is ready (it opens then). Importing devtools calls it,
   * unless the panel was closed with its × or Alt+Shift+D earlier in this tab's session */
  open(): Panel | null
  /** hides the panel and gives back what it changed; also forgets the mistakes noted so far */
  close(): void
  /** opens (returning the panel, or null before the DOM is ready) or closes (returning undefined) */
  toggle(): Panel | null | undefined
  readonly isOpen: boolean
  list(): Entry[]
  tweensOf(el: Element): Entry[]
  frame(): Frame
  /** common mistakes, without repeats: empty and layoutProp are noted when a tween is made and kept until close();
   * fight, layoutRead and detached are found in what is running now */
  warnings(): Warning[]
  /** every live scroll zone: made with scrollZone() or an animation's scroll option; killed ones leave */
  zones(): import('./scroll.js').Zone[]
  /** simulates prefers-reduced-motion: reduce for matchMedia queries made after devtools was imported, and runs
   * responsive() again; false gives the real value back. With no argument: whether it is on. CSS @media is not reached */
  reducedMotion(on?: boolean): boolean
}

/** starts or stops the frame meter; on while the panel is open (importing devtools opens it); meter(false) leaves the engine as it was */
export function meter(on: boolean): void

/** counts layout reads (offsetTop/Left/Width/Height, getBoundingClientRect, getComputedStyle) while on; off restores the originals */
export function watchLayout(on: boolean): void

/** runs fn with the registry looking away: nothing made inside it is listed */
export function own<T>(fn: () => T): T

/** see devtools.reducedMotion */
export function reducedMotion(on?: boolean): boolean
