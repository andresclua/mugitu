// /features/svg: trace and morph on the real library
import { tweenTo, tweenFromTo, responsive } from '../../../src/index.js'
import '../../../src/svg.js'
import '../../../src/svg-even.js'
import '../../../src/scroll.js'

const reduce = matchMedia('(prefers-reduced-motion: reduce)')
// with reduced motion a pressed button jumps to its end state
const now = tw => { if (reduce.matches) tw.progress = 1 }

// lines that draw themselves only for people who have not asked for less motion; everyone else sees them whole
responsive({
  '(prefers-reduced-motion: no-preference)': () => {
    // hero: one tween on two paths
    tweenFromTo('.sig path', { trace: [0, 1], duration: 2.2, easing: 'inOut2', lag: 0.6 })

    // 01 · trace + scroll
    tweenFromTo('.waves path', {
      trace: [0, 1], easing: 'linear', lag: 0.15,
      scroll: { el: '.waves', attached: true,
        to: { element: 'bottom', screen: 'center' } }
    })

    // 02 · a dash that runs laps
    tweenFromTo('.lap', {
      trace: ['0% 25%', '100% 125%'],
      duration: 2.4, easing: 'inOut2', repeat: -1
    })
  }
})

// 03 · morph on press
for (const btn of document.querySelectorAll('.icon')) {
  const icon = btn.querySelector('path')
  btn.addEventListener('click', () => {
    const on = btn.getAttribute('aria-pressed') !== 'true'
    btn.setAttribute('aria-pressed', on)
    now(tweenTo(icon, { morph: on ? btn.dataset.b : btn.dataset.a,
      duration: 0.5, easing: 'inOut3' }))
  })
}

// 04 · mode + even
let name = 'blob', mode = 'linear'
const picks = document.querySelectorAll('[data-shape]'), modeBtn = document.getElementById('mode')
const go = () => now(tweenTo('#shape', {
  morph: { to: '#' + name, mode, even: 64 },
  duration: 1, easing: 'inOut3'
}))
for (const b of picks) b.addEventListener('click', () => {
  name = b.dataset.shape
  picks.forEach(p => p.setAttribute('aria-pressed', p === b))
  go()
})
modeBtn.addEventListener('click', () => {
  mode = mode === 'linear' ? 'rotational' : 'linear'
  modeBtn.setAttribute('aria-pressed', mode === 'rotational')
})
