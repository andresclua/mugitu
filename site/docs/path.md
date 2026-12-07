---
title: Path
description: Move elements along an SVG path with along, turn them with the curve, and join keyframes with a smooth curve using bend.
group: Shapes & motion
order: 2
import: import 'mugitu/path'
size: +3.92 kB gz over the core
---

## Path

`mugitu/path` adds the `along` property, which moves an element along a path, and the `bend` option, which joins keyframes with a smooth curve instead of straight lines. Importing the module is all the setup there is.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.plane', { along: { path: '#route', alignTo: '#route', face: true }, duration: 3, easing: 'inOut2' })
```

```html demo
<div class="map"><svg viewBox="0 0 400 200" width="400" height="200"><path id="route" d="M20 170 C 100 -20, 220 220, 380 30" /></svg><div class="plane"></div></div>
```

```css demo
.map { position: relative; width: 400px; height: 200px }
path { fill: none; stroke: #2b2a24; stroke-width: 3; stroke-dasharray: 6 8 }
.plane { position: absolute; left: 0; top: 0; width: 34px; height: 20px; background: #fff447; clip-path: polygon(0 0, 100% 50%, 0 100%) }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.plane', { along: { path: '#route', alignTo: '#route', face: true }, duration: 3, easing: 'inOut2', repeat: -1, repeatDelay: 0.5 })
```

The plane flies over the `#route` path, turning with the curve.

It shares its parser and measuring code with [mugitu/svg](/docs/svg): with both loaded, path adds only 1.19 kB gz on top of svg.

## along

`along` takes a path, or an object with the path and options. The path is a selector, an element (any SVG shape) or a `d` string.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.dot', { along: '#track', duration: 2 })
tweenTo('.dot', { along: 'M0 0 C100 -80 200 80 300 0', duration: 2 })
```

It writes `x` and `y` (and `rotate` with `face`), the same transforms a tween writes. Elements, plain objects, canvas or WebGL objects all work, because it goes through the same adapter as any other property.

### Options

| option | type | default | what it does |
|---|---|---|---|
| `path` | `string \| Element` | required | A selector, an element or a `d` string. |
| `alignTo` | `'self' \| string \| Element` | none | Where the path is placed. See [Placing the path](#placing-the-path). |
| `pivot` | `{ x?, y? }` | `{ x: 0, y: 0 }` | With `alignTo` set to an element: the point of the moving element that sits on the path, in fractions of its box. `{ x: 0.5, y: 0.5 }` is its center. |
| `face` | `boolean \| number` | none | Turn with the path. `true` follows the tangent; a number adds that many degrees (`90` for something drawn pointing up). |
| `span` | `{ start?, end? }` | `{ start: 0, end: 1 }` | The part of the path to travel, as fractions of its length. |
| `offset` | `{ x?, y? }` | `{ x: 0, y: 0 }` | Px added to every point. |
| `samples` | `number` | `24` | Samples per curve for the length table. More is smoother speed on very bent curves. |

### Placing the path

- **No `alignTo`.** The path's coordinates become the element's `x` and `y`. A path that starts at `M100 50` puts the element at `x: 100, y: 50`.
- **`alignTo: 'self'`.** The path is moved so its first point is where the element is with no transform. Use it to reuse one path shape for many elements.
- **`alignTo: '#route'` (an element).** The path is laid exactly where that element draws it on screen, with its `viewBox`, rotation and scale. The element's `pivot` sits on the line. With `face`, the element's `transform-origin` is set to the pivot so it turns around it.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.car', {
  along: { path: '#road', alignTo: '#road', pivot: { x: 0.5, y: 0.5 }, face: true },
  duration: 4,
  easing: 'linear'
})
```

```html demo
<div class="map"><svg viewBox="0 0 400 200" width="400" height="200"><path id="road" d="M20 170 C 100 -20, 220 220, 380 30" /></svg><div class="car"></div></div>
```

```css demo
.map { position: relative; width: 400px; height: 200px }
path { fill: none; stroke: #2b2a24; stroke-width: 3; stroke-dasharray: 6 8 }
.car { position: absolute; left: 0; top: 0; width: 34px; height: 20px; background: #fff447; clip-path: polygon(0 0, 100% 50%, 0 100%) }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.car', {
  along: { path: '#road', alignTo: '#road', pivot: { x: 0.5, y: 0.5 }, face: true },
  duration: 4,
  easing: 'linear',
  repeat: -1
})
```

### span

| span | result |
|---|---|
| `{ start: 0, end: 1 }` | The whole path, start to end. |
| `{ start: 0.25, end: 0.75 }` | The middle half. |
| `{ start: 1, end: 0 }` | Backwards. |
| `{ start: 0, end: 3 }` | Three laps of a closed path. |
| `{ start: 0.5, end: 1.5 }` | Starts halfway and goes round once. |
| `{ start: 0, end: -1 }` | One lap backwards. |

An easing that overshoots (such as `outBack`) stops at the ends of the span instead of leaving the path.

## bend

`bend` is a tween option. With it, number arrays (keyframes) become a curve through their values instead of straight lines between them. `bend: 1` is a natural curve; less is tighter, more is rounder.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.ball', { x: [0, 120, 240, 360], y: [0, -100, 0, -60], bend: 1, duration: 2 })
```

The pink dot goes through the same points without `bend`, in straight lines:

```html demo
<div class="lane"><div class="dot ball"></div><div class="dot pink straight"></div></div>
```

```css demo
.lane { position: relative; width: 390px; height: 140px }
.lane .dot { position: absolute; left: 0; bottom: 10px }
.pink { background: #e02bd1 }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/path'

const loop = { duration: 2, repeat: -1, repeatDelay: 0.5 }
tweenTo('.ball', { x: [0, 120, 240, 360], y: [0, -100, 0, -60], bend: 1, ...loop })
tweenTo('.straight', { x: [0, 120, 240, 360], y: [0, -100, 0, -60], ...loop })
```

- **`x` and `y` together** (same number of values, three or more) become a 2D path through the points, travelled at an even speed along its length.
- **Any other number array** follows a smooth 1D curve over the keyframes, so the speed does not jump at each keyframe. It works on `scale`, `opacity`, `rotate` or a plain object's number.
- Arrays with fewer than three numbers are left as they are.

| option | type | default | what it does |
|---|---|---|---|
| `bend` | `number` | none | How curved the line through the keyframes is. `0` or missing turns it off. |
| `relative` | `boolean` | `false` | With `bend`: each `x`/`y` point counts from the one before. |

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

// each point is a step from the last one
tweenTo('.bee', { x: [0, 60, 60, 60], y: [0, -40, 40, -40], bend: 1, relative: true, duration: 2 })

// 1D: a pulse that eases through its keyframes
tweenTo('.heart', { scale: [1, 1.3, 0.9, 1.1, 1], bend: 1, duration: 1 })
```

```html demo
<div class="row"><div class="dot bee"></div><div class="box pink heart"></div></div>
```

```css demo
.row { gap: 200px }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/path'

// each point is a step from the last one
tweenTo('.bee', { x: [0, 60, 60, 60], y: [0, -40, 40, -40], bend: 1, relative: true, duration: 2, repeat: -1 })

// 1D: a pulse that eases through its keyframes
tweenTo('.heart', { scale: [1, 1.3, 0.9, 1.1, 1], bend: 1, duration: 1, repeat: -1 })
```

## Functions

The module adds properties only. To measure a path, get the point at some length or cut a piece of it, use the helpers in [mugitu/svg](/docs/svg): `svg.pointAt`, `svg.measure`, `svg.slice` and `svg.alignMatrix`. To convert a point between two elements' coordinates, use `alter.mapPoint` from [mugitu/alter](/docs/alter).

```js
import { svg } from 'mugitu/svg'

const { x, y, angle } = svg.pointAt('#route', 0.25, { angle: true })
console.log(x, y, angle)
```

## Events

`along` has no events of its own. Use the tween's callbacks:

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.plane', {
  along: { path: '#route', alignTo: '#route', face: true },
  duration: 3,
  onUpdate: t => { progressBar.style.width = t.progress * 100 + '%' },
  onComplete: () => { arrived.hidden = false }
})
```

## Recipes

**Many elements on one path, spread out.** The path is read and measured once for all of them.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.bead', { along: { path: '#loop', alignTo: '#loop', pivot: { x: 0.5, y: 0.5 } }, duration: 4, easing: 'linear', repeat: -1, lag: 0.4 })
```

```html demo
<div class="map"><svg viewBox="0 0 400 200" width="400" height="200"><path id="loop" d="M200 100 C 300 0, 380 100, 300 160 S 100 200, 100 100 S 160 20, 200 100 Z" /></svg><i class="bead"></i><i class="bead"></i><i class="bead"></i><i class="bead"></i><i class="bead"></i></div>
```

```css demo
.map { position: relative; width: 400px; height: 200px }
path { fill: none; stroke: #2b2a24; stroke-width: 3 }
.bead { position: absolute; left: 0; top: 0; width: 18px; height: 18px; border-radius: 50%; background: #fff447 }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/path'

tweenTo('.bead', { along: { path: '#loop', alignTo: '#loop', pivot: { x: 0.5, y: 0.5 } }, duration: 4, easing: 'linear', repeat: -1, lag: 0.4 })
```

**Follow the path with the scroll.**

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'
import 'mugitu/scroll'

tweenTo('.marker', {
  along: { path: '#map-route', alignTo: '#map-route', pivot: { x: 0.5, y: 1 }, face: true },
  easing: 'linear',
  scroll: { el: '.map', attached: true }
})
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="map"><svg viewBox="0 0 400 200" width="400" height="200"><path id="map-route" d="M20 170 C 100 -20, 220 220, 380 30" /></svg><div class="marker"></div></div>
<div class="space"></div>
```

```css demo
.map { position: relative; width: 400px; height: 200px }
path { fill: none; stroke: #2b2a24; stroke-width: 3; stroke-dasharray: 6 8 }
.marker { position: absolute; left: 0; top: 0; width: 22px; height: 30px; background: #e02bd1; clip-path: polygon(0 0, 100% 0, 100% 70%, 50% 100%, 0 70%) }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/path'
import 'mugitu/scroll'

tweenTo('.marker', {
  along: { path: '#map-route', alignTo: '#map-route', pivot: { x: 0.5, y: 1 }, face: true },
  easing: 'linear',
  scroll: { el: '.map', attached: true }
})
```

**Move a canvas object.** Plain objects with `x` and `y` work as targets.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/path'

const sprite = { x: 0, y: 0 }
tweenTo(sprite, { along: 'M0 0 Q150 -120 300 0', duration: 2, onUpdate: () => draw(sprite) })
```

See it in a real layout → [follow the delivery](/examples/scroll/path/).

## Not supported

| feature | why | use instead |
|---|---|---|
| An array of control points as the path | it is the same as writing a `M…C…` path, which `along` already takes; a second format doubles the parser and the docs | write the path as a `d` string |
| Angles in radians | mugitu works in degrees everywhere | convert in `onUpdate` if you need radians |
| A matrix applied to the path | transform the path yourself | `alignTo`, or `svg.alignMatrix` |
| Moving with `left`/`top` instead of transforms | it recalculates the layout on every frame | nothing: along always moves with transforms |
| A visual path editor | a heavy development tool does not belong in a library shipped to production | draw the path in a design tool and paste the `d` |

## See also

- [/docs/svg](/docs/svg): `trace`, `morph` and the path helpers.
- [/docs/tween](/docs/tween): keyframes, `lag`, `repeat` and callbacks.
- [/docs/scroll](/docs/scroll): tie the motion to the scroll.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing): pick a curve.
