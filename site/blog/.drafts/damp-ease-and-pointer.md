---
title: damp, ease and pointer, for your own frame loop
description: Three small, independent helpers in mugitu/utils for a canvas, WebGL, or anything that is not a property of a DOM element.
date: 2026-12-22
---

A tween writes to a property of an object. Most of the time that object is a DOM element, and `tweenTo` is the right tool. Sometimes it is not: a `<canvas>` you paint by hand, a WebGL uniform, a value your own code reads every frame. For that, `mugitu/utils` ships three small functions — `damp`, `ease` and `pointer` — each independent, each under 1 kB, none of them pulling in the core.

### damp: ease a number toward a target, frame rate aside

```js
import { engine } from 'mugitu'
import { damp } from 'mugitu/utils'

const dot = { x: 0 }
let target = 0
addEventListener('pointermove', e => { target = e.clientX })
engine.add(dt => { dot.x = damp(dot.x, target, 8, dt) })
```

`current += (target - current) * 0.1` is the usual shortcut, and it moves faster on a 144 Hz screen than on a 60 Hz one — the step runs more often, so more of the distance closes every second. `damp(current, target, lambda, dt)` takes the frame's own `dt` and gives the same motion regardless. `lambda` is how fast, per second: low numbers trail, high numbers snap.

```html demo
<canvas width="600" height="170"></canvas>
<p class="mono" id="d">move the pointer here</p>
```

```css demo
canvas { width: 100%; max-width: 600px; height: auto; border: 1px dashed #2b2a24; border-radius: 12px }
#d { color: #b3ae9f }
```

```js demo
import { engine } from 'mugitu'
import { damp } from 'mugitu/utils'

const cv = document.querySelector('canvas'), ctx = cv.getContext('2d')
const dots = [2, 6, 20].map((lambda, i) => ({ lambda, x: 300, y: 40 + i * 45 }))
let target = 300
addEventListener('pointermove', e => {
  const r = cv.getBoundingClientRect()
  target = (e.clientX - r.left) * cv.width / r.width
})
engine.add(dt => {
  ctx.clearRect(0, 0, cv.width, cv.height)
  ctx.fillStyle = '#2b2a24'; ctx.fillRect(target - 1, 10, 2, 150)
  for (const d of dots) {
    d.x = damp(d.x, target, d.lambda, dt)
    ctx.fillStyle = '#fff447'; ctx.beginPath(); ctx.arc(d.x, d.y, 12, 0, Math.PI * 2); ctx.fill()
    ctx.fillStyle = '#b3ae9f'; ctx.font = '13px ui-monospace, monospace'; ctx.fillText('λ ' + d.lambda, 10, d.y + 4)
  }
  document.getElementById('d').textContent = dots.map(d => `λ ${d.lambda}: ${d.x.toFixed(0)}`).join('   ')
})
```

Three dots, three `lambda` values, one pointer. The slow one trails on purpose.

### ease: any curve, as a plain function

Every curve mugitu ships — named ones like `'out2'`, a cubic-bezier array, all of [/docs/easing](/docs/easing) — is really just a function of `t` from 0 to 1. `ease(easing)` gives you that function directly, for the loops where you are not calling `tweenTo` at all:

```js
import { ease } from 'mugitu/utils'

const out = ease('out2')
out(0.5)                           // 0.875
```

```html demo
<canvas width="600" height="150"></canvas>
<p class="mono" id="e"></p>
```

```css demo
canvas { width: 100%; max-width: 600px; height: auto }
#e { color: #b3ae9f }
```

```js demo
import { engine } from 'mugitu'
import { ease } from 'mugitu/utils'

const cv = document.querySelector('canvas'), ctx = cv.getContext('2d')
const names = ['linear', 'out2', 'inOut3', 'outBack'], curves = names.map(ease)
document.getElementById('e').textContent = names.map(n => `ease('${n}')`).join('   ')
let t = 0
engine.add(dt => {
  t = (t + dt / 2) % 1.4
  ctx.clearRect(0, 0, cv.width, cv.height)
  curves.forEach((f, i) => {
    const x = 20 + f(Math.min(1, t)) * 540, y = 20 + i * 36
    ctx.fillStyle = '#2b2a24'; ctx.fillRect(20, y + 7, 560, 2)
    ctx.fillStyle = i ? '#fff447' : '#b3ae9f'; ctx.beginPath(); ctx.arc(x + 10, y + 8, 9, 0, Math.PI * 2); ctx.fill()
  })
})
```

Four curves, the same stretch of time, four different dots along the line. `outBack` overshoots and settles; `linear` never does.

### pointer: position and velocity, read whenever you need them

```js
import { pointer } from 'mugitu/utils'

const p = pointer()
// later, in any frame or event:
p.x, p.y, p.vx, p.vy, p.speed, p.angle
```

One listener, kept open until you call `p.kill()`. `speed` and `angle` come from the smoothed velocity, and both drop to zero once the pointer has sat still for 100 ms — useful for anything that should settle instead of twitching at the last recorded value.

Together, these three are most of what [Ink cursor](/examples/ink-cursor/), [Cards that feel the throw](/examples/throw-tilt/) and [Curves by hand](/examples/curves-by-hand/) are built from. None of them need the rest of mugitu.

[Full API, the other nine helpers (`clamp`, `interpolate`, `snap`...) →](/docs/utils)
