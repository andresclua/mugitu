---
title: Sequence
description: Chain tweens on one timeline with sequence(): positions, labels, pauses, nested sequences, playTo and every method.
group: Core
order: 2
import: import { sequence } from 'mugitu'
size: 9.99 kB gz (core)
---

## Overview

A sequence is a timeline. You add tweens, calls and other animations to it, each at a position, and control them all as one animation.

```js
import { sequence } from 'mugitu'

sequence({ defaults: { duration: 0.6 } })
  .tweenFrom('.logo', { scale: 0 })
  .tweenFrom('.nav a', { y: -20, lag: 0.05 }, '-=0.3')
  .tweenTo('.cta', { scale: 1.1 }, '<0.2')
  .label('end')
  .set('.bg', { autoAlpha: 0 }, 'end+=1')
```

Each method returns the sequence, so calls chain. Without a position, a child goes at the end. A sequence starts playing as soon as it is created, unless you pass `paused: true`.

## Options

| option | type | default | what it does |
|---|---|---|---|
| `defaults` | tween options | none | options for every tween added with the sequence's own methods (`tweenTo`, `tweenFrom`, `tweenFromTo`, `set`) |
| `repeat` | number | `0` | extra loops. `-1` repeats forever |
| `repeatDelay` | number | `0` | seconds between loops |
| `yoyo` | boolean | `false` | every other loop plays backwards |
| `paused` | boolean | `false` | create it stopped; call `play()` to start |
| `delay` | number | `0` | seconds before it starts |
| `scroll` | object | none | drive the sequence with the scroll. Needs `import 'mugitu/scroll'`. See [scroll](/docs/scroll) |

The callbacks work as on a tween: `onStart`, `onUpdate`, `onComplete`, `onRepeat`, `onReverseComplete`. Each receives the sequence.

A child's own options win over `defaults`. An easing such as `spring()` in a child sets its duration, unless `defaults` gives one.

## Positions

The last argument of every adding method says where the child starts.

| position | where |
|---|---|
| none | at the end of the sequence |
| `1.5` | at 1.5 s from the start |
| `'+=1'` | 1 s after the end |
| `'-=0.5'` | 0.5 s before the end (overlaps) |
| `'<'` | when the previous child starts |
| `'>'` | when the previous child ends |
| `'<0.2'`, `'>-0.1'` | the same, shifted by seconds |
| `'intro'` | at the label `intro`. A label that does not exist is created at the end |
| `'intro+=1'`, `'intro-=1'` | shifted from the label |

"The end" is where the last child finishes. A child's own `delay` is added to its position.

```js
sequence()
  .tweenTo('.a', { x: 100, duration: 1 })        // 0 → 1
  .tweenTo('.b', { x: 100, duration: 1 }, '<')   // 0 → 1, with .a
  .tweenTo('.c', { x: 100, duration: 1 }, '>0.5') // 1.5 → 2.5
  .tweenTo('.d', { x: 100, duration: 1 }, 0.25)  // 0.25 → 1.25
```

## Adding children

| method | what it does |
|---|---|
| `tweenTo(targets, vars, position)` | adds a [tween](/docs/tween) to the given values |
| `tweenFrom(targets, vars, position)` | adds a tween from the given values. Its start values are applied when it is added |
| `tweenFromTo(targets, vars, position)` | adds a tween with `[from, to]` arrays |
| `set(targets, vars, position)` | writes the values when the playhead reaches the position (not when added) |
| `call(fn, position)` | calls `fn` when the playhead crosses the position, in either direction |
| `add(child, position)` | adds a tween, another sequence, or a function (same as `call`) |

Children of a sequence never overwrite each other, even when they animate the same property.

```js
const intro = sequence().tweenFrom('.title', { y: 40 }).tweenFrom('.text', { autoAlpha: 0 })
const outro = sequence().tweenTo('.title', { y: -40, autoAlpha: 0 })

sequence()
  .add(intro)
  .call(() => console.log('halfway'))
  .add(outro, '+=1')
```

## Labels and pauses

| method or property | what it does |
|---|---|
| `label(name, position)` | names a point in time |
| `removeLabel(name)` | removes a label |
| `labels` | every label and its time, `{ [name]: seconds }` |
| `currentLabel` | the last label at or before the playhead, or `undefined` |
| `nextLabel()` | the name of the next label after the playhead |
| `prevLabel()` | the name of the label before the current one |
| `addPause(position)` | the playhead stops there, on every loop. Without a position, at the end |
| `removePause(position)` | removes a pause |

## Playing to a point

`playTo(to, { from })` plays until the given label or time and stops there. It plays backwards when the point is behind the playhead. With `from`, it first jumps to that point.

```js
const slides = sequence({ paused: true })
  .label('one')
  .tweenTo('.slide', { xPercent: -100 })
  .label('two')
  .tweenTo('.slide', { xPercent: -200 })
  .label('three')

const next = () => { const l = slides.nextLabel(); if (l) slides.playTo(l) }
const prev = () => { const l = slides.prevLabel(); if (l) slides.playTo(l) }
```

`seek()` on a sequence also takes a label: `slides.seek('two')`.

## Editing

| method or property | what it does |
|---|---|
| `remove(child)` | removes a child (or, with a string, a label) |
| `clear()` | removes every child, label and pause |
| `children` | the children, sorted by start time |

## Control

A sequence has every method and property of a tween: `play()`, `pause()`, `resume()`, `reverse()`, `restart()`, `seek()`, `kill()`, `revert()`, `invalidate()`, `isActive()`, `progress`, `time`, `timeScale`, `duration`, `totalDuration` and the rest. See [the returned animation](/docs/tween#the-returned-animation). It is also a promise:

```js
const s = sequence().tweenFrom('.card', { y: 30, lag: 0.1 })
s.then(() => console.log('all cards in'))
```

Children render in the direction of play: forwards first to last, backwards last to first. A child that has not been reached yet reads its start values when it begins, not when it is added (except `tweenFrom` and `tweenFromTo`, which apply their start values at once).

## Recipes

A menu that opens and closes with the same sequence:

```js
const menu = sequence({ paused: true, defaults: { duration: 0.3, easing: 'out3' } })
  .tweenTo('.menu', { autoAlpha: 1 })
  .tweenFrom('.menu li', { x: -20, lag: 0.04 }, '<0.1')

let open = false
document.querySelector('.menu-button')?.addEventListener('click', () => {
  open = !open
  open ? menu.play() : menu.reverse()
})
```

A loop with a rest between rounds:

```js
sequence({ repeat: -1, repeatDelay: 1, yoyo: true })
  .tweenTo('.dot', { y: -30, lag: 0.1, easing: 'inOut2' })
```

## Not supported

| feature | why | use instead |
|---|---|---|
| Moving children automatically when you change them while it plays | confusing behavior, rarely needed | `clear()` and add the children again |
| Removing finished children automatically | it only saves memory in a global timeline, and mugitu has none | `remove(child)` when you are done with it |

## See also

- [Tween](/docs/tween): the options every child accepts
- [Scroll](/docs/scroll): scrub a sequence with the scroll
- [Easing](/docs/easing) and the [easing editor](/tools/easing)
- [Getting started](/docs/getting-started): scope and cleanup
