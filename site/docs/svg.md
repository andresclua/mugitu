---
title: SVG
description: Draw SVG strokes with trace and turn one shape into another with morph. Plus helpers to measure, slice, parse and convert paths.
group: Shapes & motion
order: 1
import: import { svg } from 'mugitu/svg'
size: +6.19 kB gz over the core
---

## SVG

`mugitu/svg` adds two properties to every tween: `trace` draws a stroke, and `morph` changes one shape into another. Importing the module is all the setup there is. It also exports `svg`, a set of helpers for measuring and editing paths.

```js
import { tweenFromTo } from 'mugitu'
import 'mugitu/svg'

tweenFromTo('.logo path', { trace: [0, 1], duration: 1.2, easing: 'inOut2', lag: 0.1 })
```

```html demo
<svg class="logo" viewBox="0 0 300 120" width="360"><path d="M20 100 C 60 10, 100 10, 120 60 S 180 110, 200 40" /><path d="M210 100 L 240 20 L 270 100" /><path d="M200 70 H 290" /></svg>
```

```css demo
path { fill: none; stroke: #fff447; stroke-width: 8; stroke-linecap: round; stroke-linejoin: round }
```

```js demo
import { tweenFromTo } from 'mugitu'
import 'mugitu/svg'

tweenFromTo('.logo path', { trace: [0, 1], duration: 1.2, easing: 'inOut2', lag: 0.1 })
```

Each path of the logo draws itself from start to end, one after the other.

`even`, the option that spreads morph points evenly, lives in a separate import, `mugitu/svg-even` (+0.40 kB gz over `mugitu/svg`).

## trace

`trace` draws part of a stroke by writing `stroke-dasharray` and `stroke-dashoffset`. It works on `path`, `rect` (rounded corners included), `circle`, `ellipse`, `line`, `polyline` and `polygon`.

```js
import { tweenTo, tweenFrom } from 'mugitu'
import 'mugitu/svg'

tweenTo('#line', { trace: 0.5 })                       // from what is drawn now to the first half
tweenTo('#line', { trace: '20% 80%' })                 // the middle part
tweenTo('#line', { trace: { start: 0.9, end: 1.3, wrap: true } })
tweenFrom('#line', { trace: 0 })                        // from nothing to what is drawn now
```

Each button runs one of the lines above, from wherever the stroke is now:

```html demo
<svg viewBox="0 0 400 120" width="400"><path id="line" d="M20 60 C 100 -20, 160 140, 240 60 S 360 0, 380 60" /></svg>
<div class="row"><button data-t="half">trace: 0.5</button><button data-t="mid">'20% 80%'</button><button data-t="wrap">wrap</button><button data-t="from">from 0</button></div>
```

```css demo
path { fill: none; stroke: #e02bd1; stroke-width: 10; stroke-linecap: round }
svg { max-width: 100% }
```

```js demo
import { tweenTo, tweenFrom } from 'mugitu'
import 'mugitu/svg'

const run = {
  half: () => tweenTo('#line', { trace: 0.5 }),
  mid: () => tweenTo('#line', { trace: '20% 80%' }),
  wrap: () => tweenTo('#line', { trace: { start: 0.9, end: 1.3, wrap: true } }),
  from: () => tweenFrom('#line', { trace: 0 })
}
document.querySelectorAll('[data-t]').forEach(b => b.addEventListener('click', run[b.dataset.t]))
```

### Values

| value | means |
|---|---|
| `0.6` | A number is the end, as a fraction of the length. The start is 0. |
| `'40px'`, `'60%'` | One string value is the end, in px or %. |
| `'20% 80%'`, `'10px 90px'` | Two string values are start and end. |
| `'20% 80% nowrap'`, `'0 100% live'` | Words `nowrap` and `live` set the flags below. |
| `{ start, end, wrap, live }` | The object form. `start` and `end` are fractions or strings. |
| `[from, to]` | An array is keyframes, as everywhere: `[0, 1]` draws the whole stroke. |

### Options of the object form

| option | type | default | what it does |
|---|---|---|---|
| `start` | `number \| string` | `0` | Where the drawn part starts. |
| `end` | `number \| string` | `1` | Where it ends. If `start > end` they are swapped. |
| `wrap` | `boolean` | `true` | What passes the end shows again from the start. `false` cuts it. |
| `live` | `boolean` | `false` | Measure the length on every frame, for a shape whose size changes while it draws. |

How it behaves:

- It reads the dash that is there now, so `tweenFrom`, `tweenTo` and interruptions start from the visible state.
- A stroke with no dash counts as fully drawn.
- With `vector-effect: non-scaling-stroke` the length is measured in screen pixels and `live` is turned on by itself.
- `kill(el)` or a revert puts the original `stroke-dasharray` and `stroke-dashoffset` back.

## morph

`morph` changes a `path`'s `d` into another shape. The target can be a `d` string, a selector or an element (`path`, `rect`, `circle`, `ellipse`, `line`, `polyline`, `polygon`).

```js
import { tweenTo } from 'mugitu'
import 'mugitu/svg'

tweenTo('#blob', { morph: '#star', duration: 1, easing: 'inOut3' })
```

```html demo
<svg viewBox="0 0 100 100" width="180" height="180"><path id="blob" d="M50 10 C72 10 90 28 90 50 C90 72 72 90 50 90 C28 90 10 72 10 50 C10 28 28 10 50 10 Z" fill="#fff447"/><path id="star" d="M50 5 L61 39 L97 39 L68 61 L79 95 L50 74 L21 95 L32 61 L3 39 L39 39 Z" fill="none"/></svg>
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/svg'

tweenTo('#blob', { morph: '#star', duration: 1, easing: 'inOut3', repeat: -1, yoyo: true, repeatDelay: 0.4 })
```

Both shapes are turned into cubic curves. Their subpaths are paired, each pair gets the same number of points, and the start point is chosen so the points travel the least. At the end the path holds the target's exact `d`.

Pass an object for more control:

```js
import { tweenTo } from 'mugitu'
import 'mugitu/svg'

tweenTo('#blob', {
  morph: { to: '#star', mode: 'rotational', pivot: '50% 50%', startPoint: 'auto', pair: 'size' },
  duration: 1.2
})
```

```html demo
<svg viewBox="0 0 100 100" width="180" height="180"><path id="blob" d="M50 10 C72 10 90 28 90 50 C90 72 72 90 50 90 C28 90 10 72 10 50 C10 28 28 10 50 10 Z" fill="#fff447"/><path id="star" d="M50 5 L61 39 L97 39 L68 61 L79 95 L50 74 L21 95 L32 61 L3 39 L39 39 Z" fill="none"/></svg>
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/svg'

tweenTo('#blob', {
  morph: { to: '#star', mode: 'rotational', pivot: '50% 50%', startPoint: 'auto', pair: 'size' },
  duration: 1.2,
  repeat: -1,
  yoyo: true,
  repeatDelay: 0.4
})
```

| option | type | default | what it does |
|---|---|---|---|
| `to` | `string \| Element` | required | The target shape: a `d` string, a selector or an element. |
| `mode` | `'linear' \| 'rotational'` | `'linear'` | `'linear'` moves each point in a straight line. `'rotational'` turns each point around a pivot (polar coordinates), which keeps shapes from collapsing when they spin. |
| `pivot` | `string \| { from, to }` | `'50% 50%'` | With `'rotational'`: the point each shape turns about, in % of its box. An object gives one pivot for each shape. |
| `handles` | `'angle' \| 'linear'` | `'angle'` | With `'rotational'`: `'angle'` turns each curve handle around its own point; `'linear'` turns it around the pivot like a point. |
| `startPoint` | `'auto' \| 'reverse' \| number \| { [subpath]: number }` | `'auto'` | Where the target starts. `'auto'` tries every start point, and also the reverse direction when the shape has no fill. A number picks a point; a negative number also reverses. An object sets it per subpath: `{ 0: 3, 2: -1 }`. |
| `pair` | `'size' \| 'position' \| 'complexity'` | `'size'` | How subpaths are paired: biggest with biggest, nearest with nearest, or most points with most points. |
| `decimals` | `number` | `2` | Decimals written in `d` on each frame. |
| `even` | `boolean \| number \| { points?, keepCorners?, curviness? }` | none | Resample both shapes with evenly spaced points (a point every 4 px of the longer one, or `points` of them). Needs `import 'mugitu/svg-even'`. |
| `updatePath` | `boolean` | `true` | `false` leaves `d` alone. Draw the points yourself in `on.frame`. |
| `on` | `{ frame?(path, el) }` | none | Called on every frame with the current points as a raw path. |

`tweenFrom` with `morph` goes from the given shape to the element's own shape. `kill(el)` puts the original `d` back.

### even

```js
import { tweenTo } from 'mugitu'
import 'mugitu/svg'
import 'mugitu/svg-even'

tweenTo('#wave', { morph: { to: '#zigzag', even: { points: 60, keepCorners: true, curviness: 1 } } })
```

```html demo
<svg viewBox="0 0 400 120" width="400"><path id="wave" d="M10 60 C 60 0, 110 120, 160 60 S 260 0, 310 60 S 360 120, 390 60" /><path id="zigzag" d="M10 60 L 60 20 L 110 100 L 160 20 L 210 100 L 260 20 L 310 100 L 390 60" style="display:none" /></svg>
```

```css demo
path { fill: none; stroke: #fff447; stroke-width: 6; stroke-linejoin: round }
svg { max-width: 100% }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/svg'
import 'mugitu/svg-even'

tweenTo('#wave', { morph: { to: '#zigzag', even: { points: 60, keepCorners: true, curviness: 1 } }, duration: 1, repeat: -1, yoyo: true })
```

| option | type | default | what it does |
|---|---|---|---|
| `points` | `number` | 1 per 4 px | How many segments each shape gets. `even: 60` is the same as `{ points: 60 }`. |
| `keepCorners` | `boolean` | `false` | Move the nearest point onto every corner sharper than 30°, so corners stay sharp. |
| `curviness` | `number` | `1` | Handle length. `0` makes straight segments. |

Without the import, `even` throws an error that tells you what to import.

## Events

`morph` takes `on: { frame(path, el) }`. `path` is the current shape as a raw path: one flat array per subpath, `[x0, y0, c1x, c1y, c2x, c2y, x, y, …]`. With `updatePath: false` you can draw it on a canvas:

```js
import { tweenTo } from 'mugitu'
import { svg } from 'mugitu/svg'

const ctx = canvas.getContext('2d')
tweenTo('#shape', {
  morph: {
    to: '#target',
    updatePath: false,
    on: {
      frame: path => {
        if (!ctx) return
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.fill(new Path2D(svg.stringify(path)))
      }
    }
  },
  duration: 1
})
```

## Functions

| function | returns | what it does |
|---|---|---|
| `svg.length(el)` | `number` | The stroke length of a shape, the same one `trace` uses. |
| `svg.traced(el)` | `{ start, end }` | What is drawn now, in px along the stroke. |
| `svg.toPath(el, { replace? })` | `SVGPathElement` | A `path` that looks like the shape: every attribute but the geometry is copied. Replaces the shape unless `replace: false`. A `path` comes back as it is. |
| `svg.match(a, b, options?)` | `[RawPath, RawPath]` | Two shapes with the same subpaths and points, ready to blend. Takes `pair`, `startPoint` and `even`. Its `startPoint` property tells you which start it chose. |
| `svg.parse(d)` | `RawPath` | A `d` string as cubic curves. Arcs, quadratics and lines included. |
| `svg.stringify(path, decimals?)` | `string` | A raw path as a `d` string. `decimals` defaults to 3. |
| `svg.defaults(vars)` | `void` | Change the defaults of `mode`, `pair`, `decimals` and `handles` for every morph. |
| `svg.pointAt(path, p, { angle? })` | `{ x, y, angle? }` | The point at fraction `p` of the length. `angle` adds the tangent, in degrees. |
| `svg.measure(path)` | `{ total, segs }` | The length, and per subpath the running length at the end of each segment. |
| `svg.slice(path, start, end)` | `string` | The part between two fractions of the length, as a `d` string. |
| `svg.alignMatrix(from, to, { pivot? })` | `DOMMatrix` | The transform that lays `from` on `to`: same scale and turn, `from`'s pivot on `to`'s. `pivot` is in fractions of each box, `{ x: 0, y: 0 }` by default. |

`path` in `pointAt`, `measure` and `slice` can be a `d` string, a selector or an element.

```js
import { svg } from 'mugitu/svg'

const len = svg.length(route)
const mid = svg.pointAt('#route', 0.5, { angle: true })
const firstHalf = svg.slice('#route', 0, 0.5)
console.log(len, mid.x, mid.y, mid.angle, firstHalf)
```

## Recipes

**Draw a line as the page scrolls.** Combine with [scroll](/docs/scroll):

```js
import { tweenFromTo } from 'mugitu'
import 'mugitu/svg'
import 'mugitu/scroll'

tweenFromTo('#timeline path', { trace: [0, 1], easing: 'linear', scroll: { el: '#timeline', attached: true } })
```

**A dash that runs along a closed shape.**

```js
import { tweenFromTo } from 'mugitu'
import 'mugitu/svg'

tweenFromTo('#ring', { trace: [{ start: 0, end: 0.1 }, { start: 1, end: 1.1 }], easing: 'linear', duration: 2, repeat: -1 })
```

```html demo
<svg viewBox="0 0 100 100" width="180"><circle cx="50" cy="50" r="40" class="track"/><circle id="ring" cx="50" cy="50" r="40"/></svg>
```

```css demo
circle { fill: none; stroke-width: 8; stroke-linecap: round }
.track { stroke: #2b2a24 }
#ring { stroke: #fff447 }
```

```js demo
import { tweenFromTo } from 'mugitu'
import 'mugitu/svg'

tweenFromTo('#ring', { trace: [{ start: 0, end: 0.1 }, { start: 1, end: 1.1 }], easing: 'linear', duration: 2, repeat: -1 })
```

**Reuse a match.** Pairing shapes costs the most at the start. Match once and keep the result:

```js
import { tweenTo } from 'mugitu'
import { svg } from 'mugitu/svg'

const [a, b] = svg.match('#cat', '#dog')
tweenTo('#cat', { morph: svg.stringify(b), duration: 1 })
console.log(svg.stringify(a))
```

**Turn a circle into a path you can morph.**

```js
import { tweenTo } from 'mugitu'
import { svg } from 'mugitu/svg'

const p = svg.toPath(circle)
tweenTo(p, { morph: '#heart' })
```

See it in a real layout → [follow the delivery](/examples/scroll/path/).

## Not supported

| feature | why | use instead |
|---|---|---|
| Precompiling a morph | it only saves the pairing work at the start | `svg.match(a, b)` once and reuse the result |
| Logging the chosen start point | printing to the console is not an API | `svg.match()` returns `startPoint`; read it and pass it as `startPoint` |
| Filter hooks on the path or its points before the morph | few people use them, and a fixed hook would block better pairing later | change the `d` string before you pass it |
| Internal morph steps as public functions (equalize segments, smooth, total size) | exposing them would freeze them forever | `svg.match()` and `even` |
| A numeric threshold for pairing | the default works | `pair: 'position'` when pairing goes wrong |
| Keeping the smoothed points at the end | one behavior: the end is the target's exact shape | none needed |
| Morphing the shape of a plain object | not useful enough | `on.frame(path)` to draw on a canvas or in WebGL |
| Fixes for old Edge and Internet Explorer | those browsers are gone | none needed |

## See also

- [/docs/path](/docs/path): move an element along a path.
- [/docs/tween](/docs/tween): `tweenTo`, `tweenFrom`, `tweenFromTo` and `lag`.
- [/docs/scroll](/docs/scroll): drive a trace with the scroll.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing): pick a curve.
