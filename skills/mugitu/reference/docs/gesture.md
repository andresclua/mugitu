---
title: Gesture
description: Wheel, touch, pointer and scroll as one stream of deltas, with direction callbacks, velocity and a rest event. Build swipe and wheel navigation.
group: Interaction
order: 2
import: import { gesture } from 'mugitu/gesture'
size: +1.92 kB gz over the core
---

## Gesture

`gesture()` listens to the wheel, touch, the pointer and scroll, and turns them into one stream of deltas. You get direction callbacks (`up`, `down`, `left`, `right`), the deltas, the velocity, and an event when the input stops. It does not move anything by itself: you decide what each gesture does.

```js
import { tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

gesture({
  input: 'wheel touch',
  threshold: 20,
  on: {
    down: () => tweenTo('.panel', { y: -200 }),
    up: () => tweenTo('.panel', { y: 0 })
  }
})
```

Turn the wheel or swipe over the demo:

```html demo
<div class="panel box"></div>
<p class="mono log">wheel, swipe or drag here</p>
```

```css demo
.log { color: #b3ae9f; margin: 0 }
.panel { margin-top: 80px }
```

```js demo
import { tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

const log = document.querySelector('.log')
gesture({
  input: 'wheel touch',
  threshold: 20,
  prevent: true,
  on: {
    down: () => { log.textContent = 'down'; tweenTo('.panel', { y: -80 }) },
    up: () => { log.textContent = 'up'; tweenTo('.panel', { y: 0 }) }
  }
})
```

## How it works

- Deltas add up per axis and are handed out once per engine frame. Ten wheel events in one frame fire one callback with their sum. `perFrame: false` hands them out on every event instead.
- Every callback fires from that hand-out, in this order: `change`, then per axis the direction (`left`/`right`, `up`/`down`), `changeX`/`changeY` and `turnX`/`turnY`, then `move`, `start`, `drag`, `lock`, and last `wheel`.
- Listeners are passive unless you set `prevent: true`.
- While the pointer is down, its moves are heard on the document, so a drag keeps working when the pointer leaves the target. An idle gesture adds no listener to the document.
- Wheel deltas in lines are multiplied by 22, and in pages by the window height, so they read as pixels.

## Options

`gesture(options)`

| option | type | default | what it does |
|---|---|---|---|
| `target` | `Window \| Element \| string` | `window` | What to listen to. A selector takes the first match; no match throws. |
| `input` | `string` | `'wheel touch pointer'` | Any of `wheel`, `touch`, `pointer`, `scroll`, separated by spaces. `touch` hears non-mouse pointers only; `pointer` hears all of them. |
| `threshold` | `number` | `0` | Pixels the summed delta must reach (on either axis) before the change callbacks fire. |
| `dragThreshold` | `number` | `0` | Pixels from the press before a drag starts. |
| `lock` | `boolean` | `false` | A drag keeps the axis it starts on. The other axis reads `0`. |
| `prevent` | `boolean` | `false` | Active listeners that cancel the default of wheel events and pointer moves. |
| `wheelScale` | `number` | `1` | Multiplies the wheel deltas. `-1` turns them around. |
| `scrollScale` | `number` | `1` | Multiplies the scroll deltas. |
| `perFrame` | `boolean` | `true` | Sum the events of a frame and fire once. |
| `ignore` | `string \| Element \| Element[]` | none | Events that start inside these are skipped. |
| `filter` | `(e, isPointer) => boolean` | none | Return `false` to skip an event. `isPointer` is `true` for pointer events. |
| `restDelay` | `number` | `0.25` | Seconds without input before `on.rest`. |
| `on` | object | `{}` | Callbacks. See [Events](#events). |

## Events

Each callback receives the gesture, so you can read `dx`, `dy`, `vx` and `vy` from it.

| event | when |
|---|---|
| `change` | The summed delta passes `threshold` on either axis. |
| `up`, `down` | A change with a negative or positive `dy`. |
| `left`, `right` | A change with a negative or positive `dx`. |
| `changeX`, `changeY` | A change on that axis. |
| `turnX`, `turnY` | The direction flips on that axis. The first direction counts as positive, so the first move left or up also fires a turn. |
| `wheel` | A wheel event was handed out. |
| `press` | The pointer goes down on the target. |
| `move` | The pointer moves over the target, pressed or not. |
| `start` | The first frame of a drag (past `dragThreshold`). |
| `drag` | Each frame of a drag. |
| `lock` | With `lock: true`, when the drag picks its axis. |
| `end` | The pointer goes up after a drag. |
| `release` | The pointer goes up (after `end`). |
| `click` | A native click on the target. |
| `enter`, `leave` | The pointer enters or leaves the target. |
| `rest` | No input for `restDelay` seconds. |

`press`, `move`, `start`, `drag`, `lock`, `end`, `release`, `click`, `enter` and `leave` need `pointer` or `touch` in `input`.

Directions follow the screen. A wheel turned down gives a positive `dy` (`down`). A finger swiped up on a touch screen gives a negative `dy` (`up`). Use `wheelScale: -1` to make the wheel read like a finger.

## Returned object

| property | type | what it is |
|---|---|---|
| `target` | `Window \| Element` | What it listens to. |
| `dx`, `dy` | `number` | The deltas of the last change, in px. |
| `vx`, `vy` | `number` | Velocity in px per second, measured over the last 50 ms. `0` half a second after the last movement. |
| `pressed` | `boolean` | The pointer is down. |
| `dragging` | `boolean` | Pressed and past `dragThreshold`. |
| `enabled` | `boolean` | It listens. |

| method | what it does |
|---|---|
| `enable()` | Starts listening again. |
| `disable()` | Stops listening and ends a press in progress. |
| `kill()` | Disables it for good. |

The core's `kill(el)` kills the gestures whose target is `el`, and a gesture made inside `scope()` is killed when the scope reverts.

## Recipes

### One section per swipe or wheel turn

`wheelScale: -1` makes turning the wheel down count as a swipe up, so both mean "next". The `busy` flag ignores input while a section is moving.

```js
import { tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

const count = document.querySelectorAll('.section').length
let index = 0, busy = false

function go(step: number) {
  const next = Math.min(count - 1, Math.max(0, index + step))
  if (busy || next === index) return
  busy = true
  index = next
  tweenTo('.sections', { y: -index * innerHeight, duration: 0.9, onComplete: () => { busy = false } })
}

gesture({
  input: 'wheel touch',
  wheelScale: -1,
  threshold: 10,
  prevent: true,
  on: { up: () => go(1), down: () => go(-1) }
})
```

One wheel turn or swipe, one section:

```html demo
<div class="sections"><section>1</section><section>2</section><section>3</section></div>
```

```css demo
body { padding: 0; overflow: hidden; display: block }
.sections section { height: 100vh; display: grid; place-items: center; font-size: 64px; font-weight: 900; color: #050505; background: #fff447 }
.sections section:nth-child(2) { background: #e02bd1 }
.sections section:nth-child(3) { background: #f4f1e6 }
```

```js demo
import { tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

const count = document.querySelectorAll('section').length
let index = 0, busy = false

function go(step) {
  const next = Math.min(count - 1, Math.max(0, index + step))
  if (busy || next === index) return
  busy = true
  index = next
  tweenTo('.sections', { y: -index * innerHeight, duration: 0.9, onComplete: () => { busy = false } })
}

gesture({
  input: 'wheel touch',
  wheelScale: -1,
  threshold: 10,
  prevent: true,
  on: { up: () => go(1), down: () => go(-1) }
})
```

With `prevent: true` on touch screens, also set `touch-action: none` on the target in CSS. `prevent` does not set it, and without it the browser may still scroll.

### Drag a track and throw it

The gesture moves the track while you drag, and [`fling`](/docs/drag#fling-without-drag) throws it with the gesture's velocity on release.

```js
import { set, read, kill } from 'mugitu'
import { gesture } from 'mugitu/gesture'
import { fling } from 'mugitu/fling'

let x = 0
gesture({
  target: '.carousel',
  input: 'touch pointer',
  lock: true,
  on: {
    press: () => { kill('.track'); x = +read('.track', 'x') || 0 },
    drag: g => { x += g.dx; set('.track', { x }) },
    release: g => { fling('.track', { x: { velocity: g.vx, min: -1200, max: 0 } }) }
  }
})
```

Drag the strip and let go:

```html demo
<div class="carousel"><div class="track"><b>1</b><b>2</b><b>3</b><b>4</b><b>5</b></div></div>
```

```css demo
.carousel { width: 300px; overflow: hidden; border-radius: 14px; touch-action: pan-y; cursor: grab }
.track { display: flex; width: 1500px }
.track b { width: 300px; height: 140px; display: grid; place-items: center; font-size: 48px; background: #fff447; color: #050505 }
.track b:nth-child(even) { background: #e02bd1 }
```

```js demo
import { set, read, kill } from 'mugitu'
import { gesture } from 'mugitu/gesture'
import { fling } from 'mugitu/fling'

let x = 0
gesture({
  target: '.carousel',
  input: 'touch pointer',
  lock: true,
  on: {
    press: () => { kill('.track'); x = +read('.track', 'x') || 0 },
    drag: g => { x += g.dx; set('.track', { x }) },
    release: g => { fling('.track', { x: { velocity: g.vx, min: -1200, max: 0 } }) }
  }
})
```

### Scrub a sequence with the wheel

```js
import { sequence } from 'mugitu'
import { gesture } from 'mugitu/gesture'

const s = sequence({ paused: true })
  .tweenTo('.a', { x: 300 })
  .tweenTo('.b', { rotate: 180 })

gesture({
  target: '.scene',
  input: 'wheel',
  prevent: true,
  on: { change: g => { s.progress = Math.min(1, Math.max(0, s.progress + g.dy / 2000)) } }
})
```

Turn the wheel over the scene:

```html demo
<div class="scene"><div class="box a"></div><div class="box pink b"></div></div>
```

```css demo
.scene { width: 420px; height: 200px; border: 1px dashed #2b2a24; border-radius: 16px; display: flex; flex-direction: column; justify-content: center; gap: 16px; padding: 20px }
```

```js demo
import { sequence } from 'mugitu'
import { gesture } from 'mugitu/gesture'

const s = sequence({ paused: true })
  .tweenTo('.a', { x: 200 })
  .tweenTo('.b', { rotate: 180 })

gesture({
  target: '.scene',
  input: 'wheel',
  prevent: true,
  on: { change: g => { s.progress = Math.min(1, Math.max(0, s.progress + g.dy / 2000)) } }
})
```

### Hide a header while scrolling down

```js
import { tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

gesture({
  input: 'scroll',
  threshold: 8,
  on: {
    down: () => tweenTo('header', { yPercent: -100 }),
    up: () => tweenTo('header', { yPercent: 0 })
  }
})
```

```html demo
<header>header</header>
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div><div class="space"></div><div class="space"></div>
```

```css demo
header { position: fixed; top: 0; left: 0; right: 0; padding: 10px 14px; background: #fff447; color: #050505; font-weight: 800; z-index: 5 }
.scroll-hint { top: 50px }
```

```js demo
import { tweenTo } from 'mugitu'
import { gesture } from 'mugitu/gesture'

gesture({
  input: 'scroll',
  threshold: 8,
  on: {
    down: () => tweenTo('header', { yPercent: -100 }),
    up: () => tweenTo('header', { yPercent: 0 })
  }
})
```

### Skip a region

```js
import { gesture } from 'mugitu/gesture'

gesture({
  ignore: '.map, .code-editor',
  filter: (e, isPointer) => !isPointer || (e as PointerEvent).isPrimary,
  on: { change: g => console.log(g.dx, g.dy) }
})
```

## Not supported

| feature | why | use instead |
|---|---|---|
| A global list of instances, and lookup by id | A global registry of every instance. | Keep the variable `gesture()` returns. |
| Hooks for scroll normalization (allow clicks, gesture start and end, a normalizer flag) | They are internal pieces of scroll normalization, which mugitu does not do. | Native scrolling, or `prevent: true` with your own handling. |

## See also

- [/docs/drag](/docs/drag): drag an element directly, with bounds, snap and fling.
- [/docs/tween](/docs/tween): what to run from each callback.
- [/docs/scroll](/docs/scroll): animations tied to the scroll position.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing).
