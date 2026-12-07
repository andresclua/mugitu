// /features/split: every demo runs on the real library from src/
import { tweenFrom, responsive } from '../../../src/index.js'
import { split } from '../../../src/split.js'
import '../../../src/scroll.js'

const $ = s => document.querySelector(s)
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// 03 · index + CSS: the wave is CSS only, so it is split for everyone (reduced motion stops the animation in CSS)
split('#wave', 'chars,words', { index: true, classes: { char: 'ch' } })

// every tween only when motion is fine; responsive reverts them (and their splits) if the setting changes
responsive({ '(prefers-reduced-motion: no-preference)': () => {
  // hero: the title's letters rise from behind a mask
  const { chars: title } = split('#title', 'chars,words', { mask: 'chars', classes: { char: 'c' } })
  tweenFrom(title, { yPercent: 110, lag: 0.035, duration: 0.9, easing: 'out3', delay: 0.1 })

  // 01 · chars + lag
  const { chars } = split('#drop', 'chars,words')
  const t = tweenFrom(chars, {
    y: -140, rotate: -60, autoAlpha: 0,
    lag: 0.03, duration: 0.9, easing: 'outBack',
    scroll: { el: '#drop' }
  })
  $('#replay').onclick = () => t.restart()

  // 02 · lines + mask + scroll
  split('#quote', 'lines', {
    mask: 'lines', autoSplit: true, classes: { line: 'ln' },
    on: { split: s => tweenFrom(s.lines, {
      yPercent: 110, lag: 0.12, duration: 0.9,
      easing: 'out3', scroll: { el: '#quote' }
    }) }
  })
} })

// 04 · revert
const button = $('#toggle'), out = $('#out')
let s = null
button.onclick = () => {
  if (s) { s.revert(); s = null }
  else {
    s = split('#cut', 'words,chars', { classes: { word: 'wd', char: 'lt' } })
    if (!calm.matches) tweenFrom(s.chars, { scale: 0, lag: { each: 0.015, from: 'center' }, easing: 'outBack' })
  }
  button.setAttribute('aria-pressed', String(!!s))
  out.innerHTML = s ? `split · <b>${s.words.length}</b> words · <b>${s.chars.length}</b> chars` : 'not split · <b>0</b> words · <b>0</b> chars'
}
