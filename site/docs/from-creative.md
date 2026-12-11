---
title: Coming from creative
description: Every helper of @andresclua/creative and what to use in mugitu instead, one line each.
group: Guides
order: 3
import: import { interpolate, damp, ease, pointer } from 'mugitu/utils'
size: 0.10–1.14 kB gz per function, no core needed
---

## Coming from creative

`@andresclua/creative` is retired. Everything it did lives in [`mugitu/utils`](/docs/utils) or in a line of plain JavaScript. Change the import, then the names in this table.

```js
// before
import { lerp, damp, easeOutCubic, createMouseTracker } from '@andresclua/creative'

// after
import { interpolate, damp, ease, pointer } from 'mugitu/utils'
```

## Math

| creative | mugitu | note |
|---|---|---|
| `lerp(a, b, t)` | `interpolate(a, b, t)` | Also blends colors, strings with numbers, arrays and objects. |
| `map(v, inMin, inMax, outMin, outMax)` | `mapRange(inMin, inMax, outMin, outMax, v)` | The value goes last. Leave it out to get a function back. |
| `normalize(v, min, max)` | `normalize(min, max, v)` | The value goes last. |
| `clamp(v, min, max)` | `clamp(min, max, v)` | The value goes last. |
| `wrap(v, min, max)` | `wrap(min, max, v)` | The value goes last. Also wraps an index round an array. |
| `randomInRange(min, max)` | `random(min, max)` | Also takes a step, or an array to pick from. |
| `damp(current, target, lambda, dt)` | `damp(current, target, lambda, dt)` | The same. `dt` in seconds. |
| `distance(x1, y1, x2, y2)` | `Math.hypot(x2 - x1, y2 - y1)` | Plain JavaScript. |
| `degToRad(d)`, `radToDeg(r)` | `d * Math.PI / 180`, `r * 180 / Math.PI` | Plain JavaScript. |
| `smoothstep(e0, e1, x)` | `const t = clamp(0, 1, normalize(e0, e1, x)); t * t * (3 - 2 * t)` | One line with two helpers. |

In mugitu the value you work on always goes last, so `clamp(0, 100)` is a function you can pass around.

## Easing

| creative | mugitu |
|---|---|
| `easeInQuad`, `easeOutQuad`, `easeInOutQuad` | `ease('in1')`, `ease('out1')`, `ease('inOut1')` |
| `easeInCubic`, `easeOutCubic`, `easeInOutCubic` | `ease('in2')`, `ease('out2')`, `ease('inOut2')` |
| `easeInQuart`, `easeOutQuart`, `easeInOutQuart` | `ease('in3')`, `ease('out3')`, `ease('inOut3')` |
| `easeInExpo`, `easeOutExpo` | `ease('inExpo')`, `ease('outExpo')` |
| `spring(t, damping, frequency)` | `spring({ stiffness, damping })` from `mugitu` |

`ease(name)` returns the curve as a function of `t`, for your own loops. In a tween, pass the name: `tweenTo('.box', { x: 200, easing: 'out2' })`. The spring in mugitu is set by stiffness and damping, not frequency, and it sets the tween's duration; see [/docs/easing](/docs/easing). [Curves by hand](/examples/curves-by-hand/) draws a chart on a canvas with four `ease()` curves.

## Pointer

| creative | mugitu |
|---|---|
| `createMouseTracker()` | `pointer()`: `x`, `y`, `vx`, `vy`, `speed`, `angle`, `kill()` |
| `getMousePos(e)` | `e.clientX`, `e.clientY`, or `pointer().x` and `.y` |
| `mouseDistFromElement(e, el)` | `const r = el.getBoundingClientRect(); Math.hypot(p.x - (r.left + r.width / 2), p.y - (r.top + r.height / 2))` |
| `calcWinsize()` | `innerWidth`, `innerHeight` |

`pointer()` velocity is in px/s and drops to 0 once the pointer stops, so a hover effect can calm down on its own. See it live in [Ink cursor](/examples/ink-cursor/) (`pointer` and `damp`) and [Cards that feel the throw](/examples/throw-tilt/) (`vx` turned into a lean).

## Color

| creative | mugitu |
|---|---|
| `lerpColor(a, b, t)` | `interpolate(a, b, t)` |
| `hexToRgb(hex)`, `rgbToHex(...)` | Not needed to blend: `interpolate` reads hex, `rgb()`, `hsl()` and named colors and returns `rgba()`. |

## DOM

| creative | mugitu |
|---|---|
| `isInViewport(el, threshold)` | `onScreen(el, threshold)` |
| `getOffset(el)` | `el.getBoundingClientRect().top + scrollY` (and `.left + scrollX`) |

To react when an element enters the screen, a [scroll zone](/docs/scroll) does it without a check on every frame.
