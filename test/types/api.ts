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
