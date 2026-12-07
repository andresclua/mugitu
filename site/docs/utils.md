---
title: Utils
description: Small pure helpers for motion code - clamp, mapRange, normalize, interpolate, random, snap, wrap, toArray, onScreen and screenPosition.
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

Sizes are each function alone, minified and gzipped.

### clamp, mapRange, normalize

```js
import { clamp, mapRange, normalize } from 'mugitu/utils'

clamp(0, 1, 1.4)                   // 1
mapRange(0, 100, 0, 1, 50)         // 0.5
mapRange(-1, 1, 0, 500)(0)         // 250
normalize(100, 200, 150)           // 0.5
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

### snap and wrap

```js
import { snap, wrap } from 'mugitu/utils'

snap(10, 23)                       // 20
snap([0, 25, 100], 60)             // 25
wrap(0, 360, -10)                  // 350
wrap(['a', 'b', 'c'], 4)           // 'b'
wrap(['a', 'b', 'c'], -1)          // 'c'
```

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

**A different random value for each element.** A function value runs once per target.

```js
import { tweenTo } from 'mugitu'
import { random } from 'mugitu/utils'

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

## Not supported

| feature | why | use instead |
|---|---|---|
| A `pipe` helper to chain functions | `f(g(x))` is just as short | call the functions inside each other |
| Wrapping a function so it keeps the unit | a rare case | add the unit yourself: `v => fn(v) + 'px'` |
| Finding the vendor-prefixed name of a CSS property | current browsers do not need `-webkit-` prefixes | the plain property name |

## See also

- [/docs/tween](/docs/tween): `modify`, function values and keyframes.
- [/docs/drag](/docs/drag): `snap` rules that take these functions.
- [/docs/easing](/docs/easing) and [/tools/easing](/tools/easing): pick a curve.
