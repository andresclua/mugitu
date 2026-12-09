---
title: Physics with no JavaScript
description: Falling letters, a shelf, a ball you can throw and a button that puts it all back, written only in HTML attributes.
date: 2026-12-08
---

The physics footer on this site, the one where the letters of mugitu fall and you can throw them, is a few lines of JavaScript. But it does not have to be. With [`mugitu/auto`](/docs/auto), the same kind of scene is plain HTML.

## One script tag

```html
<script src="https://unpkg.com/mugitu/dist/mugitu-auto.iife.js" defer></script>
```

That file carries the core, [split](/docs/split), [scroll](/docs/scroll), [physics](/docs/physics) and auto. If you use a bundler, `import 'mugitu/auto'` does the same.

## A world is an element

Mark a section as the world. Its box becomes the walls:

```html
<section class="stage" data-world="bounce: 0.35">
  <h1 data-bodies="chars" data-drop="enter" data-grab>Layout is the world.</h1>
</section>
```

- `data-bodies="chars"` splits the heading into letters, and each letter becomes a body. Screen readers still read the whole heading: split keeps the text in `aria-label`.
- `data-drop="enter"` waits until the section scrolls into view, then lets them fall.
- `data-grab` lets the pointer pick the letters up and throw them.

The stage needs `position: relative`, a height and `overflow: hidden`. That is the only CSS physics asks for.

## Things to land on, and buttons

```html
<section class="stage" data-world="bounce: 0.35">
  <h1 data-bodies="chars" data-drop="enter" data-grab>Layout is the world.</h1>
  <p class="shelf" data-static></p>
  <div class="ball" data-body data-grab></div>
  <button data-push="target: .ball; y: -1400; spin: 360">Kick</button>
  <button data-home="h1">Rebuild the title</button>
</section>
```

- `data-static` makes a shelf: a body that never moves.
- A round element is a circle. mugitu reads the shape from CSS: a square with `border-radius: 50%` rolls, everything else is a box.
- `data-push` kicks the ball. `data-home` sends the letters back to their place in the heading, so the title can be read again.

Every option is listed in [the auto docs](/docs/auto#a-full-example), with a demo you can play with.

## Be kind to people who asked for less motion

Auto does not check `prefers-reduced-motion` on its own. One line turns the whole scene off:

```js
import { auto } from 'mugitu/auto'

if (matchMedia('(prefers-reduced-motion: reduce)').matches) auto.revert()
```

There is more on that in [Reduced motion without turning motion off](/blog/reduced-motion-without-turning-motion-off).

## When HTML is not enough

Attributes cover drops, throws, pushes and resets. When you want logic, like a score or a level that changes, call [`physics()`](/docs/physics) from JavaScript: it takes the same options. The physics [examples](/examples/) show where that goes: [Knock down the tower](/examples/knock-down-the-tower), [Slingshot](/examples/slingshot) and [Drop it in](/examples/drop-it-in).

And if you need polygons or joints, read [mugitu/physics or Matter.js?](/blog/mugitu-physics-or-matter-js): you can plug a full engine into the page with the bridge.
