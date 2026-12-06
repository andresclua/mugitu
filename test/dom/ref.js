// The reference library, loaded only for comparison tests (never part of the package).
let ready
export const loadRef = () => ready ||= (async () => {
  const load = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: no })))
  await load('/node_modules/gsap/dist/gsap.min.js')
  await load('/node_modules/gsap/dist/ScrollTrigger.min.js')
  await load('/node_modules/gsap/dist/ScrollToPlugin.min.js')
  await load('/node_modules/gsap/dist/SplitText.min.js')
  await load('/node_modules/gsap/dist/Flip.min.js')
  await load('/node_modules/gsap/dist/DrawSVGPlugin.min.js')
  await load('/node_modules/gsap/dist/MorphSVGPlugin.min.js')
  await load('/node_modules/gsap/dist/MotionPathPlugin.min.js')
  await load('/node_modules/gsap/dist/TextPlugin.min.js')
  await load('/node_modules/gsap/dist/ScrambleTextPlugin.min.js')
  await load('/node_modules/gsap/dist/Draggable.min.js')
  await load('/node_modules/gsap/dist/InertiaPlugin.min.js')
  await load('/node_modules/gsap/dist/Observer.min.js')
  await load('/node_modules/gsap/dist/Physics2DPlugin.min.js')
  await load('/node_modules/gsap/dist/PhysicsPropsPlugin.min.js')
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText, Flip, DrawSVGPlugin, MorphSVGPlugin, MotionPathPlugin, TextPlugin, ScrambleTextPlugin, Draggable, InertiaPlugin, Observer, Physics2DPlugin, PhysicsPropsPlugin)
  return { gsap, Observer, ScrollTrigger, SplitText, Flip, DrawSVGPlugin, MorphSVGPlugin, MotionPathPlugin, TextPlugin, ScrambleTextPlugin, Draggable, InertiaPlugin }
})()
// one frame of the browser, so scroll events and observers fire
export const frame = () => new Promise(r => requestAnimationFrame(() => r()))
