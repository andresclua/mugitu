---
title: Introducing mugitu
description: A small animation library for the web where you only pay for what you import.
date: 2026-12-09
---

Most pages animate a handful of things: a headline that rises, cards that fade in on scroll, a button that springs back. Yet the animation code shipped to do it is often far bigger than the animations themselves.

mugitu starts from the other end. The core, with tweens, sequences, easing and colors, is 10 kB gzipped. Everything else is its own import:

```js
import { tweenFrom } from 'mugitu'
import 'mugitu/scroll'

tweenFrom('.card', { y: 40, autoAlpha: 0, lag: 0.1, scroll: { el: '.cards' } })
```

That page pays for the core and 3.4 kB of scroll. It never downloads text splitting, drag or physics, because it never imports them.

## What is in the box

- **Scroll:** scrubbing, pinning, snapping and batches.
- **Text:** split into lines, words and characters, type it in, scramble it.
- **Shapes and motion:** draw strokes, morph shapes, move along a path.
- **Interaction:** drag with inertia, one stream for wheel, touch and pointer, and a small physics world.
- **No JavaScript at all:** `mugitu/auto` reads `data-` attributes for scroll reveals and physics.

It is safe on the server, typed, and works in plain HTML, any bundler, React, Vue and Angular. Every size on the site is measured on each build.

## Where to start

Read [getting started](/docs/getting-started), keep the [cheatsheet](/cheatsheet/) open, and copy from the [examples](/examples/). If something breaks or feels missing, tell us on [Discord](https://discord.gg/Zjr6KRKGGF) or open an issue on [GitHub](https://github.com/andresclua/mugitu/issues).
