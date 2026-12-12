---
title: Utils
description: Small helpers for motion code - clamp, mapRange, normalize, interpolate, random, snap, wrap, damp, ease, toArray, onScreen, screenPosition and pointer.
group: Core
order: 4
import: import { clamp, mapRange, interpolate } from 'mugitu/utils'
size: 0.10–1.14 kB gz per function, no core needed
---

## Utils

`mugitu/utils` is a set of small functions you keep writing by hand in animation code. Each one is exported on its own, so a bundler keeps only the ones you import, and none of them pulls in the core.

```js
import { clamp, mapRange } from 'mugitu/utils'

addEventListener('pointermove', e => {
  const tilt = mapRange(0, innerWidth, -15, 15, e.clientX)
  card.style.rotate = clamp(-10, 10, tilt) + 'deg'
})
```

## Leave out the last argument

Every helper that takes a value can be called without it. It then returns a function that takes the value later. Handy for `modify`, `snap` options and array methods.

```js
import { clamp, snap, wrap } from 'mugitu/utils'

const toPercent = clamp(0, 100)
toPercent(140)                     // 100

const grid = snap(20)
;[13, 27, 41].map(grid)            // [20, 20, 40]

const angle = wrap(0, 360)
angle(370)                         // 10
```

## Functions

| function | returns | what it does | size |
|---|---|---|---|
| `clamp(min, max, value?)` | `number` | Keeps `value` between `min` and `max`. | 0.11 kB |
| `mapRange(inMin, inMax, outMin, outMax, value?)` | `number` | Maps `value` from one range to another. It does not clamp. | 0.11 kB |
| `normalize(min, max, value?)` | `number` | Where `value` sits between `min` and `max`, as 0–1. It does not clamp. | 0.10 kB |
| `interpolate(a, b, progress?)` | same type as `a` | The value at `progress` (0–1) between `a` and `b`: numbers, strings with numbers, colors, arrays and objects. | 1.14 kB |
| `random(min, max, step?, asFunction?)` | `number` | A random number in the range, rounded to `step` if given. | 0.20 kB |
| `random(values, asFunction?)` | an item | A random item of the array. | (same) |
| `snap(increment, value?)` | `number` | Rounds to the nearest multiple of `increment`, or to the nearest value of an array. | 0.14 kB |
| `wrap(min, max, value?)` | `number` | Wraps `value` into `[min, max)`: past the end it starts again from `min`. | 0.16 kB |
| `wrap(values, index?)` | an item | The item at `index`, going round the array (negative indexes too). | (same) |
| `toArray(targets)` | `any[]` | A selector, element, NodeList, array or nested arrays as a flat array. `null` gives `[]`. | 0.28 kB |
| `onScreen(el, ratio?)` | `boolean` | Whether the element is in the viewport. With `ratio`, whether at least that share of its area is. | 0.19 kB |
| `screenPosition(el)` | `number` | Where the element's top is on screen: 0 at the top edge, 1 at the bottom. | 0.10 kB |
| `damp(current, target, lambda, dt?)` | `number` | Moves `current` towards `target` in your own frame loop, the same at 60 Hz or 144 Hz. `lambda` is how fast, per second. | 0.11 kB |
| `ease(easing)` | `(t) => number` | Any easing mugitu takes (`'out2'`, `'inOutExpo'`, a cubic-bezier array) as a function of `t`, for your own loops. | 0.80 kB |
| `pointer()` | `{ x, y, vx, vy, speed, angle, kill }` | The pointer, read whenever you need it: position, velocity in px/s, speed and direction. | 0.37 kB |

Sizes are each function alone, minified and gzipped.

### clamp, mapRange, normalize

```js
import { clamp, mapRange, normalize } from 'mugitu/utils'

clamp(0, 1, 1.4)                   // 1
mapRange(0, 100, 0, 1, 50)         // 0.5
mapRange(-1, 1, 0, 500)(0)         // 250
normalize(100, 200, 150)           // 0.5
```

Move the pointer across the demo: `mapRange` turns its position into an angle, `clamp` keeps it inside ±45°.

```html demo
<div class="box needle"></div>
<p class="mono" id="v">move the pointer here</p>
```

```css demo
.needle { width: 12px; height: 110px; transform-origin: 50% 100% }
#v { color: #b3ae9f }
```

```js demo
import { set } from 'mugitu'
import { clamp, mapRange } from 'mugitu/utils'

const toAngle = mapRange(0, innerWidth, -90, 90)
addEventListener('pointermove', e => {
  const angle = clamp(-45, 45, toAngle(e.clientX))
  set('.needle', { rotate: angle })
  document.getElementById('v').textContent = angle.toFixed(0) + '°'
})
```

### interpolate

```js
import { interpolate } from 'mugitu/utils'

interpolate(0, 100, 0.25)                          // 25
interpolate('#ff0000', '#0000ff', 0.5)             // 'rgba(128, 0, 128, 1)'
interpolate('0px 10px', '100px 20px', 0.5)         // '50px 15px'
interpolate({ x: 0, c: '#000' }, { x: 10, c: '#fff' }, 0.5)
// { x: 5, c: 'rgba(128, 128, 128, 1)' }
```

- Colors can be hex (`#f00`, `#ff0000`, `#ff000080`), `rgb()`, `rgba()`, `hsl()`, `hsla()` `transparent` (white at alpha 0) or one of 18 names (`red`, `blue`, `white`, `black`, `gray`, `orange`, `yellow`, `green`, `purple`, `pink`, `cyan`, `aqua`, `lime`, `silver`, `maroon`, `teal`, `navy`, `olive`). The result is `rgba()`. Other names, such as `fuchsia`, are not parsed.
- Strings blend each number in them. The text around the numbers, and the unit, come from `b`. Units are not converted: `'10px'` to `'3em'` blends the numbers and writes `em`.
- Two strings with a different count of numbers do not blend: you get `a` until `progress` reaches 1, then `b`.
- Arrays and objects blend key by key, at any depth.

A slider through `interpolate`, for a color and for a string with numbers:

```html demo
<div class="box swatch"></div>
<input type="range" min="0" max="1" step="0.01" value="0.5">
<p class="mono" id="v"></p>
```

```css demo
.swatch { width: 90px; height: 90px }
#v { color: #b3ae9f }
```

```js demo
import { set } from 'mugitu'
import { interpolate } from 'mugitu/utils'

const color = interpolate('#fff447', '#e02bd1')
const shadow = interpolate('0px 0px 0px #fff447', '0px 20px 40px #e02bd1')
const input = document.querySelector('input')
const paint = () => {
  const p = +input.value
  set('.swatch', { backgroundColor: color(p), boxShadow: shadow(p) })
  document.getElementById('v').textContent = color(p)
}
input.addEventListener('input', paint)
paint()
```

### random

```js
import { random } from 'mugitu/utils'

random(0, 100)                     // e.g. 42.17
random(0, 100, 5)                  // a multiple of 5
random(['red', 'green', 'blue'])   // one of them

const pick = random(-50, 50, true) // a function: a new number each call
pick()
const step = random(0, 1, 0.25, true)
step()
const color = random(['#f00', '#0f0'], true)
color()
```

```html demo
<div class="row"></div>
<button>Again</button>
```

```css demo
.row { gap: 8px }
```

```js demo
import { tweenTo } from 'mugitu'
import { random } from 'mugitu/utils'

const row = document.querySelector('.row')
row.innerHTML = '<i class="dot"></i>'.repeat(12)
const color = random(['#fff447', '#e02bd1', '#f4f1e6'], true)
const shuffle = () => tweenTo('.dot', { y: () => random(-60, 60, 10), backgroundColor: color, duration: 0.6 })
document.querySelector('button').addEventListener('click', shuffle)
shuffle()
```

### snap and wrap

```js
import { snap, wrap } from 'mugitu/utils'

snap(10, 23)                       // 20
snap([0, 25, 100], 60)             // 25
wrap(0, 360, -10)                  // 350
wrap(['a', 'b', 'c'], 4)           // 'b'
wrap(['a', 'b', 'c'], -1)          // 'c'
```

`snap` in steps of 40 px, `wrap` around 360°:

```html demo
<div class="row track"><div class="box s"></div></div>
<div class="box pink w"></div>
<p class="mono" id="v"></p>
```

```css demo
.track { width: 300px }
.box { width: 40px; height: 40px }
#v { color: #b3ae9f }
```

```js demo
import { set, engine } from 'mugitu'
import { snap, wrap } from 'mugitu/utils'

let t = 0
engine.add(dt => {
  t += dt
  const x = 120 * Math.sin(t), r = t * 200
  set('.s', { x: snap(40, x) })
  set('.w', { rotate: wrap(0, 360, r) })
  document.getElementById('v').textContent = `snap ${snap(40, x)}   wrap ${wrap(0, 360, r).toFixed(0)}°`
})
```

### damp

`damp(current, target, lambda, dt)` moves a number towards a target in your own frame loop: a canvas, a WebGL uniform, anything that is not a property of an element. `lambda` is how fast, per second; `dt` is the frame's time in seconds. A plain `current += (target - current) * 0.1` moves faster on a 144 Hz screen than on a 60 Hz one; `damp` gives the same motion on both.

```js
import { engine } from 'mugitu'
import { damp } from 'mugitu/utils'

const dot = { x: 0 }
let target = 0
addEventListener('pointermove', e => { target = e.clientX })
engine.add(dt => { dot.x = damp(dot.x, target, 8, dt) })
```

Move the pointer over the demo: three dots chase it with `lambda` 2, 6 and 20.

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

To ease a property of an element towards each new value, [`follow`](/docs/tween) is shorter. Leave out `dt` and you get a function of `dt` back.

### ease

`ease(easing)` gives you any easing mugitu takes as a plain function of `t`, from 0 to 1: `ease('out2')(0.5)` is `0.875`. It takes every name and cubic-bezier array of [/docs/easing](/docs/easing). Use it when you draw the frames yourself; in a tween, pass the name.

```js
import { ease } from 'mugitu/utils'

const out = ease('out2')
out(0.5)                           // 0.875
ease([0.25, 0.1, 0.25, 1])(0.5)    // 0.80, the CSS "ease"
```

Four curves, each as a function of the same time:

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
  t = (t + dt / 2) % 1.4                      // 2 s per run, then a short rest
  ctx.clearRect(0, 0, cv.width, cv.height)
  curves.forEach((f, i) => {
    const x = 20 + f(Math.min(1, t)) * 540, y = 20 + i * 36
    ctx.fillStyle = '#2b2a24'; ctx.fillRect(20, y + 7, 560, 2)
    ctx.fillStyle = i ? '#fff447' : '#b3ae9f'; ctx.beginPath(); ctx.arc(x + 10, y + 8, 9, 0, Math.PI * 2); ctx.fill()
  })
})
```

### pointer

`pointer()` keeps one listener and gives you the pointer whenever you read it: `x` and `y` in the viewport, `vx`, `vy` and `speed` in px/s, and `angle`, the direction of travel in degrees (0 to the right, 90 down). The velocity is smoothed and drops to 0 once the pointer has been still for 100 ms. `kill()` removes the listener.

```js
import { pointer } from 'mugitu/utils'

const p = pointer()
// later, in any frame or event:
p.x, p.y, p.vx, p.vy, p.speed, p.angle
p.kill()
```

Move the pointer over the demo, slow and then fast: the arrow points where it goes, as long as its speed.

```html demo
<canvas width="600" height="180"></canvas>
<p class="mono" id="v"></p>
```

```css demo
canvas { width: 100%; max-width: 600px; height: auto; border: 1px dashed #2b2a24; border-radius: 12px }
#v { color: #b3ae9f }
```

```js demo
import { engine } from 'mugitu'
import { pointer, clamp } from 'mugitu/utils'

const cv = document.querySelector('canvas'), ctx = cv.getContext('2d'), p = pointer()
engine.add(() => {
  const r = cv.getBoundingClientRect(), k = cv.width / r.width
  const x = clamp(0, cv.width, (p.x - r.left) * k), y = clamp(0, cv.height, (p.y - r.top) * k)
  const len = Math.min(p.speed, 3000) / 12, a = p.angle * Math.PI / 180
  ctx.clearRect(0, 0, cv.width, cv.height)
  ctx.strokeStyle = '#e02bd1'; ctx.lineWidth = 4; ctx.lineCap = 'round'
  ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke()
  ctx.fillStyle = '#fff447'; ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI * 2); ctx.fill()
  document.getElementById('v').textContent =
    `vx ${p.vx.toFixed(0)}  vy ${p.vy.toFixed(0)}  speed ${p.speed.toFixed(0)} px/s  angle ${p.angle.toFixed(0)}°`
})
```

The three together, in full pages: [Ink cursor](/examples/ink-cursor/) (a trail that stretches with speed), [Cards that feel the throw](/examples/throw-tilt/) (cards that lean with `vx`) and [Curves by hand](/examples/curves-by-hand/) (a canvas chart with four `ease` curves).

### toArray, onScreen, screenPosition

```js
import { toArray, onScreen, screenPosition } from 'mugitu/utils'

const items = toArray('.item')               // Element[]
const visible = items.filter(el => onScreen(el, 0.5))
const where = screenPosition(items[0])       // 0 at the top of the viewport, 1 at the bottom
console.log(visible.length, where)
```

Inside `scope(fn, { root })`, `toArray` with a selector searches only inside that root, like every other target in mugitu.

## Recipes

**Snap a drag to a grid.**

```js
import { drag } from 'mugitu/drag'
import { snap } from 'mugitu/utils'

drag('.tile', { snap: { x: snap(40), y: snap(40) } })
```

**Keep a value inside a range while it animates.**

```js
import { tweenTo } from 'mugitu'
import { wrap } from 'mugitu/utils'

tweenTo('.wheel', { rotate: 1080, duration: 3, modify: { rotate: wrap(0, 360) } })
```

```html demo
<div class="box wheel"></div>
<p class="mono" id="v"></p>
```

```css demo
.wheel { width: 90px; height: 24px }
#v { color: #b3ae9f }
```

```js demo
import { tweenTo, read } from 'mugitu'
import { wrap } from 'mugitu/utils'

tweenTo('.wheel', { rotate: 1080, duration: 3, modify: { rotate: wrap(0, 360) },
  onUpdate: () => { document.getElementById('v').textContent = read('.wheel', 'rotate').toFixed(0) + '°' } })
```

**A different random value for each element.** A function value runs once per target.

```js
import { tweenTo } from 'mugitu'
import { random } from 'mugitu/utils'

tweenTo('.star', { x: () => random(-200, 200), y: () => random(-100, 100), rotate: () => random(-30, 30, 5), duration: 1.5 })
```

```html demo
<div class="sky"></div>
```

```css demo
.sky { position: relative; width: 0; height: 0 }
.star { position: absolute; width: 14px; height: 14px; background: #fff447; clip-path: polygon(50% 0, 61% 35%, 100% 35%, 68% 57%, 79% 100%, 50% 72%, 21% 100%, 32% 57%, 0 35%, 39% 35%) }
```

```js demo
import { tweenTo } from 'mugitu'
import { random } from 'mugitu/utils'

document.querySelector('.sky').innerHTML = '<i class="star"></i>'.repeat(20)
tweenTo('.star', { x: () => random(-200, 200), y: () => random(-100, 100), rotate: () => random(-30, 30, 5), duration: 1.5 })
```

**Blend a color by hand.** Useful on a canvas, where there is no CSS to animate.

```js
import { tweenTo } from 'mugitu'
import { interpolate } from 'mugitu/utils'

const sky = interpolate('#87ceeb', '#1a1a40')
const state = { t: 0 }
tweenTo(state, { t: 1, duration: 4, onUpdate: () => { paint(sky(state.t)) } })
```

```html demo
<canvas width="400" height="180"></canvas>
```

```css demo
canvas { border-radius: 12px; max-width: 100% }
```

```js demo
import { tweenTo } from 'mugitu'
import { interpolate } from 'mugitu/utils'

const ctx = document.querySelector('canvas').getContext('2d')
const paint = c => { ctx.fillStyle = c; ctx.fillRect(0, 0, 400, 180) }
const sky = interpolate('#87ceeb', '#1a1a40')
const state = { t: 0 }
tweenTo(state, { t: 1, duration: 4, onUpdate: () => { paint(sky(state.t)) } })
```

## Not supported

| feature | why | use instead |
|---|---|---|
| A `pipe` helper to chain functions | `f(g(x))` is just as short | call the functions inside each other |
| Wrapping a function so it keeps the unit | a rare case | add the unit yourself: `v => fn(v) + 'px'` |
| Finding the vendor-prefixed name of a CSS property | current browsers do not need `-webkit-` prefixes | the plain property name |
| `distance(x1, y1, x2, y2)` | one line in plain JavaScript | `Math.hypot(x2 - x1, y2 - y1)` |
| `degToRad` / `radToDeg` | one line in plain JavaScript | `deg * Math.PI / 180`, `rad * 180 / Math.PI` |
| `smoothstep(edge0, edge1, x)` | one line with `normalize` and `clamp` | `const t = clamp(0, 1, normalize(edge0, edge1, x)); t * t * (3 - 2 * t)` |
| The page offset of an element | the browser has it | `el.getBoundingClientRect().top + scrollY` |
| The pointer's distance from an element | a few lines with `pointer()` | `const r = el.getBoundingClientRect(); Math.hypot(p.x - (r.left + r.width / 2), p.y - (r.top + r.height / 2))` |

## See also

- [/docs/tween](/docs/tween): `modify`, function values and keyframes.
- [/docs/drag](/docs/drag): `snap` rules that take these functions.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing): pick a curve.
