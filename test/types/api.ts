import { tweenTo, tweenFrom, tweenFromTo, set, defaults, sequence, spring, kill, wait, scope, responsive, engine } from 'mugitu'
import { clamp, wrap, interpolate } from 'mugitu/utils'

declare const el: Element
tweenTo('.box', { x: 200, rotate: 90, duration: 1, easing: 'out3' })
tweenFrom('.title', { y: 40, autoAlpha: 0 })
tweenFromTo('.bar', { scaleX: [0, 1], autoAlpha: [0, 1] })
tweenTo('.ball', { y: [0, -120, 0] })
tweenTo('.card', { keyframes: { '50%': { y: -40, rotate: 5 }, '100%': { y: 0, rotate: 0 } }, easingEach: 'inOut2' })
tweenTo(el, { x: 1, easing: spring({ stiffness: 200 }), lag: { each: 0.1, from: 'center', grid: [3, 3] } })
tweenTo({ position: { y: 0 } }, { 'position.y': 2, modify: { x: (v: number) => v % 10 }, round: 'x,y' })
set('.item', { y: -40, autoAlpha: 0 })
defaults({ duration: 0.8, easing: 'out3' })
const s = sequence({ defaults: { duration: 0.6 }, repeat: 2, yoyo: true, repeatDelay: 0.5, paused: true })
  .tweenFrom('.logo', { scale: 0 })
  .tweenFrom('.nav a', { y: -20, lag: 0.05 }, '-=0.3')
  .tweenTo('.cta', { scale: 1 }, '<0.2')
  .label('fin')
  .set('.bg', { autoAlpha: 0 }, 'fin+=1')
  .call(() => {}, '>')
  .addPause()
s.playTo('fin', { from: 0 })
const label: string | undefined = s.currentLabel
async function f() { await tweenTo(el, { x: 1 }); await wait(1) }
kill('.box', { complete: true })
const sc = scope(() => {}, { root: el })
const handler = sc.wrap((e: number) => e * 2)
const n: number = handler(2)
responsive({ conditions: { isDesktop: '(min-width: 800px)' } }, c => { const d: boolean = c.isDesktop })
engine.manual = true
engine.tick(1 / 60)
const c: number = clamp(0, 1, 2)
const w = wrap(['a', 'b'])
const s2: string = w(3)
const i: { a: number } = interpolate({ a: 0 }, { a: 1 }, 0.5)
// @ts-expect-error unknown easing names are rejected
tweenTo(el, { easing: 'outQuad' })
export { label, f, n, c, s2, i }

import { scrollZone, scrollTo } from 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/snap'
tweenFrom('.card', { y: 40, autoAlpha: 0, lag: 0.1, scroll: {
  el: '.cards', toEl: '.otro', from: { element: 'top', screen: 'bottom-=100', clamp: true }, to: '+=600', axis: 'y',
  on: { enter: 'play', leaveBack: 'reverse', update: self => self.progress, refresh: self => self.start },
  attached: true, friction: 0.4, pin: true, pinSpacing: true, anticipatePin: 1,
  snap: { to: 'labels', duration: { min: 0.2, max: 0.6 }, delay: 0.1, easing: 'inOut2' },
  toggleClass: 'active', once: true, markers: true, scroller: '.panel', inPin: '.pinned', remeasure: true, fastEnd: true
} })
const zone = scrollZone({ el: '.precios', toggleClass: { targets: '.nav', className: 'dark' } })
scrollZone({ el: '.precios', markers: { startColor: '#fff447', endColor: 'orange', indent: 20 } })
// @ts-expect-error fontSize is not an option
scrollZone({ el: '.precios', markers: { fontSize: 12 } })
zone.disable(); zone.enable(); zone.kill()
scrollZone.batch('.tile', { interval: 0.1, max: 6, on: { enter: els => tweenTo(els, { y: 0 }) } })
scrollZone.refresh(); const off: () => void = scrollZone.onRefresh(() => {}); off()
scrollTo('#precios', { offset: { y: 80 }, duration: 1, stopOnUser: true, on: { stopped: () => {} } })
scrollTo('max', { axis: 'x' })
sequence({ scroll: { el: '.s', attached: true, snap: 1 / 4 } })

import { split } from 'mugitu/split'
const sp = split('.title', 'lines,words', { mask: 'lines', autoSplit: true, classes: { line: 'l l-++' }, aria: 'auto',
  on: { split: self => tweenFrom(self.lines, { y: 20 }), revert: () => {} } })
sp.chars.forEach(c => c.textContent); sp.revert()
split('.t', 'lines', { index: true, lineBoxes: false })
// @ts-expect-error mask takes lines, words or chars
split('.t', 'chars', { mask: 'letters' })

import { alter } from 'mugitu/alter'
const st = alter.capture('.card', { props: 'backgroundColor' })
alter.from(st, { absolute: true, scale: true, lag: 0.05, on: { enter: els => tweenFrom(els, { opacity: 0 }) } }).then(() => {})
alter('.card', () => {}, { duration: 0.6 }); alter.fit('.a', '.b', { scale: true, getVars: true }); alter.get(document.body)
st.compare(alter.capture('.card')).enter.length; alter.group('g').add({ capture: () => {}, animate: () => {} })
// @ts-expect-error on.enter receives elements, not a state
alter.from(st, { on: { enter: (s: number) => {} } })
import { svg } from 'mugitu/svg'
tweenTo('path', { trace: { start: 0.2, end: 0.8, wrap: false } }); tweenFromTo('path', { trace: [0, 1] })
tweenTo('#blob', { morph: { to: '#star', mode: 'rotational', startPoint: 'auto', pair: 'size', decimals: 2 } })
const len: number = svg.length(document.querySelector('path')!); svg.traced(document.querySelector('path')!).start
const p0: SVGPathElement = svg.toPath(document.querySelector('rect')!, { replace: false })
const at = svg.pointAt('M0 0 L10 10', 0.5, { angle: true }); const ax: number = at.x
const tot: number = svg.measure(p0).total; const piece: string = svg.slice(p0, 0.2, 0.8)
const am: DOMMatrix = svg.alignMatrix(p0, document.body, { pivot: { x: 0.5, y: 0.5 } })
svg.defaults({ decimals: 1, mode: 'rotational' })
import 'mugitu/path'
tweenTo('.a', { along: '#route' })
tweenTo('.a', { along: { path: 'M0 0 L10 10', span: { start: 0.2, end: 1.5 }, offset: { x: 2 }, samples: 12 } })
tweenTo('.a', { along: { path: '#r', alignTo: '#r', pivot: { x: 0.5, y: 0.5 }, face: 90 } })
tweenTo('.a', { x: [0, 120, 240], y: [0, -80, 0], bend: 1, relative: false })

import 'mugitu/text'
tweenTo('.h', { write: 'Hola' }); tweenTo('.h', { write: { value: 'Hola <b>mundo</b>', html: true, by: 'word', classes: { done: 'a' }, pad: '·', spaces: 'keep', reverse: true, diff: true, rate: { perChar: 0.04, max: 3 } } })
tweenTo('.h', { scramble: true }); tweenTo('.h', { scramble: { value: 'MUGITU', chars: 'upper', hold: 0.5, flicker: 1, growLength: true } })
tweenTo('.h', { scramble: { value: 'A', classes: { done: 'a', pending: 'b' }, aria: 'none' } }); tweenTo('.h', { scramble: (i: number) => 'A' + i })
tweenTo('.h', { write: { value: 'A', aria: 'none' } })

import { fling, track, velocity } from 'mugitu/fling'
import type { Tween } from 'mugitu'
const fl: Tween = fling('.c', { x: { velocity: 'auto', min: 0, max: 900, land: (v: number) => Math.round(v / 300) * 300 }, decay: 200, duration: { min: 0.3, max: 3 }, onComplete: () => {} })
fling('.c', { y: { velocity: -500, land: [0, 300, 600] }, duration: 1 })
const tk = track('.c', 'x,y'); const vx: number = velocity('.c', 'x'); tk.kill()

import { drag, overlaps } from 'mugitu/drag'
const dg = drag('.knob', { axis: 'x', handle: '.grip', cursor: { idle: 'grab', active: 'grabbing' }, raise: true, threshold: 2, nativeScroll: true, on: { drag() { return this.x > 100 ? false : undefined }, click(e) { e?.preventDefault() } } })
const one = drag.get('.knob'); one && one.disable().enable().kill()
const d3 = drag('.k', { within: '.track', stretch: 0.5, weight: 0.2, snap: { x: 50, y: [0, 100], live: true }, lock: true, passthrough: true, contextMenu: true, grabClickables: false, isClickable: el => el.tagName === 'A', on: { lock(axis) { axis === 'x' } } }) as import('mugitu/drag').Drag
d3.refresh().setWithin({ x: { min: 0, max: 100 } }).grab(new PointerEvent('pointerdown'), { center: true }).drop()
const dir: string = d3.direction('velocity'); const sd: number = d3.sinceDrag(); const ov: boolean = overlaps('.a', '.b', '50%')
drag('.k', { snap: v => v, within: { rotate: { min: 0, max: 90 } }, axis: 'rotate' })
const d4 = drag('.k', { fling: { decay: 800, duration: { min: 0.3, max: 3 } }, edgeScroll: { speed: 2, margin: 60 }, on: { fling() { this.landing.x }, rest() {} } }) as import('mugitu/drag').Drag
const lx: number | undefined = d4.landing.x; const fl2: boolean = d4.flinging; drag('.k', { fling: true, edgeScroll: 1 })

import { gesture } from 'mugitu/gesture'
const gs = gesture({ target: window, input: 'wheel touch', threshold: 10, dragThreshold: 5, lock: true, prevent: true, wheelScale: -1, scrollScale: 1, perFrame: false, ignore: '.no', filter: (e, isPointer) => isPointer, restDelay: 0.3, on: { down: s => { s.dy }, turnY: s => { s.vy }, lock: () => {}, rest: () => {} } })
const gd: boolean = gs.dragging || gs.pressed; gs.disable().enable().kill()
// @ts-expect-error input is a string
gesture({ input: 3 })

import { physics } from 'mugitu/physics'
import 'mugitu/physics/launch' // launch: its own import
import { bridge } from 'mugitu/physics/bridge'
const wd = physics({ stage: '.stage', bodies: '.box', statics: '.floor', gravity: { y: 1800 }, air: 0.01, bounce: 0.4, friction: 0.5, inset: 2, pointer: { grab: true, push: 60 }, debug: true, on: { hit: h => { h.speed }, rest: () => {} } })
sequence().add(wd.drop('.box')).add(wd.home('.box', { easing: 'out3', lag: 0.02 }))
wd.push('.box', { x: 300, spin: 90 }); const lk = wd.link([100, 0], '.box', { length: 120, rigid: true }); wd.unlink(lk)
wd.sensor('.cup', { on: { change: n => { n.toFixed() } } }); wd.refresh(); wd.pause(); wd.play(); wd.kill()
const n1: number = wd.bodies.length; physics.get('.stage')?.wake()
physics({ stage: { width: 800, height: 600 }, map: { x: 'pos.x', rotate: 'angle' }, scale: 2, pointer: { grab: '.handle' } })
drag('.box', { world: wd })
const br = bridge({ step: dt => { dt.toFixed() }, pairs: [[{}, '.box' as unknown as Element]], read: () => ({ x: 0, y: 0, rotate: 0 }), scale: 1, map: { x: 'x' } }); br.pause(); br.play(); br.kill()
tweenTo('.ball', { launch: { speed: 800, angle: -60, gravity: 980, air: 0.1 }, duration: 2 })
tweenTo('.ball', { launch: { x: { speed: 300, air: 0.2 }, rotate: { speed: 360, accel: -180 } }, duration: 2 })
// @ts-expect-error speed is a number
tweenTo('.ball', { launch: { speed: 'fast' } })

import { auto, parse } from 'mugitu/auto'
const ws: import('mugitu/physics').World[] = auto.scan(document.body); auto.revert(); const po: Record<string, unknown> = parse('a: 1')
// @ts-expect-error root is an element or a document
auto.scan(3)

// an element gives one Drag; a list or selector may give several
declare const knob: HTMLElement
const dOne: import('mugitu/drag').Drag = drag(knob)
drag(document.querySelectorAll('.k')); drag([knob, knob])
// null in keyframes: the current value
tweenTo('.k', { x: [null, 100, 0] })

import { useMugitu } from 'mugitu/react'
declare const ref: { current: HTMLElement | null }
const { wrap: rw, scope: rs } = useMugitu(() => { tweenTo('.t', { x: 1 }) }, { root: ref, deps: [1] })
const spin: () => void = rw(() => {}); rs.revert()
// @ts-expect-error deps is an array
useMugitu(() => {}, { deps: 1 })
