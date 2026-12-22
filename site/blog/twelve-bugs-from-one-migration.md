---
title: Twelve bugs found migrating a real project to mugitu, fixed
description: A developer moved a real app onto mugitu and sent back twelve places where it didn't behave like the reference. Six of the sharper ones, and what changed.
date: 2026-12-21
---

Docs and examples catch the bugs you think to test for. A real codebase catches the rest. For 0.0.6, a developer named Diego migrated a real project onto mugitu and reported twelve things that didn't match what years of animating on the web had taught him to expect — each one small, each the kind of thing that only shows up once actual markup and actual timing are involved. All twelve are fixed, each with a test that reproduces its exact repro. Here are six of them.

### A percent string meant the element's own size, not pixels

```js
import { set } from 'mugitu'
set('.box', { y: '100%' })
```

`y: '100%'` reads as "move down by my own height", the way `transform: translateY(100%)` does in plain CSS. mugitu was reading it as a literal percent and baking it into the wrong pixel value.

```html demo
<div class="box"></div>
```

```css demo
.box { width: 60px; height: 60px }
```

```js demo
import { tweenTo } from 'mugitu'
tweenTo('.box', { y: '100%', duration: 0.6, easing: 'out3' })
```

### clearProps: "transform" left a stale value behind

Clearing the whole `transform` property is supposed to mean "forget everything I animated" — `x`, `y`, `rotate`, `scale`, all of it. It was only clearing the literal `style.transform` string, so the next tween that touched `y` alone picked the old `x` back up out of mugitu's own cache.

```js
tweenTo(el, { x: 100, duration: 0.1, clearProps: 'transform' })
// later
tweenTo(el, { y: 50, duration: 0.1 }) // the old x=100 came back with it
```

### Going backward after invalidate() could write the wrong tween's value

A sequence with three overlapping children, each writing the same custom property, scrubbed backward after one of them was invalidated — and for an instant, a child that should have stayed idle wrote its value over an active sibling's. A one-frame glitch, visible only mid-scrub: exactly the kind of thing a project with a real scrubbing timeline hits, and a unit test, by construction, almost never does.

### tweenFrom kept the element's current transformOrigin, not its own

```js
tweenFrom(el, { scale: 0.5, transformOrigin: 'left top', duration: 0.5 })
```

The `transformOrigin` passed to `tweenFrom` is meant to apply from the tween's very first frame. It was being set after the element's starting values were already read, so that first frame still used whatever origin the element already had.

### A direct DOM write inside onComplete lost to a frame already queued

```js
tweenFromTo(el, { '--p': [0, 1], duration: 0.2,
  onComplete: () => el.style.removeProperty('--p') })
```

`onComplete` ran, called `removeProperty`, and the frame's own already-computed value for that same property wrote right back over it a moment later — the callback's change never stuck. Order-of-operations bugs like this are the hardest to see in isolation, because each half works fine on its own.

### add(undefined) threw instead of doing nothing

```js
sequence().add(someCondition && tween) // someCondition false → add(false)
```

A common pattern — adding something to a sequence only when a condition holds — threw instead of quietly skipping it, because `add` assumed its argument was always a real child. `add(undefined)`, `add(null)` and `add(false)` are now no-ops.

The other six — a sequence's last tween landing a float hair short of its own end, `defaults.immediateRender` not reaching a sequence's `tweenFrom` children, `clearProps` throwing on a transform component that was never animated, a `set()` inside `onStart` not visible to a child tween rendered the same frame, a scroll `friction` freezing mid-drag instead of catching up, and `split(el, 'lines')` hardcoding `text-align: start` — are in the [0.0.6 changelog](/changelog).

If something about mugitu does not match what years of animating on the web taught you to expect, that mismatch is worth reporting. [Join the Discord](https://discord.gg/Zjr6KRKGGF) or open an issue — the next release is better for it.
