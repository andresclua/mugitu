---
title: Tween
description: Animate CSS, transforms, colors, SVG attributes and plain objects with tweenTo, tweenFrom, tweenFromTo and set. Every option and method.
group: Core
order: 1
import: import { tweenTo, tweenFrom, tweenFromTo, set } from 'mugitu'
size: 9.99 kB gz (core)
---

## Overview

A tween moves one or more properties of one or more targets over time. Every tween function takes the targets and one object: reserved keys are options, the rest are properties.

```js
import { tweenTo, tweenFrom } from 'mugitu'

tweenTo('.box', { x: 200, rotate: 90, duration: 1, easing: 'out3' })
tweenFrom('.title', { y: 40, autoAlpha: 0 })
```

Here is one running. Press Replay to see it again, and open the HTML and CSS tabs to see the whole page.

```html demo
<div class="box"></div>
<p class="title big">Hello</p>
```

```css demo
.title { margin: 0 }
```

```js demo
import { tweenTo, tweenFrom } from 'mugitu'

tweenTo('.box', { x: 120, rotate: 90, duration: 1, easing: 'out3' })
tweenFrom('.title', { y: 40, autoAlpha: 0 })
```

## Functions

| function | what it does |
|---|---|
| `tweenTo(targets, vars)` | from the current value to the value you give |
| `tweenFrom(targets, vars)` | from the value you give to the current value. The start values are applied at once |
| `tweenFromTo(targets, vars)` | like `tweenTo`, but the first value of each array is applied at once. Write each property as `[from, to]` |
| `set(targets, vars)` | writes the values now, with no animation |
| `defaults(vars)` | changes the default options of the tweens created after it, and returns the new defaults |

```js
tweenFromTo('.bar', { scaleX: [0, 1], autoAlpha: [0, 1] })
set('.item', { y: -40, autoAlpha: 0 })
defaults({ duration: 0.8, easing: 'out3' })
```

## Targets

| target | example |
|---|---|
| a CSS selector | `'.box'` (every match) |
| an element | `document.querySelector('.box')` |
| a list | a `NodeList`, an array, or nested arrays |
| any object | `{ value: 0 }`, a Three.js mesh, a canvas state |

`null` and `undefined` are ignored. Inside a [scope](/docs/getting-started#clean-up-with-scope) with a `root`, selectors only match inside that root.

On plain objects, the value is assigned directly. Use a dotted key for nested values:

```js
const mesh = { position: { x: 0, y: 0 } }
tweenTo(mesh, { 'position.y': 2, duration: 1 })
```

## Options

| option | type | default | what it does |
|---|---|---|---|
| `duration` | number | `0.5` | length in seconds |
| `delay` | number | `0` | seconds to wait before it starts |
| `easing` | name, function or `[x1, y1, x2, y2]` | `'out2'` | the curve. See [easing](/docs/easing) and the [easing editor](/tools/easing) |
| `easingEach` | same as `easing` | none | the curve between two keyframes |
| `lag` | number, object or function | none | spreads the start of each target. See [lag](#lag) |
| `repeat` | number | `0` | extra loops. `-1` repeats forever |
| `repeatDelay` | number | `0` | seconds between loops |
| `yoyo` | boolean | `false` | every other loop plays backwards |
| `paused` | boolean | `false` | create it stopped; call `play()` to start |
| `immediateRender` | boolean | `true` for `tweenFrom` and `tweenFromTo`, `false` for `tweenTo` | apply the start values when the tween is created |
| `overwrite` | boolean | `true` | a new tween takes the same properties of the same target away from running tweens. See [overwrite](#overwrite) |
| `clearProps` | `'all'`, `true` or a comma list | none | inline styles to remove when the tween completes |
| `modify` | `{ [prop]: (value, target) => value }` | none | change the computed value of a property on every frame |
| `round` | `'x,y'` or `{ x: 5 }` | none | round to whole numbers (string) or snap to a step (object) |
| `keyframes` | `{ '50%': { … }, '100%': { … } }` | none | several properties per step. See [keyframes](#keyframes) |
| `id` | string | none | a name for your own code. mugitu does not read it |
| `data` | any | none | any value for your own code. mugitu does not read it |
| `scroll` | object | none | drive the tween with the scroll. Needs `import 'mugitu/scroll'`. See [scroll](/docs/scroll) |
| `bend`, `relative` | number, boolean | none | number arrays become a curve. Needs `import 'mugitu/path'`. See [path](/docs/path) |

The callbacks are listed under [events](#events).

## Values

| value | example |
|---|---|
| number | `x: 100` (px for lengths, degrees for angles) |
| string with a unit | `width: '50%'`, `x: '10vw'` |
| color | `'#f40'`, `'rgb(255, 68, 0)'`, `'hsl(16, 100%, 50%)'`, `'transparent'`, and 18 names: `red`, `blue`, `white`, `black`, `gray`, `orange`, `yellow`, `green`, `purple`, `pink`, `cyan`, `aqua`, `lime`, `silver`, `maroon`, `teal`, `navy`, `olive` |
| several numbers | `boxShadow: '0px 4px 10px rgba(0, 0, 0, 0.5)'` (same structure at both ends) |
| relative | `'+=50'`, `'-=50'`, `'*=2'` |
| function | `(index, target, targets) => value`, called once per target |
| array | keyframes: `[0, -120, 0]` |
| anything else | text that cannot be mixed changes at the end |

When the start and the end use different units, mugitu converts between px, %, em, rem, vw and vh.

```js
tweenTo('.dot', {
  x: (i) => i * 40,
  backgroundColor: 'hsl(200, 80%, 50%)',
  width: '+=20'
})
```

### DOM properties

| property | what it is |
|---|---|
| `x`, `y`, `z` | translation in px |
| `xPercent`, `yPercent` | translation in % of the element's own size |
| `rotate`, `rotateX`, `rotateY` | degrees |
| `scale`, `scaleX`, `scaleY` | factor |
| `skewX`, `skewY` | degrees |
| `autoAlpha` | `opacity`, plus `visibility: hidden` at 0 |
| `transformOrigin` | the transform origin. Works on SVG elements too |
| `svgOrigin` | an origin in the SVG's own coordinates |
| `'--name'` | a CSS variable |
| any CSS property | camelCase: `backgroundColor`, `borderRadius` |
| SVG attributes | `r`, `cx`, `d`… (attributes the element already has stay attributes) |
| element properties | `scrollTop`, `scrollLeft` |

All transform properties are combined into one `transform`. The element's existing transform (and the CSS `translate`, `rotate` and `scale` properties) is read the first time and kept, not overwritten. While a tween runs, the transform goes 3D so the browser can give it its own layer; at rest it is 2D again.

### Keyframes

An array is a list of values the property passes through, evenly spaced.

```js
tweenTo('.ball', { y: [0, -120, 0], duration: 1 })
tweenTo('.ball', { x: [null, 100, 50] }) // null: start where it is
```

To move several properties together with steps at chosen points, use `keyframes` with percentages. `easingEach` is the curve inside each step; `easing` is applied to the whole tween.

```js
tweenTo('.card', {
  keyframes: { '50%': { y: -40, rotate: 5 }, '100%': { y: 0, rotate: 0 } },
  easingEach: 'inOut2',
  easing: 'linear',
  duration: 1.2
})
```

## lag

`lag` delays each target of the tween a bit more than the one before. `repeat` and `yoyo` apply to the whole group.

| form | what it does |
|---|---|
| `lag: 0.1` | each target starts 0.1 s after the previous one |
| `lag: { … }` | the options below |
| `lag: (index, target, targets) => seconds` | your own delay per target |

| option | type | default | what it does |
|---|---|---|---|
| `each` | number | `0.1` | seconds between two neighbours |
| `total` | number | none | the whole spread in seconds, instead of `each` |
| `from` | `'start'`, `'center'`, `'end'` or an index | `0` | where the spread starts |
| `grid` | `[rows, columns]` | none | treat the targets as a grid and spread by distance |
| `axis` | `'x'` or `'y'` | none | on a grid, use only one axis for the distance |

Without `total`, the spread is `each × (count − 1)`, or `each × max(rows, columns)` on a grid. Each target gets a part of it by its distance from `from`.

```js
tweenFrom('.grid .cell', {
  scale: 0,
  lag: { each: 0.05, from: 'center', grid: [6, 8] }
})
```

## overwrite

A standalone tween is created with `overwrite` on. When it starts, it takes its properties away from other running tweens on the same targets. Those tweens get `onInterrupt`, and a tween left with no properties is killed. Set `overwrite: false` to let both run. Children of a [sequence](/docs/sequence) never overwrite each other.

## The returned animation

Every tween function returns an animation. Sequences have the same methods.

| method | what it does |
|---|---|
| `play()` | plays forwards from where it is |
| `pause()` | stops where it is |
| `resume()` | plays again in the direction it had |
| `reverse()` | plays backwards from where it is |
| `restart()` | goes back to the start and plays |
| `seek(seconds)` | jumps to a time. Callbacks do not fire |
| `kill()` | stops it for good, where it is |
| `revert()` | puts the start values back, then kills it |
| `invalidate()` | forgets the start values; they are read again on the next render |
| `isActive()` | `true` while it is playing |
| `addCleanup(fn)` | runs `fn` when it is killed |

| property | access | what it is |
|---|---|---|
| `progress` | read / write | 0 to 1 inside the current loop |
| `time` | read / write | seconds inside the current loop |
| `totalProgress` | read / write | 0 to 1 over every loop |
| `totalTime` | read / write | seconds over every loop |
| `iteration` | read / write | the current loop, from 0 |
| `timeScale` | read / write | speed. `2` is twice as fast |
| `duration` | read only | one loop, in seconds (with `lag`, includes the spread) |
| `totalDuration` | read only | every loop and `repeatDelay`. `Infinity` with `repeat: -1` |
| `paused` | read only | `true` when paused |
| `reversed` | read only | `true` when playing backwards |

Writing `progress`, `time` and the other read / write properties jumps, like `seek`.

An animation is also a promise that resolves when it completes:

```js
async function intro() {
  await tweenFrom('.logo', { scale: 0 })
  await tweenTo('.logo', { y: -20 })
}
```

## Events

| callback | when |
|---|---|
| `onStart` | the playhead leaves the start |
| `onUpdate` | every frame it renders |
| `onComplete` | it reaches the end |
| `onRepeat` | a new loop begins |
| `onReverseComplete` | it plays backwards back to the start |
| `onInterrupt` | another tween took its properties (overwrite) |

Every callback receives the animation. Jumps (`seek`, writing `progress`) do not fire callbacks.

```js
tweenTo('.box', {
  x: 300,
  onUpdate: anim => console.log(anim.progress),
  onComplete: () => console.log('done')
})
```

## Control helpers

| function | what it does |
|---|---|
| `kill(targets, { complete })` | kills every tween on the targets. With `complete: true` they jump to the end first. Modules such as drag stop too |
| `isAnimating(targets)` | `true` if a tween is playing on any of the targets |
| `wait(seconds, fn)` | calls `fn` after a time. Returns an animation: `kill()` it to cancel, or `await` it |
| `read(target, prop, unit)` | the current value of a property of the first target, converted to `unit` if given |
| `setter(targets, prop, unit)` | a function that writes a value at once, with no tween. For pointer input and canvas |
| `follow(target, prop, { duration, easing })` | a function that eases a property towards each new value. Defaults: `duration: 0.3`, `easing: 'out1'` |
| `adapter({ test, get, set })` | teaches mugitu to read and write a kind of target. Returns a function that removes it |

```js
import { kill, wait, read, setter, follow } from 'mugitu'

kill('.box', { complete: true })
await wait(0.5)
const x = read('.box', 'x', 'px')

const setY = setter('.cursor', 'y', 'px')
const followX = follow('.cursor', 'x', { duration: 0.4 })
window.addEventListener('pointermove', e => { followX(e.clientX); setY(e.clientY) })
```

`follow` reuses one tween while it runs, so calling it on every pointer event is cheap.

An adapter is checked before the DOM and plain objects. The last one added wins.

```js
import { adapter, tweenTo } from 'mugitu'

const store = new Map([['volume', 0]])
const remove = adapter({
  test: t => t === store,
  get: (t, prop) => t.get(prop),
  set: (t, prop, value) => { t.set(prop, value) }
})
tweenTo(store, { volume: 1, duration: 2 })
```

## Module properties

These properties work in any tween once you import their module.

| property | import | page |
|---|---|---|
| `trace`, `morph` | `mugitu/svg` | [svg](/docs/svg) |
| `along` | `mugitu/path` | [path](/docs/path) |
| `write`, `scramble` | `mugitu/text` | [text](/docs/text) |
| `launch` | `mugitu/physics/launch` | [physics](/docs/physics) |

## Recipes

An endless marquee: move `x` for ever, and wrap the value.

```js
import { wrap } from 'mugitu/utils'

tweenTo('.marquee .item', {
  x: '-=500',
  duration: 10,
  easing: 'linear',
  repeat: -1,
  modify: { x: v => wrap(-500, 0, parseFloat(v)) }
})
```

A counter: animate a plain object and show it.

```js
const counter = { value: 0 }
const out = document.querySelector('.count')
tweenTo(counter, {
  value: 1250,
  duration: 2,
  round: 'value',
  onUpdate: () => { if (out) out.textContent = String(counter.value) }
})
```

Hover in and out with one tween:

```js
const hover = tweenTo('.button', { scale: 1.1, duration: 0.2, paused: true })
const btn = document.querySelector('.button')
btn?.addEventListener('pointerenter', () => hover.play())
btn?.addEventListener('pointerleave', () => hover.reverse())
```

## Not supported

| feature | why | use instead |
|---|---|---|
| Named, registered effects | registering animations by name adds a global registry for little gain | a plain function that returns a tween |
| Collecting everything running into one sequence | almost always used to slow the whole page down | `engine.timeScale` (see [engine](/docs/engine)) |
| Callback scope and parameter arrays | they predate arrow functions | closures |
| Deferred ("lazy") first render | the phased engine already separates reads from writes on every frame | nothing: it is always on |
| Turning off inherited defaults per tween | one more option to learn for a rare case | pass the value you want explicitly |

## See also

- [Sequence](/docs/sequence): chain tweens on one timeline
- [Easing](/docs/easing) and the [easing editor](/tools/easing)
- [Scroll](/docs/scroll): drive a tween with the scroll
- [Engine](/docs/engine): the frame loop behind every tween
- [Utils](/docs/utils): `wrap`, `clamp`, `interpolate`…
