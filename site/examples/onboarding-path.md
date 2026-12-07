---
title: Onboarding path
lead: Three steps to a first payout. A coin travels the road from step to step, drawing it as it goes, and each step's title comes in when the coin arrives.
category: Sequence
tags: Sequence, Path, SVG, Split
word: start.
order: 19
---

```html demo
<section class="onboard">
  <header>
    <p class="kicker">Tipjar · for creators</p>
    <h1>Paid by Friday, in three steps.</h1>
  </header>
  <div class="map">
    <svg viewBox="0 0 1000 300" aria-hidden="true">
      <path class="road" d="M167 230 C 300 30, 400 40, 500 150 S 720 290, 833 70" />
      <path class="trail" d="M167 230 C 300 30, 400 40, 500 150 S 720 290, 833 70" />
    </svg>
    <i class="stop"></i><i class="stop"></i><i class="stop"></i>
    <div class="coin">$</div>
  </div>
  <ol class="steps">
    <li><h2>Make your page</h2><p>Pick a link and a photo. Two minutes.</p></li>
    <li><h2>Share the link</h2><p>Bio, stream, newsletter, anywhere.</p></li>
    <li><h2>Get paid</h2><p>Payouts every Friday, no minimum.</p></li>
  </ol>
  <a class="cta" href="#" data-cta>Get started</a>
</section>
```

```css demo
body { padding: 0; display: block }
.onboard { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; padding: 6vh 4vw; text-align: center }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(30px, 5vw, 58px); line-height: .95; letter-spacing: -.03em; margin: 0 0 10px }
.map { position: relative; width: min(1000px, 100%); aspect-ratio: 10 / 3 }
.map svg { position: absolute; inset: 0; width: 100%; height: 100% }
.road { fill: none; stroke: #2b2a24; stroke-width: 6; stroke-dasharray: 2 14; stroke-linecap: round }
.trail { fill: none; stroke: #fff447; stroke-width: 6; stroke-linecap: round }
.stop { position: absolute; width: 22px; height: 22px; margin: -11px 0 0 -11px; border-radius: 50%; background: #050505; border: 3px solid #3a3830 }
.stop.on { border-color: #fff447 }
.coin { position: absolute; left: 0; top: 0; width: 44px; height: 44px; border-radius: 50%; background: #fff447; color: #050505; display: grid; place-items: center; font: 900 20px system-ui, sans-serif; box-shadow: 0 0 0 6px rgba(255, 244, 71, .2) }
.steps { list-style: none; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; width: min(1000px, 100%); margin: 0 0 22px; padding: 0 }
.steps h2 { font-size: clamp(16px, 2.2vw, 24px); letter-spacing: -.02em; margin: 0 0 6px }
.steps p { margin: 0; color: #b3ae9f; font-size: 14px }
.cta { padding: 14px 28px; border-radius: 999px; background: #fff447; color: #050505; font: 800 17px system-ui, sans-serif; text-decoration: none }
@media (max-width: 560px) { .steps p { display: none } }
```

```js demo
import { sequence, set } from 'mugitu'
import 'mugitu/path'
import { svg } from 'mugitu/svg'
import { split } from 'mugitu/split'

const map = document.querySelector('.map'), stops = [...map.querySelectorAll('.stop')]
const route = { path: '.trail', alignTo: '.trail', pivot: { x: 0.5, y: 0.5 } }
const at = [0, 0.5, 1]

// the stops sit on the road at 0, half and the end of its length (the viewBox is 1000 × 300)
at.forEach((p, i) => {
  const { x, y } = svg.pointAt('.trail', p)
  stops[i].style.left = x / 10 + '%'; stops[i].style.top = y / 3 + '%'
})

const titles = [...document.querySelectorAll('.steps h2')].map(h => split(h, 'words,chars').chars) // words keep each word on one line
const arrive = i => s => s
  .call(() => stops[i].classList.add('on'))
  .tweenFrom(titles[i], { yPercent: 60, opacity: 0, lag: 0.02, duration: 0.4, easing: 'out3' }, '<')

if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
  set('.coin', { along: { ...route, span: { start: 1, end: 1 } } })
  stops.forEach(s => s.classList.add('on'))
} else {
  set('.coin', { along: { ...route, span: { start: 0, end: 0 } } })
  set('.trail', { trace: 0 })
  const s = sequence({ delay: 0.4 })
  arrive(0)(s)
  for (let i = 1; i < 3; i++) {
    s.tweenTo('.coin', { along: { ...route, span: { start: at[i - 1], end: at[i] } }, duration: 1.1, easing: 'inOut2' }, '+=0.5')
    s.tweenTo('.trail', { trace: at[i], duration: 1.1, easing: 'inOut2' }, '<')
    arrive(i)(s)
  }
}
```

One sequence tells the story. The coin moves with `along`, laid on the drawn road with `alignTo`, one `span` at a time: from the start to the middle, then from the middle to the end. Under it the same path is drawn with `trace`, so the road fills in behind the coin. When the coin reaches a stop, a `call` lights the stop and that step's title rises in, letter by letter, from `split`.
