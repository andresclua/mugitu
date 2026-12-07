import { tweenTo, tweenFromTo } from '../../../src/index.js'
import { alter } from '../../../src/alter.js'

// reduced motion: the layout changes at once, nothing animates
const calm = matchMedia('(prefers-reduced-motion: reduce)')
const run = (targets, change, vars) => calm.matches ? change() : alter(targets, change, vars)
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)]
// a group of buttons where one is on
const press = (btns, on) => btns.forEach(b => b.setAttribute('aria-pressed', b === on))

// hero: shuffle the letters (and turn them once on the way)
const letters = $('#letters')
$('#shuffle').addEventListener('click', () => {
  run('#letters i', () => {
    const els = $$('i', letters)
    for (let i = els.length; i > 1; i--) letters.appendChild(els.splice(Math.random() * i | 0, 1)[0])
    if (letters.textContent === 'alter') letters.appendChild(letters.firstElementChild)
  }, { duration: 0.9, easing: 'inOut3', lag: 0.05, spin: (i) => i % 2 ? -1 : 1 })
})

// 01: grid ↔ list
const grid = $('#cards'), views = $$('[data-view]')
views.forEach(b => b.addEventListener('click', () => {
  if (b.getAttribute('aria-pressed') === 'true') return
  press(views, b)
  run('.card', () => grid.classList.toggle('list'), {
    duration: 0.7, easing: 'inOut3', lag: 0.04
  })
}))

// 02: filter with enter and leave
const tags = $$('[data-tag]', $('#filter .tools'))
const show = tag => $$('.tile').forEach(t => t.classList.toggle('off', tag !== 'all' && t.dataset.tag !== tag))
tags.forEach(b => b.addEventListener('click', () => {
  if (b.getAttribute('aria-pressed') === 'true') return
  press(tags, b)
  const tag = b.dataset.tag
  run('.tile', () => show(tag), {
    duration: 0.6, easing: 'out3', absoluteOnLeave: true,
    on: {
      enter: els => tweenFromTo(els, {
        opacity: [0, 1], scale: [0.5, 1], duration: 0.4 }),
      leave: els => tweenTo(els, {
        opacity: 0, scale: 0.5, duration: 0.3 })
    }
  })
}))

// 03: thumbnail to stage, a real new parent
const stage = $('#stage'), strip = $('#strip')
// every picture's own slot in the strip
const homes = new Map($$('.ph').map((p, i) => [p, $$('.slot', strip)[i]]))
const home = el => homes.get(el)
strip.addEventListener('click', e => {
  const picked = e.target.closest('.ph')
  if (!picked) return
  const onStage = stage.firstElementChild
  run([picked, onStage], () => {
    home(onStage).appendChild(onStage)
    stage.appendChild(picked)
  }, { duration: 0.8, easing: 'inOut3', zIndex: 5 })
  picked.setAttribute('aria-pressed', 'true'); onStage.setAttribute('aria-pressed', 'false')
  picked.focus()
})

// 04: capture, render elsewhere, animate from the capture
const bars = $('#bars'), N = 24
const vals = Array.from({ length: N }, (_, i) => 12 + i * 88 / (N - 1))
for (const v of vals) { const b = document.createElement('i'); b.className = 'bar'; b.style.height = v + '%'; b.dataset.v = v; bars.appendChild(b) }
const shuffled = () => { const a = $$('.bar', bars); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]] } return a }
const render = order => { order.forEach(b => bars.appendChild(b)); bars.classList.toggle('sorted', !!order.sorted) }
render(shuffled())
const orders = $$('[data-order]')
orders.forEach(b => b.addEventListener('click', () => {
  press(orders, b)
  const order = b.dataset.order === 'sort' ? Object.assign($$('.bar', bars).sort((x, y) => x.dataset.v - y.dataset.v), { sorted: true }) : shuffled()
  if (calm.matches) return render(order)
  const before = alter.capture('.bar', { props: 'backgroundColor' })
  render(order)
  alter.from(before, { duration: 0.9, easing: 'inOut3', lag: 0.025 })
}))
