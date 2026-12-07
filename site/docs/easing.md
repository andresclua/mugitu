---
title: Easing
description: Every easing curve in mugitu: named curves, cubic-bezier arrays, your own functions, and the spring, back, elastic and steps factories.
group: Core
order: 3
import: import { spring, back, elastic, steps } from 'mugitu'
size: 9.99 kB gz (core)
---

## Overview

An easing curve maps the time of an animation (0 to 1) to its progress (usually 0 to 1, sometimes past it). It decides whether a move starts fast, ends soft, overshoots or bounces. The default is `'out2'`.

Try every curve and build your own in the [easing editor](/tools/easing).

```js
import { tweenTo, spring } from 'mugitu'

tweenTo('.box', { x: 200, easing: 'out3' })
tweenTo('.box', { x: 200, easing: [0.2, 0.8, 0.2, 1] })
tweenTo('.box', { x: 200, easing: spring({ stiffness: 200, damping: 12 }) })
```

## Where it is used

| option | where |
|---|---|
| `easing` | [tweens](/docs/tween) and the tweens of a [sequence](/docs/sequence) |
| `easingEach` | the curve between two keyframes |
| `easing` in `follow(target, prop, { easing })` | the follower of the [control helpers](/docs/tween#control-helpers) |
| `easing` in scroll `snap` | the snap move of [scroll](/docs/scroll) |

## Four ways to give a curve

| form | example | what it is |
|---|---|---|
| a name | `'inOut2'` | one of the named curves below |
| `'linear'` | `'linear'` | no easing |
| a cubic-bezier | `[0.2, 0.8, 0.2, 1]` | the same four numbers as CSS `cubic-bezier()` |
| a function | `t => t * t` | takes 0 to 1, returns the progress |

An unknown name throws `Unknown easing: <name>`. With TypeScript, an unknown name is a type error.

## Named curves

A name is a direction plus a shape: `in`, `out` or `inOut`, then a number or a shape name.

| direction | meaning |
|---|---|
| `in` | starts slow, ends fast |
| `out` | starts fast, ends slow |
| `inOut` | slow at both ends |

| shape | names | what it does |
|---|---|---|
| power 1 | `in1`, `out1`, `inOut1` | gentle (`t²`) |
| power 2 | `in2`, `out2`, `inOut2` | the default strength (`t³`) |
| power 3 | `in3`, `out3`, `inOut3` | stronger (`t⁴`) |
| power 4 | `in4`, `out4`, `inOut4` | strong (`t⁵`) |
| power 5 | `in5`, `out5`, `inOut5` | very strong (`t⁶`) |
| `Sine` | `inSine`, `outSine`, `inOutSine` | softer than power 1 |
| `Expo` | `inExpo`, `outExpo`, `inOutExpo` | very sharp |
| `Circ` | `inCirc`, `outCirc`, `inOutCirc` | a quarter circle |
| `Back` | `inBack`, `outBack`, `inOutBack` | goes a little past the end, then back |
| `Elastic` | `inElastic`, `outElastic`, `inOutElastic` | springs around the end |
| `Bounce` | `inBounce`, `outBounce`, `inOutBounce` | bounces like a ball |

The `out` form of a shape is the `in` form flipped; `inOut` is `in` for the first half and `out` for the second.

## Factories

Factories make curves with your own settings. They return a function, so you pass the result to `easing`.

| factory | defaults | what it makes |
|---|---|---|
| `spring({ stiffness, damping, mass, velocity })` | `100`, `10`, `1`, `0` | a physical spring. Sets the duration too |
| `back(overshoot)` | `1.70158` | an `out` curve that goes past the end by `overshoot` |
| `elastic(amplitude, period)` | `1`, `0.3` | an `out` curve that oscillates around the end. `amplitude` below 1 counts as 1 |
| `steps(n)` | none | jumps in `n` equal steps, no motion between them |

### spring

`spring` simulates a mass on a spring. The tween's duration becomes the time the spring needs to settle (to within 0.001 of the end, between 0.05 s and 10 s), unless you set `duration` yourself or a sequence's `defaults` sets one. The settle time is also on the curve as `.duration`.

| option | type | default | what it does |
|---|---|---|---|
| `stiffness` | number | `100` | how hard the spring pulls. Higher is faster |
| `damping` | number | `10` | how fast it calms down. Lower bounces more |
| `mass` | number | `1` | how heavy the object is. Higher is slower |
| `velocity` | number | `0` | starting speed |

```js
const wobbly = spring({ stiffness: 180, damping: 8 })
console.log(wobbly.duration) // seconds it takes to settle

tweenTo('.card', { y: 0, easing: wobbly })                // duration from the spring
tweenTo('.card', { y: 0, easing: wobbly, duration: 0.4 }) // your duration, the spring's shape
```

### back, elastic and steps

```js
import { tweenTo, back, elastic, steps } from 'mugitu'

tweenTo('.badge', { scale: 1, easing: back(3) })
tweenTo('.bell', { rotate: 0, easing: elastic(1.2, 0.4), duration: 1.5 })
tweenTo('.sprite', { backgroundPositionX: '-800px', easing: steps(8), duration: 0.8 })
```

## Recipes

An `in` version of a factory curve: flip it.

```js
const outBack = back(2.5)

tweenTo('.panel', { x: -300, easing: t => 1 - outBack(1 - t) })
```

A different curve per keyframe step, with `easingEach`:

```js
tweenTo('.ball', { y: [0, -150, 0], easing: 'linear', easingEach: 'inOut2', duration: 1 })
```

A CSS curve copied from devtools:

```js
// cubic-bezier(0.65, 0, 0.35, 1)
tweenTo('.box', { x: 200, easing: [0.65, 0, 0.35, 1] })
```

## Not supported

| feature | why | use instead |
|---|---|---|
| Curves drawn from an SVG path | not in v1 | a cubic-bezier array, or your own function |
| Rough, slow-motion, wiggle and custom bounce curves | not in v1 | your own function `t => …`, or `elastic()` and `'outBounce'` |

## See also

- [Easing editor](/tools/easing): see and compare every curve
- [Tween](/docs/tween): the `easing` and `easingEach` options
- [Sequence](/docs/sequence): `defaults: { easing }` for every child
