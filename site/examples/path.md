---
title: Follow the delivery
lead: The route draws itself and the rider moves along it, step by step, as the page scrolls.
category: Path
tags: Scroll
word: route.
order: 4
---

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<header class="intro"><p class="kicker">Order #48213</p><h1>Your lunch is<br>on its way.</h1></header>
<section class="map">
  <div class="board">
    <svg viewBox="0 0 900 520" aria-hidden="true">
      <g stroke="#1b1a17" stroke-width="28" fill="none"><path d="M0 120 H900"/><path d="M0 400 H900"/><path d="M200 0 V520"/><path d="M620 0 V520"/></g>
      <rect x="250" y="160" width="320" height="190" rx="18" fill="#10261a"/>
      <path id="road" d="M80 450 C 80 300, 200 260, 200 200 S 330 120, 420 120 S 620 160, 620 260 S 760 400, 830 330" fill="none" stroke="#2b2a24" stroke-width="10" stroke-linecap="round" stroke-dasharray="2 18"/>
      <path class="done" d="M80 450 C 80 300, 200 260, 200 200 S 330 120, 420 120 S 620 160, 620 260 S 760 400, 830 330" fill="none" stroke="#fff447" stroke-width="10" stroke-linecap="round"/>
      <circle cx="80" cy="450" r="16" fill="#e02bd1"/><circle cx="830" cy="330" r="16" fill="#6dffb3"/>
    </svg>
    <div class="rider" aria-hidden="true">🛵</div>
  </div>
  <ol class="status"><li>Picked up</li><li>Crossing the park</li><li>Almost there</li><li>Delivered</li></ol>
</section>
<section class="after"><p>Enjoy your meal.</p><a class="cta" href="#" data-cta>Order lunch</a></section>
```

```css demo
body { padding: 0; font-family: system-ui, sans-serif }
.intro { min-height: 60vh; display: grid; align-content: center; padding: 0 8vw }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 12px }
h1 { font-size: clamp(34px, 6vw, 72px); line-height: .95; letter-spacing: -.03em; margin: 0 }
.map { height: 100vh; display: grid; grid-template-columns: 1fr auto; gap: 4vw; align-items: center; padding: 0 6vw }
.board { position: relative }
.board svg { display: block; width: 100%; height: auto; background: #0d0d0b; border-radius: 22px }
.rider { position: absolute; left: 0; top: 0; font-size: 34px; line-height: 1 }
.status { list-style: none; margin: 0; padding: 0; display: grid; gap: 14px; font-weight: 700; color: #4a4840 }
.status li::before { content: '○ '; }
.status li.on { color: #f4f1e6 } .status li.on::before { content: '● '; color: #fff447 }
.after { min-height: 70vh; display: grid; place-items: center; font-size: 22px; color: #b3ae9f }
@media (max-width: 700px) { .map { grid-template-columns: 1fr; align-content: center } .status { grid-template-columns: 1fr 1fr; font-size: 14px } }
.cta { display: inline-block; margin-top: 18px; padding: 14px 24px; border-radius: 999px; background: #fff447; color: #050505; font: 700 16px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/svg'
import 'mugitu/path'

const items = document.querySelectorAll('.status li')
const mark = s => items.forEach((li, i) => li.classList.toggle('on', s.progress >= i / 3 - 0.001))
const still = matchMedia('(prefers-reduced-motion: reduce)').matches

const trip = sequence({
  paused: still,
  defaults: { easing: 'linear', duration: 1 },
  scroll: still ? undefined : { el: '.map', pin: true, to: '+=200%', attached: true },
  onUpdate: mark
})
  .tweenFromTo('.done', { trace: [0, 1] })
  .tweenTo('.rider', { along: { path: '#road', alignTo: '#road', pivot: { x: 0.5, y: 0.5 } } }, 0)

// reduced motion: the finished trip, without the scroll
if (still) { trip.progress = 1; mark(trip) }
```

Two tweens share the scroll: `trace` draws the yellow route over the dashed one, and `along` places the rider on the same path, scaled to the drawing with `alignTo`. The status list reads the sequence's `progress` on every update.
