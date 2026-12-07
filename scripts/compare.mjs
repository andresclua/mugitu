// Sizes for /compare: the same job written with each library, bundled the same way (esbuild --minify, ESM, tree-shaken,
// gzip -9, 1 kB = 1000 B). null = the package has no way to do that job. Writes site/compare/sizes.json.
// Run: npm run build && node scripts/compare.mjs
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { readFile, writeFile } from 'node:fs/promises'

const root = new URL('../', import.meta.url).pathname
const v = async p => JSON.parse(await readFile(`${root}node_modules/${p}/package.json`, 'utf8')).version
const LIBS = { mugitu: (await readFile(`${root}package.json`, 'utf8')).match(/"version": "([^"]+)"/)[1], gsap: await v('gsap'), anime: await v('animejs'), motion: await v('motion') }
const G = p => `import { gsap } from 'gsap'; import { ${p} } from 'gsap/${p}'; gsap.registerPlugin(${p});`

// [id, the job, { lib: [what is imported, code] | null }]
const JOBS = [
  ['tween', 'One tween', {
    mugitu: ['tweenTo', `import { tweenTo } from 'mugitu'; tweenTo('.a', { x: 100 })`],
    gsap: ['gsap.to', `import { gsap } from 'gsap'; gsap.to('.a', { x: 100 })`],
    anime: ['animate', `import { animate } from 'animejs'; animate('.a', { x: 100 })`],
    motion: ['animate', `import { animate } from 'motion'; animate('.a', { x: 100 })`] }],
  ['sequence', 'A timeline of three tweens', {
    mugitu: ['sequence', `import { sequence } from 'mugitu'; sequence().tweenTo('.a', { x: 100 }).tweenTo('.b', { y: 50 }).tweenTo('.c', { rotate: 90 })`],
    gsap: ['gsap.timeline', `import { gsap } from 'gsap'; gsap.timeline().to('.a', { x: 100 }).to('.b', { y: 50 }).to('.c', { rotation: 90 })`],
    anime: ['createTimeline', `import { createTimeline } from 'animejs'; createTimeline().add('.a', { x: 100 }).add('.b', { y: 50 }).add('.c', { rotate: 90 })`],
    motion: ['animate (sequence)', `import { animate } from 'motion'; animate([['.a', { x: 100 }], ['.b', { y: 50 }], ['.c', { rotate: 90 }]])`] }],
  ['scroll', 'A tween scrubbed by scroll', {
    mugitu: ['tweenTo + scroll', `import { tweenTo } from 'mugitu'; import 'mugitu/scroll'; tweenTo('.a', { x: 100, scroll: { el: '.a', attached: true } })`],
    gsap: ['gsap.to + ScrollTrigger', `${G('ScrollTrigger')} gsap.to('.a', { x: 100, scrollTrigger: { trigger: '.a', scrub: true } })`],
    anime: ['animate + onScroll', `import { animate, onScroll } from 'animejs'; animate('.a', { x: 100, autoplay: onScroll({ target: '.a', sync: true }) })`],
    motion: ['animate + scroll', `import { animate, scroll } from 'motion'; scroll(animate('.a', { x: 100 }), { target: document.querySelector('.a') })`] }],
  ['pin', 'Scroll with a pinned section', {
    mugitu: ['tweenTo + scroll + pin', `import { tweenTo } from 'mugitu'; import 'mugitu/scroll'; import 'mugitu/pin'; tweenTo('.a', { x: 100, scroll: { el: '.s', pin: true, attached: true } })`],
    gsap: ['gsap.to + ScrollTrigger', `${G('ScrollTrigger')} gsap.to('.a', { x: 100, scrollTrigger: { trigger: '.s', pin: true, scrub: true } })`],
    anime: null, motion: null }],
  ['split', 'Split text into words and animate them in', {
    mugitu: ['split + tweenFrom', `import { tweenFrom } from 'mugitu'; import { split } from 'mugitu/split'; tweenFrom(split('.t', 'words').words, { y: 20, opacity: 0, lag: 0.05 })`],
    gsap: ['SplitText + gsap.from', `${G('SplitText')} gsap.from(new SplitText('.t', { type: 'words' }).words, { y: 20, opacity: 0, stagger: 0.05 })`],
    anime: ['splitText + animate', `import { animate, splitText, stagger } from 'animejs'; animate(splitText('.t', { words: true }).words, { y: [20, 0], opacity: [0, 1], delay: stagger(50) })`],
    motion: null }],
  ['layout', 'Animate a layout change (FLIP)', {
    mugitu: ['alter', `import { alter } from 'mugitu/alter'; const s = alter.capture('.c'); document.body.classList.toggle('grid'); alter.from(s, { duration: 0.6 })`],
    gsap: ['Flip', `${G('Flip')} const s = Flip.getState('.c'); document.body.classList.toggle('grid'); Flip.from(s, { duration: 0.6 })`],
    anime: ['createLayout', `import { createLayout } from 'animejs'; const l = createLayout('.list'); l.update(() => document.body.classList.toggle('grid'))`],
    motion: ['animateLayout', `import { animateLayout } from 'motion'; animateLayout('.list', () => document.body.classList.toggle('grid'), { duration: 0.6 })`] }],
  ['draw', 'Draw an SVG stroke', {
    mugitu: ['svg (trace)', `import { tweenFrom } from 'mugitu'; import 'mugitu/svg'; tweenFrom('path', { trace: 0 })`],
    gsap: ['DrawSVG', `${G('DrawSVGPlugin')} gsap.from('path', { drawSVG: 0 })`],
    anime: ['svg.createDrawable', `import { animate, svg } from 'animejs'; animate(svg.createDrawable('path'), { draw: ['0 0', '0 1'] })`],
    motion: ['animate (pathLength)', `import { animate } from 'motion'; animate('path', { pathLength: [0, 1] })`] }],
  ['morph', 'Morph one SVG shape into another', {
    mugitu: ['svg (morph)', `import { tweenTo } from 'mugitu'; import 'mugitu/svg'; tweenTo('#a', { morph: '#b' })`],
    gsap: ['MorphSVG', `${G('MorphSVGPlugin')} gsap.to('#a', { morphSVG: '#b' })`],
    anime: ['svg.morphTo', `import { animate, svg } from 'animejs'; animate('#a', { d: svg.morphTo('#b') })`],
    motion: null }],
  ['along', 'Move along an SVG path, turning with it', {
    mugitu: ['path (along)', `import { tweenTo } from 'mugitu'; import 'mugitu/path'; tweenTo('.a', { along: { path: '#p', face: true } })`],
    gsap: ['MotionPath', `${G('MotionPathPlugin')} gsap.to('.a', { motionPath: { path: '#p', autoRotate: true } })`],
    anime: ['svg.createMotionPath', `import { animate, svg } from 'animejs'; animate('.a', { ...svg.createMotionPath('#p') })`],
    motion: null }],
  ['scramble', 'Scramble text into new text', {
    mugitu: ['text (scramble)', `import { tweenTo } from 'mugitu'; import 'mugitu/text'; tweenTo('.t', { scramble: 'Hello' })`],
    gsap: ['ScrambleText', `${G('ScrambleTextPlugin')} gsap.to('.t', { scrambleText: 'Hello' })`],
    anime: ['scrambleText', `import { animate, scrambleText } from 'animejs'; animate('.t', { innerHTML: scrambleText('Hello') })`],
    motion: null }],
  ['drag', 'Drag with inertia on release', {
    mugitu: ['drag + fling', `import { drag } from 'mugitu/drag'; import 'mugitu/fling'; drag('.a', { fling: true })`],
    gsap: ['Draggable + Inertia', `import { gsap } from 'gsap'; import { Draggable } from 'gsap/Draggable'; import { InertiaPlugin } from 'gsap/InertiaPlugin'; gsap.registerPlugin(Draggable, InertiaPlugin); Draggable.create('.a', { inertia: true })`],
    anime: ['createDraggable', `import { createDraggable } from 'animejs'; createDraggable('.a')`],
    motion: ['drag', `import { drag } from 'motion'; drag('.a')`] }],
  ['gesture', 'Wheel, touch and pointer gestures', {
    mugitu: ['gesture', `import { gesture } from 'mugitu/gesture'; gesture({ el: window, input: ['wheel', 'touch', 'pointer'], on: { up: () => {}, down: () => {} } })`],
    gsap: ['Observer', `${G('Observer')} Observer.create({ target: window, type: 'wheel,touch,pointer', onUp: () => {}, onDown: () => {} })`],
    anime: null, motion: null }],
  ['launch', 'Throw with speed, angle and gravity', {
    mugitu: ['launch', `import { tweenTo } from 'mugitu'; import 'mugitu/physics/launch'; tweenTo('.a', { launch: { speed: 500, angle: -60, gravity: 900 }, duration: 2 })`],
    gsap: ['Physics2D', `${G('Physics2DPlugin')} gsap.to('.a', { physics2D: { velocity: 500, angle: -60, gravity: 900 }, duration: 2 })`],
    anime: null, motion: null }]
]

const kB = async code => {
  const r = await build({ stdin: { contents: code, resolveDir: root }, bundle: true, minify: true, format: 'esm', target: 'es2020', write: false, logLevel: 'error' })
  return gzipSync(r.outputFiles[0].contents, { level: 9 }).length / 1000
}
const jobs = []
for (const [id, job, libs] of JOBS) {
  const row = { id, job, libs: {} }
  for (const lib in LIBS) row.libs[lib] = libs[lib] && { imports: libs[lib][0], kB: await kB(libs[lib][1]) }
  jobs.push(row)
  console.log(job.padEnd(44), Object.entries(row.libs).map(([l, x]) => `${l} ${x ? x.kB.toFixed(2) : '—'}`).join('  '))
}
await writeFile(`${root}site/compare/sizes.json`, JSON.stringify({ measured: new Date().toISOString().slice(0, 10), versions: LIBS, jobs }, null, 1) + '\n')
