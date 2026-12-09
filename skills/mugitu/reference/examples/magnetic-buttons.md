---
title: Magnetic buttons
lead: A demo-booking section whose buttons lean toward the pointer, and a cursor ring that snaps around whichever one you are about to press.
category: Follow
tags: Follow
word: lean.
order: 20
---

```html demo
<section class="sales">
  <p class="kicker">Relay · support inbox for small teams</p>
  <h1>See it on your own tickets.</h1>
  <p class="sub">A 20-minute call with someone who answers support for a living.</p>
  <div class="buttons">
    <a class="mag cta" href="#" data-cta><span>Book a demo</span></a>
    <a class="mag ghost" href="#"><span>Watch a 3-min tour</span></a>
  </div>
  <div class="ring" aria-hidden="true"></div>
</section>
```

```css demo
body { padding: 0; display: block }
.sales { position: relative; min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; padding: 6vh 6vw; overflow: hidden }
.kicker { font: 600 13px ui-monospace, monospace; color: #fff447; margin: 0 0 10px }
h1 { font-size: clamp(32px, 6vw, 76px); line-height: .95; letter-spacing: -.03em; margin: 0; max-width: 13ch }
.sub { color: #b3ae9f; margin: 18px 0 40px; max-width: 42ch }
.buttons { display: flex; flex-wrap: wrap; justify-content: center; gap: 28px }
.mag { display: inline-block; padding: 22px 38px; border-radius: 999px; font: 800 18px system-ui, sans-serif; text-decoration: none }
.mag span { display: inline-block; pointer-events: none }
.cta { background: #fff447; color: #050505 }
.ghost { border: 1.5px solid #3a3830; color: #f4f1e6 }
.ring { position: absolute; left: 0; top: 0; width: 36px; height: 36px; border-radius: 999px; border: 2px solid #f4f1e6; pointer-events: none; opacity: 0; mix-blend-mode: difference }
@media (hover: none) { .ring { display: none } }
```

```js demo
import { follow, set, tweenTo } from 'mugitu'
import { clamp, mapRange } from 'mugitu/utils'

const sales = document.querySelector('.sales'), ring = document.querySelector('.ring')
const ringX = follow(ring, 'x', { duration: 0.25 }), ringY = follow(ring, 'y', { duration: 0.25 })
const ringW = follow(ring, 'width', { duration: 0.3 }), ringH = follow(ring, 'height', { duration: 0.3 })
set(ring, { xPercent: -50, yPercent: -50 }) // centered on its point, whatever its size
const still = matchMedia('(prefers-reduced-motion: reduce)').matches
const RADIUS = 110 // px around a button where it starts to pull

// each button and its label get their own followers
const mags = [...document.querySelectorAll('.mag')].map(el => ({
  el, x: follow(el, 'x', { duration: 0.4 }), y: follow(el, 'y', { duration: 0.4 }),
  lx: follow(el.firstChild, 'x', { duration: 0.4 }), ly: follow(el.firstChild, 'y', { duration: 0.4 })
}))

sales.addEventListener('pointermove', e => {
  const s = sales.getBoundingClientRect()
  let near = null
  for (const m of mags) {
    const r = m.el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2
    const dx = e.clientX - cx, dy = e.clientY - cy
    const reach = Math.max(r.width, r.height) / 2 + RADIUS
    // 1 at the center, 0 at the edge of the reach
    const pull = clamp(0, 1, mapRange(reach, 0, 0, 1, Math.hypot(dx, dy)))
    if (!still) { m.x(dx * pull * 0.35); m.y(dy * pull * 0.35); m.lx(dx * pull * 0.15); m.ly(dy * pull * 0.15) }
    if (pull > 0.55) near = { r, cx, cy }
  }
  // the ring wraps the button you are about to press, or follows the pointer
  if (near) { ringX(near.cx - s.left); ringY(near.cy - s.top); ringW(near.r.width + 16); ringH(near.r.height + 16) }
  else { ringX(e.clientX - s.left); ringY(e.clientY - s.top); ringW(36); ringH(36) }
})
sales.addEventListener('pointerenter', () => tweenTo(ring, { opacity: 1, duration: 0.2 }))
sales.addEventListener('pointerleave', () => {
  tweenTo(ring, { opacity: 0, duration: 0.2 })
  mags.forEach(m => { m.x(0); m.y(0); m.lx(0); m.ly(0) })
})
```

`follow` returns a function that eases one property toward whatever value you give it, reusing one tween, so it is cheap to call on every pointer move. Each button gets followers for its `x` and `y`, and its label gets weaker ones, so the label drifts a little further than the pill. `mapRange` and `clamp` turn the distance to the pointer into a pull from 0 to 1. The ring has followers for position and size: near a button it grows to wrap it.
