---
title: Drag
description: Drag elements with the pointer, with bounds, snapping, axis lock and inertia on release. Works inside rotated and scaled parents.
group: Interaction
order: 1
import: import { drag } from 'mugitu/drag'
size: +5.16 kB gz over the core
---

## Drag

`drag()` makes an element follow the pointer. It moves the element with `x`, `y` or `rotate`, the same transforms a tween writes, and adds bounds, snapping and inertia (`fling`) when you ask for them.

The size above includes `mugitu/fling` (0.97 kB), which drag uses for inertia. Drag on its own adds 4.18 kB on top of core + fling.

```js
import { drag } from 'mugitu/drag'

drag('.card', { within: '.board', fling: true })
```

Drag the card and throw it:

```html demo
<div class="board"><div class="card"></div></div>
```

```css demo
.board { position: relative; width: 420px; height: 220px; border: 1px dashed #2b2a24; border-radius: 16px; display: grid; place-items: center; touch-action: none }
.card { width: 90px; height: 60px; border-radius: 12px; background: #fff447; cursor: grab }
```

```js demo
import { drag } from 'mugitu/drag'

drag('.card', { within: '.board', fling: true })
```

The card follows the pointer, stays inside `.board`, and keeps moving with its release speed until it slows down.

## How it works

- It listens to pointer events: mouse, touch and pen use the same code.
- A move under `threshold` px (2 by default) is a click, not a drag.
- After a drag, the click that follows is stopped in the capture phase, so a link inside the element does not open by accident.
- The pointer is captured only once the drag starts. A plain click still reaches a link or button inside.
- The element is written once per engine frame, never inside the pointer event.
- The pointer's movement is converted to the parent's own coordinates. Rotated or scaled parents and SVG parents with a `viewBox` work.
- Each drag follows its own pointer: two fingers can drag two elements at once.
- A press starts from where the element is now, even if a tween or `set()` moved it since the last drag.

## Options

`drag(targets, options)`

| option | type | default | what it does |
|---|---|---|---|
| `axis` | `'x' \| 'y' \| 'xy' \| 'rotate'` | `'xy'` | What the pointer moves. `'rotate'` turns the element around its center and keeps counting past a full turn. |
| `handle` | `string \| Element` | the element | Where you press to drag. A selector is looked up inside the element. |
| `within` | `string \| Element \| { x?, y?, rotate? }` | none | Bounds. An element (or selector) the dragged element stays inside, or ranges like `{ x: { min: 0, max: 300 } }`. An element bigger than its bounds (a carousel track in its window) moves between both edges. |
| `stretch` | `number` | `0` | `0` is a hard edge. Between `0` and `1`, the element moves that share of the way past the edge, and goes back on release. |
| `weight` | `number` | `0` | `0` to `1`: how much the element lags behind the pointer. `0.5` moves it half the pointer's distance. |
| `snap` | see [Snap](#snap) | none | Values to snap to: while dragging, or on the fling's landing. |
| `fling` | `boolean \| { decay?, duration? }` | `false` | Inertia on release. See [Fling](#fling). |
| `lock` | `boolean` | `false` | The first direction of the drag (horizontal or vertical) is the only one. |
| `threshold` | `number` | `2` | Pixels the pointer moves before it counts as a drag. |
| `nativeScroll` | `boolean` | `true` | With `axis: 'x'` the page can still scroll vertically on touch, and with `axis: 'y'` horizontally. Other axes block touch scrolling on the handle. |
| `edgeScroll` | `number \| { speed?, margin? }` | none | Near the edge of a scrolling ancestor (or the window) it scrolls. `speed` defaults to `1`, `margin` to `40` px. A number is the speed. |
| `cursor` | `{ idle?, active? } \| false` | `{ idle: 'grab', active: 'grabbing' }` | The handle's cursor when idle and while pressed. `false` leaves it alone. |
| `raise` | `boolean` | `true` | Pressing brings the element above the others (a growing `z-index`, from 1000). |
| `passthrough` | `boolean` | `false` | The press keeps its default action (text selection, focus). |
| `contextMenu` | `boolean` | `false` | Allows the context menu on right click or long press. |
| `grabClickables` | `boolean` | `true` | `false`: pressing a link, button, field, label or `contenteditable` inside works as usual instead of dragging. |
| `isClickable` | `(el: Element) => boolean` | built-in test | What counts as clickable for `grabClickables: false`. |
| `world` | `World` | none | A world from [`mugitu/physics`](/docs/physics). The body follows the drag and is thrown on release. `fling` is ignored. |
| `on` | object | `{}` | Callbacks. See [Events](#events). |

## Snap

`snap` takes a rule for each value:

- a number: a step (`50` snaps to 0, 50, 100…);
- an array: the closest of those values;
- a function: `v => newValue`.

Give one rule for every axis, or one per axis, or points:

| form | example |
|---|---|
| one rule | `snap: 50` |
| per axis | `snap: { x: 50, y: [0, 100, 200] }` |
| values for every axis | `snap: { values: [0, 100, 200] }` |
| rotation | `snap: { rotate: 45 }` (with `axis: 'rotate'`) |
| points | `snap: { points: [{ x: 0, y: 0 }, { x: 200, y: 100 }], radius: 60 }` |
| while dragging | `snap: { x: 50, live: true }` |

Without `fling`, snap acts while you drag. With `fling`, snap picks where the fling lands, unless you add `live: true`. With `points`, the closest point within `radius` px wins; with no `radius`, the closest point wins.

```js
import { drag } from 'mugitu/drag'

drag('.piece', { snap: { points: [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 240, y: 0 }], radius: 50 } })
drag('.dial', { axis: 'rotate', snap: { rotate: 30 } })
```

The square snaps to three points; the dial turns in steps of 30°.

```html demo
<div class="row"><div class="slots"><i></i><i></i><i></i><div class="box piece"></div></div><div class="dial"></div></div>
```

```css demo
.row { gap: 50px; align-items: center }
.slots { position: relative; width: 304px; height: 64px; touch-action: none }
.slots i { position: absolute; top: 0; width: 64px; height: 64px; border: 2px dashed #2b2a24; border-radius: 12px }
.slots i:nth-child(2) { left: 120px } .slots i:nth-child(3) { left: 240px }
.piece { position: absolute; left: 0; top: 0; cursor: grab }
.dial { width: 90px; height: 90px; border-radius: 50%; background: #e02bd1; position: relative; touch-action: none; cursor: grab }
.dial::after { content: ''; position: absolute; left: 41px; top: 6px; width: 8px; height: 30px; border-radius: 4px; background: #050505 }
```

```js demo
import { drag } from 'mugitu/drag'

drag('.piece', { snap: { points: [{ x: 0, y: 0 }, { x: 120, y: 0 }, { x: 240, y: 0 }], radius: 50 } })
drag('.dial', { axis: 'rotate', snap: { rotate: 30 } })
```

## Fling

`fling: true` adds inertia on release. Pass an object to tune it:

| option | type | default | what it does |
|---|---|---|---|
| `decay` | `number` | `1000` | How fast it slows down. The natural duration is `speed / decay` seconds. |
| `duration` | `number \| { min?, max? }` | `{ min: 0.5, max: 2 }` | A fixed duration, or bounds for it, in seconds. |

The landing point is solved when you release, before anything renders. It already respects `within` and `snap`, and you can read it in `landing`:

```js
import { drag, type Drag } from 'mugitu/drag'

drag('.slide', {
  axis: 'x',
  within: { x: { min: -1200, max: 0 } },
  snap: { x: 400 },
  fling: { decay: 800, duration: { min: 0.3, max: 1.5 } },
  on: {
    release() { console.log('will land at', this.landing.x) },
    rest() { console.log('stopped at', this.x) }
  }
})
```

```html demo
<div class="win"><div class="slide"><b>1</b><b>2</b><b>3</b><b>4</b></div></div>
<p class="mono" id="log">drag the strip sideways</p>
```

```css demo
.win { width: 300px; overflow: hidden; border-radius: 14px }
.slide { display: flex; width: 1200px; touch-action: pan-y; cursor: grab }
.slide b { width: 300px; height: 140px; display: grid; place-items: center; font-size: 48px; background: #fff447; color: #050505 }
.slide b:nth-child(even) { background: #e02bd1 }
#log { color: #b3ae9f }
```

```js demo
import { drag } from 'mugitu/drag'

const log = document.getElementById('log')
drag('.slide', {
  axis: 'x',
  within: { x: { min: -900, max: 0 } },
  snap: { x: 300 },
  fling: { decay: 800, duration: { min: 0.3, max: 1.5 } },
  on: {
    release() { log.textContent = 'will land at ' + Math.round(this.landing.x) },
    rest() { log.textContent = 'stopped at ' + Math.round(this.x) }
  }
})
```

A new press stops a running fling. Without `fling`, a release past the bounds (with `stretch`) puts the element back inside right away.

## Events

Callbacks go in `on: {}`. `this` is the drag, so use method syntax, not arrow functions, when you need it. Pointer callbacks also receive the event.

| event | when |
|---|---|
| `press(e)` | The pointer goes down on the handle. |
| `move(e)` | Each pointer move once it counts as a drag. Return `false` to undo that move. |
| `start(e)` | The first move past `threshold`. |
| `drag()` | Once per frame, after the element is written. Return `false` to put back the last written values. |
| `release(e)` | The pointer goes up. |
| `end(e)` | After `release`, if it was a drag. |
| `click(e)` | After `release`, if it was not a drag. |
| `lock(axis)` | With `lock: true`, when the axis is chosen (`'x'` or `'y'`). |
| `fling()` | Each frame of the fling. |
| `rest()` | The fling ends. |

The order for a click is `press, release, click`. For a drag it is `press, move, start, move, drag, …, release, end`.

```js
import { drag } from 'mugitu/drag'

drag('.knob', {
  axis: 'x',
  on: {
    // stop at 300 px, whatever the pointer does
    move() { return this.x > 300 ? false : undefined },
    end() { console.log('dropped at', this.x) }
  }
})
```

```html demo
<div class="track"><div class="box knob"></div></div>
<p class="mono" id="log">drag the box right</p>
```

```css demo
.track { width: 380px; border-right: 2px dashed #e02bd1 }
.knob { cursor: grab; touch-action: pan-y }
#log { color: #b3ae9f }
```

```js demo
import { drag } from 'mugitu/drag'

const log = document.getElementById('log')
drag('.knob', {
  axis: 'x',
  on: {
    // stop at 300 px, whatever the pointer does
    move() { return this.x > 300 ? false : undefined },
    end() { log.textContent = 'dropped at ' + Math.round(this.x) }
  }
})
```

## Returned object

`drag()` returns a `Drag` for one element, or an array of them for several. In TypeScript the return type is `Drag | Drag[]`, so cast it when you know you passed one element, or use `drag.get()`.

```js
import { drag, type Drag } from 'mugitu/drag'

const d = drag('.knob', { axis: 'x' }) as Drag
const same = drag.get('.knob') // the drag on that element, or undefined
```

| property | type | what it is |
|---|---|---|
| `el` | `Element` | The dragged element. |
| `x`, `y`, `rotate` | `number` | Its current values. |
| `dx`, `dy` | `number` | The change of the last move. |
| `pointer` | `{ x, y }` | The pointer's last position, in viewport px. |
| `landing` | `{ x?, y?, rotate? }` | Where the fling lands, known from the release. |
| `dragging` | `boolean` | Past the threshold and still pressed. |
| `pressed` | `boolean` | The pointer is down. |
| `flinging` | `boolean` | A fling is running. |
| `enabled` | `boolean` | It listens to presses. |
| `locked` | `'x' \| 'y' \| null` | The axis `lock` chose. |

| method | what it does |
|---|---|
| `refresh()` | Reads the position from the element again and measures the bounds again. Call it after a layout change. |
| `setWithin(within)` | New bounds. The element is put inside them right away. |
| `grab(e, { center? })` | Starts dragging from any pointer event, for example a press on another element. With `center: true` the element's center jumps under the pointer. |
| `drop()` | Ends the current drag as if the pointer went up. |
| `direction(from?)` | `'left'`, `'right'`, `'up'`, `'down'` or two words like `'right-down'` (when the smaller part is over half the bigger one). `from` is `'start'` (default), `'velocity'`, or another element or selector. With `axis: 'rotate'` and `'start'` or `'velocity'` it is `'clockwise'` or `'counter-clockwise'`. |
| `sinceDrag()` | Seconds since the last drag ended. `0` while dragging, `Infinity` before the first one. |
| `enable()` / `disable()` | Starts or stops listening. `disable()` also ends a drag in progress and clears `touch-action` and the cursor. |
| `kill()` | Disables it, stops its fling and forgets it. |

The core's `kill(el)` also kills the drag on `el`, and a drag made inside `scope()` is killed when the scope reverts.

## overlaps

`overlaps(a, b, threshold?)` says whether two elements overlap. It is a plain function, useful in `on.drag` or `on.end`.

| threshold | true when |
|---|---|
| none | They touch at all. |
| a number | They overlap by more than that many px on both axes. |
| `'50%'` | The overlap covers that share of the smaller element's area. |

```js
import { drag, overlaps } from 'mugitu/drag'

drag('.item', {
  on: {
    end() {
      if (overlaps(this.el, '.bin', '50%')) this.el.remove()
    }
  }
})
```

Drop the boxes on the bin:

```html demo
<div class="row"><div class="box item"></div><div class="box item"></div><div class="box item"></div><div class="bin">bin</div></div>
```

```css demo
.row { gap: 24px; align-items: center }
.item { cursor: grab; touch-action: none }
.bin { width: 110px; height: 110px; margin-left: 60px; border: 2px dashed #e02bd1; border-radius: 16px; display: grid; place-items: center; color: #e02bd1 }
```

```js demo
import { drag, overlaps } from 'mugitu/drag'

drag('.item', {
  on: {
    end() {
      if (overlaps(this.el, '.bin', '50%')) this.el.remove()
    }
  }
})
```

## Fling without drag

Inertia also lives in its own module, `mugitu/fling`, for things you throw without dragging: a carousel moved by the wheel, or a value moved by a [gesture](/docs/gesture). It adds 0.97 kB over the core.

```js
import { fling } from 'mugitu/fling'

fling('.track', {
  x: { velocity: -1500, min: -2400, max: 0, land: (n: number) => Math.round(n / 400) * 400 },
  decay: 200,
  onComplete: () => console.log('landed')
})
```

Without the type annotation, in plain JS:

```html demo
<div class="win"><div class="track"><b>1</b><b>2</b><b>3</b><b>4</b><b>5</b><b>6</b><b>7</b></div></div>
<p class="mono" id="log"></p>
```

```css demo
.win { width: 400px; overflow: hidden; border-radius: 14px }
.track { display: flex; width: 2800px }
.track b { width: 400px; height: 120px; display: grid; place-items: center; font-size: 48px; background: #fff447; color: #050505 }
.track b:nth-child(even) { background: #e02bd1 }
```

```js demo
import { fling } from 'mugitu/fling'

fling('.track', {
  x: { velocity: -1500, min: -2400, max: 0, land: n => Math.round(n / 400) * 400 },
  decay: 200,
  onComplete: () => { document.getElementById('log').textContent = 'landed' }
})
```

Each value to throw is an object with `velocity`. Everything else is a normal tween option (`onUpdate`, `onComplete`…), except `duration` and `easing`, which fling sets.

| per value | type | what it does |
|---|---|---|
| `velocity` | `number \| 'auto'` | Units per second. `'auto'` uses the velocity measured by `track()`. |
| `land` | `number \| number[] \| (natural, velocity) => number` | Where it lands: a value, the closest of some values, or a function of the natural end. |
| `min`, `max` | `number` | Bounds for the landing. |

| option | type | default | what it does |
|---|---|---|---|
| `decay` | `number` | `100` | The natural duration is `|velocity| / decay` seconds. |
| `duration` | `number \| { min?, max? }` | `{ min: 0.2, max: 10 }` | A fixed duration, or bounds for it. |

`fling()` returns a tween, so it can be paused, awaited or added to a sequence. See [/docs/tween](/docs/tween).

`track(targets, 'x,y')` samples values every frame so `velocity(el, 'x')` can read them in px per second. `track()` returns `{ kill() }`.

```js
import { tweenTo } from 'mugitu'
import { fling, track, velocity } from 'mugitu/fling'

const t = track('.ball', 'x')
tweenTo('.ball', { x: 300, duration: 0.4, easing: 'linear' }).then(() => {
  console.log('x speed', velocity('.ball', 'x'))
  fling('.ball', { x: { velocity: 'auto', max: 800 } })
  t.kill()
})
```

## Recipes

### Carousel

A track wider than its window, thrown and snapped to slides of 320 px.

```js
import { drag } from 'mugitu/drag'

drag('.carousel-track', {
  axis: 'x',
  within: '.carousel',
  snap: { x: 320 },
  fling: true
})
```

```html demo
<div class="carousel"><div class="carousel-track"><b>1</b><b>2</b><b>3</b><b>4</b><b>5</b></div></div>
```

```css demo
.carousel { width: 320px; overflow: hidden; border-radius: 14px }
.carousel-track { display: flex; width: 1600px; touch-action: pan-y; cursor: grab }
.carousel-track b { width: 320px; height: 140px; display: grid; place-items: center; font-size: 48px; background: #fff447; color: #050505 }
.carousel-track b:nth-child(even) { background: #e02bd1 }
```

```js demo
import { drag } from 'mugitu/drag'

drag('.carousel-track', {
  axis: 'x',
  within: '.carousel',
  snap: { x: 320 },
  fling: true
})
```

### Range slider

```js
import { drag } from 'mugitu/drag'

const output = document.querySelector('output')!
drag('.thumb', {
  axis: 'x',
  within: '.rail',
  on: { drag() { output.value = String(Math.round(this.x)) } }
})
```

```html demo
<div class="rail"><div class="thumb"></div></div>
<output class="big">0</output>
```

```css demo
.rail { width: 320px; height: 36px; border-radius: 18px; background: #2b2a24; padding: 4px }
.thumb { width: 28px; height: 28px; border-radius: 50%; background: #fff447; touch-action: none; cursor: grab }
```

```js demo
import { drag } from 'mugitu/drag'

const output = document.querySelector('output')
drag('.thumb', {
  axis: 'x',
  within: '.rail',
  on: { drag() { output.value = String(Math.round(this.x)) } }
})
```

### Grab from anywhere

A press on the stage drags a ball, with its center under the pointer.

```js
import { drag, type Drag } from 'mugitu/drag'

const ball = drag('.ball') as Drag
document.querySelector('.stage')!.addEventListener('pointerdown', e => {
  ball.grab(e as PointerEvent, { center: true })
})
```

Press anywhere in the demo: the ball jumps under the pointer and follows it.

```html demo
<div class="stage"><div class="dot ball"></div></div>
```

```css demo
.stage { position: absolute; inset: 0; display: grid; place-items: center; touch-action: none }
.ball { width: 44px; height: 44px }
```

```js demo
import { drag } from 'mugitu/drag'

const ball = drag('.ball')
document.querySelector('.stage').addEventListener('pointerdown', e => {
  ball.grab(e, { center: true })
})
```

### A list that scrolls while you drag

```js
import { drag } from 'mugitu/drag'

drag('.list .row', { axis: 'y', edgeScroll: { speed: 2, margin: 60 } })
```

### Throw into a physics world

```js
import { physics } from 'mugitu/physics'
import { drag } from 'mugitu/drag'

const world = physics({ stage: '.box', bodies: '.ball' })
drag('.ball', { world })
```

While you hold it, the body is moved by the drag and pushes other bodies. On release it keeps your speed. See [/docs/physics](/docs/physics).

## Accessibility

Drag only handles pointer input. There is no built-in keyboard support, and it sets no `role` or ARIA attributes. If dragging changes a value or an order, give keyboard users another way to do it.

What it does out of the box:

- A plain click still works: under 2 px of movement is a click, and the pointer is captured only once the drag starts.
- `grabClickables: false` keeps links, buttons and fields inside the element usable.
- `nativeScroll` (on by default) lets touch users scroll the page past a horizontal or vertical drag.

A keyboard fallback for a slider:

```js
import { set } from 'mugitu'
import { drag, type Drag } from 'mugitu/drag'

const thumb = document.querySelector<HTMLElement>('.thumb')!
const d = drag(thumb, { axis: 'x', within: { x: { min: 0, max: 200 } } }) // an element: one Drag

thumb.tabIndex = 0
thumb.setAttribute('role', 'slider')
thumb.addEventListener('keydown', e => {
  const step = e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0
  if (!step) return
  e.preventDefault()
  const x = Math.min(200, Math.max(0, d.x + step))
  set(thumb, { x })
  d.refresh()
  thumb.setAttribute('aria-valuenow', String(x))
})
```

Tab to the thumb and use the arrow keys, or drag it:

```html demo
<div class="rail"><div class="thumb" aria-label="Value" aria-valuemin="0" aria-valuemax="200" aria-valuenow="0"></div></div>
```

```css demo
.rail { width: 236px; height: 36px; border-radius: 18px; background: #2b2a24; padding: 4px }
.thumb { width: 28px; height: 28px; border-radius: 50%; background: #fff447; touch-action: none; cursor: grab }
.thumb:focus-visible { outline: 3px solid #e02bd1; outline-offset: 3px }
```

```js demo
import { set } from 'mugitu'
import { drag } from 'mugitu/drag'

const thumb = document.querySelector('.thumb')
const d = drag(thumb, { axis: 'x', within: { x: { min: 0, max: 200 } } }) // an element: one Drag

thumb.tabIndex = 0
thumb.setAttribute('role', 'slider')
thumb.addEventListener('keydown', e => {
  const step = e.key === 'ArrowRight' ? 10 : e.key === 'ArrowLeft' ? -10 : 0
  if (!step) return
  e.preventDefault()
  const x = Math.min(200, Math.max(0, d.x + step))
  set(thumb, { x })
  d.refresh()
  thumb.setAttribute('aria-valuenow', String(x))
})
```

## Not supported

| feature | why | use instead |
|---|---|---|
| A scroll mode that drags the content of a scroll container | It costs about 2.5 kB and wraps the element's children in a new div, which breaks other CSS. | Native overflow scrolling, or a [gesture](/docs/gesture) that writes `scrollLeft` / `scrollTop`. |
| Dragging with `top` / `left` | Moving with `top` and `left` recalculates the layout on every frame. | Drag always uses transforms (`x`, `y`, `rotate`). |
| A flag to force 3D transforms | Current browsers already promote the layer while a transform animates. | Nothing needed. |
| Extra parameters and a custom `this` for callbacks | They predate arrow functions. | Closures. |
| Alias option names | One name per thing. | The names in the options table. |
| Legacy pointer events and listening to touch and mouse twice | Only needed by very old browsers. | Pointer events and pointer capture, built in. |
| A callback before `press` | It fires a few milliseconds apart from `press`. | `on.press`. |
| A double-click callback | The browser already has it. | The native `dblclick` event. |
| `addEventListener`, `dispatchEvent` and `enabled(v)` on the drag | Three ways to do the same thing. | `on: {}` and `enable()` / `disable()`. |

## See also

- [/docs/gesture](/docs/gesture): wheel, touch and pointer as one stream of deltas.
- [/docs/physics](/docs/physics): throw dragged elements into a world.
- [/docs/tween](/docs/tween): `fling()` returns a tween.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing).
