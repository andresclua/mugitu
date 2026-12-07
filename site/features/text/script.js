// /features/text: write and scramble on the real library. With reduced motion, nothing animates: the HTML already
// holds every final text, and the interactive demos write theirs at once (duration 0)
import { tweenTo, sequence } from '../../../src/index.js'
import '../../../src/scroll.js'
import '../../../src/text.js'

const still = matchMedia('(prefers-reduced-motion: reduce)')
const $ = s => document.querySelector(s)

// hero: the title decodes itself once
if (!still.matches) tweenTo('#title', { scramble: { value: true, by: 'word', chars: 'lower', hold: 0.3 }, duration: 1.4, easing: 'out2' })

// 01 · write + classes: the lines are dim until they are typed
const term = $('#term')
let typing
if (!still.matches) {
  term.classList.add('armed')
  const classes = { done: 'typed', pending: 'ghost' }
  const type = (value, duration) => ({ write: { value, classes }, duration })
  typing = sequence({ defaults: { easing: 'linear' }, scroll: { el: '.term' } })
    .tweenTo('.l1', type('npm install mugitu', 1.1))
    .tweenTo('.l2', type('added 1 package in 0.4s', 0.25), '+=0.3')
    .tweenTo('.l3', type('npm run dev', 0.7), '+=0.5')
}
$('#replay-term').addEventListener('click', () => typing && typing.restart())

// 02 · scramble + chars
let chars = '░▒▓█'
const decode = scroll => still.matches ? null : tweenTo('.signal', {
  scramble: { value: 'Small code. Big result.', chars, hold: 0.4 },
  duration: 1.6,
  ...(scroll && { scroll: { el: '.signal' } })
})
decode(true)
for (const b of document.querySelectorAll('[data-chars]')) b.addEventListener('click', () => {
  chars = b.dataset.chars
  for (const o of document.querySelectorAll('[data-chars]')) o.setAttribute('aria-pressed', o === b)
  $('#chars-code').textContent = `'${chars}'`
  decode(false)
})

// 03 · by: 'word' + diff
const line = {
  Lisbon: 'Today in Lisbon it is 21° and sunny.',
  Oslo: 'Today in Oslo it is 4° and snowing.',
  Tokyo: 'Today in Tokyo it is 18° and cloudy.',
  Lima: 'Today in Lima it is 24° and sunny.'
}
const cities = document.querySelectorAll('[data-city]')
for (const button of cities) button.onclick = () => {
  const city = button.dataset.city
  for (const o of cities) o.setAttribute('aria-pressed', o === button)
  tweenTo('.weather', {
    write: { value: line[city], by: 'word', diff: true },
    duration: still.matches ? 0 : 0.8
  })
}

// 04 · scramble on hover and focus
const links = document.querySelectorAll('#links a')
for (const a of links) {
  const word = a.textContent
  const go = () => still.matches || tweenTo(a, {
    scramble: { value: word, chars: 'lower', flicker: 2 }, duration: 0.5
  })
  a.addEventListener('pointerenter', go)
  a.addEventListener('focus', go)
}
