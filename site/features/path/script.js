// mugitu/path feature page: every demo runs on the library's source
import { tweenTo, read, scope } from '../../../src/index.js'
import '../../../src/path.js'
import '../../../src/scroll.js'

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)]
const center = { x: 0.5, y: 0.5 }

// twenty beads, built here so the HTML stays short
const beads = $('#beads')
for (let i = 0; i < 20; i++) {
  const b = document.createElement('i'), s = Math.round(30 - i * 1.1)
  b.className = 'bead'; b.style.setProperty('--s', s)
  beads.append(b)
}

// ---- 03 · bend: the ball draws its own trail
const trail = $('#trail'), ball = $('#ball')
let pts = []
const drawTrail = () => {
  pts.push(`${(+read(ball, 'x')).toFixed(1)},${(+read(ball, 'y')).toFixed(1)}`)
  trail.setAttribute('points', pts.join(' '))
}
let bend = 1
const throwBall = () => {
  pts = []
  const tw = tweenTo('.ball', {
    x: [60, 230, 400, 570, 740],
    y: [300, 70, 250, 60, 300],
    bend, duration: 1.8, easing: 'inOut1',
    onUpdate: drawTrail
  })
  // reduced motion: the whole curve at once (seek fires no callbacks, so the trail is drawn here)
  if (calm) for (let k = 0; k <= 60; k++) { tw.seek(1.8 * k / 60); drawTrail() }
}
for (const b of $$('[data-bend]')) b.addEventListener('click', () => {
  bend = +b.dataset.bend
  $('#bendVal').textContent = b.dataset.bend
  for (const o of $$('[data-bend]')) o.setAttribute('aria-pressed', o === b)
  throwBall()
})

// ---- 04 · span: the car
// each run starts from the car as the HTML left it: alignTo measures the element with its current rotation
let car
const runCar = (start, end) => {
  $('#spanVal').textContent = `{ start: ${start}, end: ${end} }`
  car && car.revert()
  const tw = car = tweenTo('.car', {
    along: { path: '#track', alignTo: '#track',
             pivot: center, face: true,
             span: { start, end } },
    duration: 3, easing: 'inOut3'
  })
  if (calm) tw.seek(3)
}
for (const b of $$('[data-span]')) b.addEventListener('click', () => runCar(...b.dataset.span.split(',').map(Number)))

// ---- the motion that depends on layout: built in a scope, built again when the width changes
let s, beadTween
function build() {
  s && s.revert()
  s = scope(() => {
    // hero: one tween, round and round
    const hero = tweenTo('#heroPlane', {
      along: { path: '#sky', alignTo: '#sky', pivot: center, face: true },
      duration: 7, easing: 'inOut1', repeat: -1
    })
    if (calm) hero.pause().seek(7 * 0.42)

    // 01 · the scroll flies the plane
    tweenTo('#routePlane', {
      along: { path: '#route', alignTo: '#route', pivot: center, face: true },
      easing: 'linear',
      ...(calm ? { duration: 0.001 } : { scroll: { el: '.sky', attached: true, friction: 0.6 } })
    })

    // 02 · twenty beads on one closed path
    beadTween = tweenTo('.bead', {
      along: i => ({ path: '#eight', alignTo: '#eight',
                     pivot: center,
                     span: { start: -i / 50, end: 1 - i / 50 } }),
      duration: 4, easing: 'linear', repeat: -1
    })
    if (calm || paused) beadTween.pause()
    if (calm) beadTween.seek(0.0001)
  })
  // the ball and the car sit at their start
  throwBall()
  runCar(0, 1)
}

let paused = calm
const toggle = $('#beadToggle')
toggle.setAttribute('aria-pressed', paused)
toggle.addEventListener('click', () => {
  paused = !paused
  paused ? beadTween.pause() : beadTween.play()
  toggle.setAttribute('aria-pressed', paused)
  $('#beadState').textContent = paused ? 'paused' : 'twenty beads, one tween'
})

await document.fonts.ready
build()
let w = innerWidth, timer
addEventListener('resize', () => {
  if (innerWidth === w) return
  w = innerWidth; clearTimeout(timer); timer = setTimeout(build, 200)
})
