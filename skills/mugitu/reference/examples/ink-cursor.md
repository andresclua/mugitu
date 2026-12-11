---
title: Ink cursor
lead: A portfolio hero where a trail of ink follows the pointer, stretching when you move fast and settling into a dot when you stop.
category: Follow
tags: Follow, Utils
word: trail.
order: 28
---

```html demo
<section class="hero">
  <p class="kicker">Studio Nube · type &amp; identity</p>
  <h1>Letters with a little weight to them.</h1>
  <p class="sub">Move the pointer around. Fast, then slow.</p>
  <a class="cta" href="#" data-cta>See the work</a>
  <canvas aria-hidden="true"></canvas>
  <p class="read mono" aria-hidden="true"></p>
</section>
```

```css demo
body { padding: 0; display: block }
.hero { position: relative; min-height: 100vh; display: flex; flex-direction: column; align-items: flex-start; justify-content: center; padding: 8vh 8vw; overflow: hidden; cursor: none }
.kicker { font: 600 13px ui-monospace, monospace; color: #e02bd1; margin: 0 0 14px }
h1 { font-size: clamp(36px, 7vw, 92px); line-height: .92; letter-spacing: -.035em; margin: 0; max-width: 11ch }
.sub { color: #b3ae9f; margin: 20px 0 34px }
.cta { padding: 18px 32px; border-radius: 999px; background: #fff447; color: #050505; font: 800 17px system-ui, sans-serif; text-decoration: none; cursor: none }
canvas { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; mix-blend-mode: difference }
.read { position: absolute; right: 24px; bottom: 18px; margin: 0; color: #6f6b60; font-size: 12px }
@media (hover: none) { .hero, .cta { cursor: auto } }
```

```js demo
import { engine } from 'mugitu'
import { damp, pointer, clamp } from 'mugitu/utils'

const hero = document.querySelector('.hero'), cv = hero.querySelector('canvas'), ctx = cv.getContext('2d')
const read = hero.querySelector('.read'), p = pointer(), still = matchMedia('(prefers-reduced-motion: reduce)').matches
const dots = Array.from({ length: 14 }, () => ({ x: innerWidth / 2, y: innerHeight / 2 }))
let stretch = 0, angle = 0

engine.add(dt => {
  const r = hero.getBoundingClientRect(), dpr = devicePixelRatio || 1
  if (cv.width !== Math.round(r.width * dpr)) { cv.width = r.width * dpr; cv.height = r.height * dpr }
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, r.width, r.height)
  // the head chases the pointer, every other dot chases the one in front of it
  const tx = p.x - r.left, ty = p.y - r.top
  dots.forEach((d, i) => {
    const lead = i ? dots[i - 1] : { x: tx, y: ty }, k = still ? 60 : 28 - i
    d.x = damp(d.x, lead.x, k, dt); d.y = damp(d.y, lead.y, k, dt)
  })
  // the head stretches along the direction of travel, more the faster you go
  stretch = damp(stretch, clamp(0, 1.6, p.speed / 1500), 10, dt)
  if (p.speed > 30) angle = p.angle * Math.PI / 180
  ctx.fillStyle = '#f4f1e6'
  dots.forEach((d, i) => {
    const size = 16 * (1 - i / dots.length) + 2
    ctx.beginPath()
    if (i) ctx.arc(d.x, d.y, size / 2, 0, Math.PI * 2)
    else ctx.ellipse(d.x, d.y, size * (1 + stretch) / 2, size / (1 + stretch * 0.6) / 2, angle, 0, Math.PI * 2)
    ctx.fill()
  })
  read.textContent = `speed ${p.speed.toFixed(0)} px/s · angle ${p.angle.toFixed(0)}°`
})
```

`pointer()` keeps one listener and hands you the pointer whenever you ask: its position, and its velocity in px/s, `speed` and `angle`. The speed drops back to 0 a moment after the pointer stops, so the head of the trail relaxes on its own.

Each dot uses `damp` to chase the one in front of it, and the head chases the pointer. `damp` takes the frame's `dt`, so the trail has the same length on a 60 Hz laptop and a 144 Hz monitor; a plain `lerp(a, b, 0.2)` would come out shorter on the faster screen. With reduced motion the trail closes up into a single dot.
