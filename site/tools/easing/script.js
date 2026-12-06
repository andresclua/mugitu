// the easing editor: same functions the library runs (bundled from src/easing.js at build time)
import { getEasing, bezier, spring, back, elastic, steps } from '../../../src/easing.js'

const $ = s => document.querySelector(s), r2 = n => Math.round(n * 100) / 100
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const PARAMS = {
  bezier: [['x1', 0.25, 0, 1, 0.01], ['y1', 0.1, -0.25, 1.25, 0.01], ['x2', 0.25, 0, 1, 0.01], ['y2', 1, -0.25, 1.25, 0.01]],
  spring: [['stiffness', 100, 10, 500, 1], ['damping', 10, 1, 60, 0.5], ['mass', 1, 0.1, 5, 0.1], ['velocity', 0, -20, 20, 0.5]],
  back: [['overshoot', 1.70158, 0, 5, 0.01]],
  elastic: [['amplitude', 1, 1, 3, 0.05], ['period', 0.3, 0.1, 1, 0.01]],
  steps: [['steps', 5, 1, 20, 1]]
}
let mode = 'bezier', v = {}, ease = t => t, dur = 1.2

function make() {
  const p = v[mode]
  if (mode === 'bezier') { ease = bezier(p.x1, p.y1, p.x2, p.y2); dur = 1.2; return `tweenTo(el, { x: 300, easing: [${[p.x1, p.y1, p.x2, p.y2].map(r2).join(', ')}] })` }
  if (mode === 'spring') {
    const o = { stiffness: p.stiffness, damping: p.damping }
    if (p.mass !== 1) o.mass = p.mass
    if (p.velocity) o.velocity = p.velocity
    ease = spring(o); dur = ease.duration
    return `import { spring } from 'mugitu'\n\n// the tween lasts as long as the spring takes to settle (${r2(dur)} s)\ntweenTo(el, { x: 300, easing: spring({ ${Object.entries(o).map(([k, x]) => `${k}: ${r2(x)}`).join(', ')} }) })`
  }
  dur = 1.2
  if (mode === 'back') { ease = back(p.overshoot); return `import { back } from 'mugitu'\n\ntweenTo(el, { x: 300, easing: back(${r2(p.overshoot)}) })` }
  if (mode === 'elastic') { ease = elastic(p.amplitude, p.period); return `import { elastic } from 'mugitu'\n\ntweenTo(el, { x: 300, easing: elastic(${r2(p.amplitude)}, ${r2(p.period)}) })` }
  ease = steps(p.steps); return `import { steps } from 'mugitu'\n\ntweenTo(el, { x: 300, easing: steps(${p.steps}) })`
}

const Y = n => 300 - n * 300
function draw() {
  $('#code code').textContent = make()
  let d = ''
  for (let i = 0; i <= 200; i++) { const t = i / 200; d += `${i ? 'L' : 'M'}${(t * 300).toFixed(1)} ${Y(ease(t)).toFixed(1)}` }
  $('#curve').setAttribute('d', d)
  const bz = mode === 'bezier', p = v.bezier
  for (const [h, l, x, y, ax, ay] of [['#h1', '#l1', p.x1, p.y1, 0, 0], ['#h2', '#l2', p.x2, p.y2, 1, 1]]) {
    $(h).toggleAttribute('hidden', !bz); $(l).style.display = bz ? '' : 'none'
    $(h).setAttribute('cx', x * 300); $(h).setAttribute('cy', Y(y))
    Object.entries({ x1: ax * 300, y1: Y(ay), x2: x * 300, y2: Y(y) }).forEach(([k, n]) => $(l).setAttribute(k, n))
  }
  play()
}

function panel() {
  $('#params').innerHTML = PARAMS[mode].map(([k, , min, max, step]) => `<label>${k}<input type="${mode === 'bezier' ? 'number' : 'range'}" name="${k}" min="${min}" max="${max}" step="${step}" value="${v[mode][k]}"><output>${mode === 'bezier' ? '' : r2(v[mode][k])}</output></label>`).join('')
}
for (const m in PARAMS) v[m] = Object.fromEntries(PARAMS[m].map(([k, d]) => [k, d]))
$('#params').addEventListener('input', e => {
  const [, , min, max] = PARAMS[mode].find(p => p[0] === e.target.name), n = Math.min(max, Math.max(min, +e.target.value || 0))
  v[mode][e.target.name] = n
  if (e.target.nextElementSibling.tagName === 'OUTPUT' && mode !== 'bezier') e.target.nextElementSibling.textContent = r2(n)
  draw()
})
document.querySelectorAll('[name=mode]').forEach(r => r.addEventListener('change', () => { mode = r.value; panel(); draw() }))

// drag the bezier handles
const plot = $('#plot')
let held = null
plot.addEventListener('pointerdown', e => { if (e.target.classList.contains('hdl')) { held = e.target.id === 'h1' ? 1 : 2; plot.setPointerCapture(e.pointerId) } })
plot.addEventListener('pointermove', e => {
  if (!held) return
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse())
  v.bezier['x' + held] = r2(Math.min(1, Math.max(0, pt.x / 300)))
  v.bezier['y' + held] = r2(Math.min(1.25, Math.max(-0.25, (300 - pt.y) / 300)))
  panel(); draw()
})
plot.addEventListener('pointerup', () => { held = null })

// the lanes: your curve against linear
let t0 = 0, raf = 0
function play() {
  cancelAnimationFrame(raf); clearTimeout(raf); t0 = performance.now()
  const lane = $('#ball').parentElement, w = () => lane.clientWidth - 54
  const tick = now => {
    const t = Math.min(1, (now - t0) / 1000 / dur)
    $('#ball').style.transform = `translateX(${ease(t) * w()}px)`
    $('#ref').style.transform = `translateX(${t * w()}px)`
    if (t < 1) raf = requestAnimationFrame(tick)
    else if (!still) raf = setTimeout(() => play(), 700)
  }
  raf = requestAnimationFrame(tick)
}
$('#replay').addEventListener('click', play)
$('#copy').addEventListener('click', async () => {
  await navigator.clipboard.writeText($('#code code').textContent)
  $('#copy').textContent = 'Copied'; setTimeout(() => $('#copy').textContent = 'Copy code', 1200)
})

// the table: one ball per curve, all on the same clock
if (!still) {
  const balls = [...document.querySelectorAll('.curves circle')].map(c => [c, c.dataset.e === 'steps(5)' ? steps(5) : getEasing(c.dataset.e)])
  const loop = now => {
    const t = Math.min(1, (now / 1000 % 2.2) / 1.6)
    for (const [c, f] of balls) { c.setAttribute('cx', t * 100); c.setAttribute('cy', 100 - f(t) * 100) }
    requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
}

panel(); draw()
