---
title: Engine
description: The single frame loop behind every mugitu animation: its phases, engine.add for your own per-frame work, timeScale, fps, lagSmoothing and manual ticks.
group: Core
order: 5
import: import { engine } from 'mugitu'
size: 10.00 kB gz (core)
---

## Overview

Every animation, scroll zone, drag and job in mugitu runs on one shared frame loop: one `requestAnimationFrame` for everything. Where `requestAnimationFrame` does not exist (Node, workers), it uses a 16 ms timer.

The loop sleeps when there is nothing to do and wakes up when you create an animation or add a job. You never start or stop it yourself.

```js
import { engine } from 'mugitu'

const off = engine.add(dt => {
  console.log('this frame lasted', dt, 'seconds')
})

// later
off()
```

## Phases

Each frame runs in a fixed order. Reads come before writes, so the browser does not have to recompute layout in the middle of a frame.

| # | phase | what runs |
|---|---|---|
| 1 | `read` | jobs that measure: scroll positions, pointer state, sizes |
| 2 | animations | every playing tween and sequence computes its values. DOM writes are queued, not applied |
| 3 | `update` | your jobs (the default phase), followers, inertia |
| 4 | flush | the queued writes land: one write per element, styles batched, one combined `transform` |
| 5 | `render` | drawing: Three.js, canvas, WebGL |

Writes made by `render` jobs are flushed again at the end of the same frame.

Outside the loop (a `set()`, a `setter()` call, a `seek()`), writes are applied at once.

## engine.add

```
engine.add(fn, phase?) → off()
```

| argument | type | default | what it is |
|---|---|---|---|
| `fn` | `(dt) => void \| false` | required | called every frame with `dt`, the frame time in seconds (already multiplied by `engine.timeScale`) |
| `phase` | `'read'`, `'update'` or `'render'` | `'update'` | when in the frame it runs |

It returns a function that removes the job. A job can also remove itself by returning `false`.

A job added inside a [scope](/docs/getting-started#clean-up-with-scope) is removed when the scope is reverted.

```js
let frames = 0
engine.add(() => {
  frames++
  if (frames === 120) return false // stop after 120 frames
})
```

```html demo
<p class="big mono" id="n">0</p>
```

```js demo
import { engine } from 'mugitu'

let frames = 0
const n = document.getElementById('n')
engine.add(() => {
  frames++
  n.textContent = frames
  if (frames === 120) return false // stop after 120 frames
})
```

## Properties

| property | type | default | what it does |
|---|---|---|---|
| `time` | number | `0` | seconds the engine has advanced, after `timeScale` |
| `timeScale` | number | `1` | speed of everything. `0.5` is half speed, `0` freezes all animations |
| `fps` | number | `0` | caps the frame rate. `0` runs at the display's rate |
| `lagSmoothing` | number | `0.5` | a frame longer than this many seconds counts as 1/60 s |
| `manual` | boolean | `false` | stops the automatic loop; you call `engine.tick(dt)` |

### timeScale

`engine.timeScale` scales every animation and every job at once. It is the way to slow the whole page down while you work on an animation.

```js
engine.timeScale = 0.2 // everything at a fifth of the speed
```

Each animation also has its own `timeScale`, which multiplies this one.

```html demo
<div class="row" style="width:300px;justify-content:flex-start"><div class="box"></div></div>
<div class="row"><button data-s="0.2">0.2</button><button data-s="1">1</button><button data-s="3">3</button></div>
<p class="mono" id="v">timeScale 1</p>
```

```js demo
import { tweenTo, engine } from 'mugitu'

tweenTo('.box', { x: 240, rotate: 180, duration: 1, repeat: -1, yoyo: true })
document.querySelectorAll('[data-s]').forEach(b => b.addEventListener('click', () => {
  engine.timeScale = +b.dataset.s
  document.getElementById('v').textContent = 'timeScale ' + b.dataset.s
}))
```

### fps

With `fps` set, frames that come too early are skipped and their time is carried over, so animations still finish on time.

```js
engine.fps = 30
```

```html demo
<div class="row"><span class="mono">max</span><div class="dot a"></div></div>
<div class="row"><button>fps 10</button></div>
```

```css demo
.row { width: 320px; justify-content: flex-start; align-items: center }
.mono { width: 40px; color: #b3ae9f }
```

```js demo
import { tweenTo, engine } from 'mugitu'

tweenTo('.a', { x: 240, duration: 1.5, repeat: -1, yoyo: true, easing: 'inOut2' })
const b = document.querySelector('button'), label = document.querySelector('.mono')
b.addEventListener('click', () => {
  engine.fps = engine.fps ? 0 : 10
  label.textContent = engine.fps || 'max'
  b.textContent = engine.fps ? 'fps max' : 'fps 10'
})
```

### lagSmoothing

When the tab is hidden, the browser stops sending frames. Without a limit, the first frame after you come back would be seconds long and every animation would jump to its end. With `lagSmoothing`, any frame longer than `0.5` s (or a negative one) is treated as 1/60 s, so animations continue from where they were.

```js
engine.lagSmoothing = Infinity // never smooth: animations keep wall-clock time
```

## Methods

| method | what it does |
|---|---|
| `add(fn, phase)` | adds a job. See [engine.add](#engine-add) |
| `tick(dt)` | runs one frame of `dt` seconds now, all phases, then flushes |
| `flush()` | applies the queued DOM writes now |

`flush()` is for jobs that need to measure the page after this frame's writes, for example a `render` job that reads a size the animations just changed.

## Manual mode

Set `engine.manual = true` to stop the automatic loop. Nothing moves until you call `engine.tick(dt)`.

```js
engine.manual = true

// your own loop, for example inside a 3D renderer
function loop() {
  engine.tick(1 / 60)
  requestAnimationFrame(loop)
}
requestAnimationFrame(loop)
```

Use it to:

- render a video or image sequence frame by frame,
- drive mugitu from another library's loop,
- test animations with exact times.

```js
// a test: advance exactly half of a 1 s tween
engine.manual = true
const box = { x: 0 }
tweenTo(box, { x: 100, duration: 1, easing: 'linear' })
engine.tick(0.5)
console.log(box.x) // 50
```

When you set `manual` back to `false`, the loop starts again with the next animation or job you create.

## Recipes

Draw a canvas every frame, after the animations have moved its data:

```js
const canvas = document.querySelector('canvas')
const ctx = canvas?.getContext('2d')
const ball = { x: 0, y: 50 }

tweenTo(ball, { x: 300, duration: 2, repeat: -1, yoyo: true })
engine.add(() => {
  if (!ctx) return
  ctx.clearRect(0, 0, 400, 100)
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, 10, 0, Math.PI * 2)
  ctx.fill()
}, 'render')
```

```html demo
<canvas width="400" height="100"></canvas>
```

```css demo
canvas { border: 1px solid #2b2a24; border-radius: 12px; max-width: 100% }
```

```js demo
import { tweenTo, engine } from 'mugitu'

const canvas = document.querySelector('canvas')
const ctx = canvas.getContext('2d')
const ball = { x: 20, y: 50 }
ctx.fillStyle = '#fff447'

tweenTo(ball, { x: 380, duration: 2, repeat: -1, yoyo: true })
engine.add(() => {
  ctx.clearRect(0, 0, 400, 100)
  ctx.beginPath()
  ctx.arc(ball.x, ball.y, 10, 0, Math.PI * 2)
  ctx.fill()
}, 'render')
```

Measure first, write later, in the same frame:

```js
let width = 0
engine.add(() => { width = window.innerWidth }, 'read')
engine.add(() => { /* use width here, no layout read */ }, 'update')
```

## See also

- [Tween](/docs/tween): `timeScale` per animation
- [Scroll](/docs/scroll): uses the `read` phase
- [Physics](/docs/physics): bodies stepped by the engine
- [Getting started](/docs/getting-started): scope and cleanup
