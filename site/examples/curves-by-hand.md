---
title: Curves by hand
lead: A year-in-review chart drawn on a canvas, where each bar grows with its own easing curve, run by hand in a frame loop.
category: Follow
tags: Follow, Utils
word: curve.
order: 30
---

```html demo
<section class="report">
  <p class="kicker">Relay · your year in support</p>
  <h1>Tickets solved, by quarter</h1>
  <canvas width="720" height="320" aria-label="Bar chart: 1,240, 1,870, 2,410 and 3,120 tickets solved in the four quarters"></canvas>
  <div class="legend mono"></div>
  <div class="row"><button type="button" class="again">Play again</button><a class="cta" href="#" data-cta>Get the full report</a></div>
</section>
```

```css demo
body { padding: 0; display: block }
.report { min-height: 100vh; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 6vh 5vw; text-align: center }
.kicker { font: 600 13px ui-monospace, monospace; color: #e02bd1; margin: 0 }
h1 { font-size: clamp(28px, 4.5vw, 52px); letter-spacing: -.03em; margin: 0 }
canvas { width: 100%; max-width: 720px; height: auto }
.legend { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 22px; color: #b3ae9f; font-size: 13px }
.row { display: flex; gap: 12px; flex-wrap: wrap; justify-content: center }
.again { padding: 14px 24px; border-radius: 999px; border: 1px solid #3a3830; background: none; color: #f4f1e6; font: 700 15px system-ui, sans-serif; cursor: pointer }
.cta { padding: 14px 26px; border-radius: 999px; background: #fff447; color: #050505; font: 800 15px system-ui, sans-serif; text-decoration: none }
```

```js demo
import { engine } from 'mugitu'
import { ease } from 'mugitu/utils'

const cv = document.querySelector('canvas'), ctx = cv.getContext('2d')
const bars = [
  { label: 'Q1', value: 1240, curve: 'out2' },
  { label: 'Q2', value: 1870, curve: 'outBack' },
  { label: 'Q3', value: 2410, curve: 'outElastic' },
  { label: 'Q4', value: 3120, curve: 'outBounce' }
].map(b => ({ ...b, f: ease(b.curve) }))   // each curve as a plain function of t
document.querySelector('.legend').innerHTML = bars.map(b => `<span>${b.label}: ease('${b.curve}')</span>`).join('')

const DURATION = 1.6, max = 3200, still = matchMedia('(prefers-reduced-motion: reduce)').matches
let t = still ? DURATION : 0
document.querySelector('.again').onclick = () => { t = 0 }

engine.add(dt => {
  t = Math.min(DURATION, t + dt)
  ctx.clearRect(0, 0, cv.width, cv.height)
  const w = 110, gap = (cv.width - bars.length * w) / (bars.length + 1), base = cv.height - 40
  bars.forEach((b, i) => {
    const k = b.f(Math.min(1, Math.max(0, (t - i * 0.12) / (DURATION - 0.36))))   // a small stagger, then the curve
    const h = (base - 30) * b.value / max * k, x = gap + i * (w + gap)
    ctx.fillStyle = i === 3 ? '#fff447' : '#f4f1e6'
    ctx.beginPath(); ctx.roundRect(x, base - h, w, h, 10); ctx.fill()
    ctx.fillStyle = '#b3ae9f'; ctx.font = '600 15px system-ui'; ctx.textAlign = 'center'
    ctx.fillText(b.label, x + w / 2, base + 26)
    ctx.fillStyle = '#f4f1e6'; ctx.fillText(Math.round(b.value * k).toLocaleString('en'), x + w / 2, base - h - 10)
  })
})
```

`ease(name)` gives you any easing mugitu knows as a plain function: you pass it a time from 0 to 1 and get the eased progress back. That is what you need when you draw the frames yourself, on a canvas or in WebGL, where there is no element for a tween to move.

Each bar gets its own curve, so the four quarters show the differences side by side: `out2` slows down smoothly, `outBack` goes a little past its height and comes back, `outElastic` wobbles, and `outBounce` lands like a ball. The numbers above the bars count up with the same curve. With reduced motion the chart is drawn finished.
