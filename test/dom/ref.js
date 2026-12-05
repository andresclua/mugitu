// The reference library, loaded only for comparison tests (never part of the package).
let ready
export const loadRef = () => ready ||= (async () => {
  const load = src => new Promise((ok, no) => document.head.append(Object.assign(document.createElement('script'), { src, onload: ok, onerror: no })))
  await load('/node_modules/gsap/dist/gsap.min.js')
  await load('/node_modules/gsap/dist/ScrollTrigger.min.js')
  await load('/node_modules/gsap/dist/ScrollToPlugin.min.js')
  await load('/node_modules/gsap/dist/SplitText.min.js')
  await load('/node_modules/gsap/dist/Flip.min.js')
  gsap.registerPlugin(ScrollTrigger, ScrollToPlugin, SplitText, Flip)
  return { gsap, ScrollTrigger, SplitText, Flip }
})()
// one frame of the browser, so scroll events and observers fire
export const frame = () => new Promise(r => requestAnimationFrame(() => r()))
