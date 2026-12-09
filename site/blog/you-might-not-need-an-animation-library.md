---
title: You might not need an animation library
description: What CSS and the browser already do well, and the point where a library starts to earn its kB.
date: 2026-10-15
---

An animation library that tells you not to use an animation library. Yes. The cheapest kB is the one you never ship, and the browser does more than it used to.

## What the platform already does

- **Hover, focus and state changes.** A CSS `transition` on `transform` and `opacity` is all you need. It is smooth, it runs off the main thread where it can, and it costs zero bytes of JavaScript.
- **Loops and entrances.** `@keyframes` handle spinners, pulses and one-shot entrances well.
- **Scroll-driven effects.** `animation-timeline: view()` and `scroll()` tie a CSS animation to scroll progress, with no script at all. Support is good in Chromium and Safari; check [caniuse](https://caniuse.com/css-scroll-timeline) for the rest.
- **Page and state changes.** The View Transitions API cross-fades and morphs between two states of a page, or between two pages.
- **Simple scripted motion.** `element.animate()` (the Web Animations API) gives you keyframes, durations, easing and promises from JavaScript.
- **Reduced motion.** `@media (prefers-reduced-motion: reduce)` lets you turn it all down in one place. More in [Reduced motion without turning motion off](/blog/reduced-motion-without-turning-motion-off).

If that list covers your page, use it. Really.

## Where a library earns its keep

Things get harder when motion has to be *coordinated*:

- **[Sequences](/docs/sequence).** Ten elements, overlapping, with offsets, that you can pause, reverse and scrub. Chaining CSS delays gets brittle fast.
- **[Scroll](/docs/scroll) with logic.** [Pinning](/docs/pin) a section, snapping, firing callbacks when a zone enters or leaves, batching many elements.
- **Values CSS cannot animate.** Numbers in text, SVG path shapes, canvas or WebGL uniforms, plain JavaScript objects.
- **[Text](/docs/split).** Splitting into lines, words and letters that survive a resize, and stay readable to screen readers.
- **Input.** [Drag](/docs/drag) with bounds and inertia, throw and catch, [physics](/docs/physics).
- **Interruptions.** Starting a new animation from wherever the last one is, without a jump.

That is the line we drew for mugitu. The core covers sequences and values. Everything in the second list beyond that is a separate import, so you only pay for the parts CSS cannot do for you.

## A rule of thumb

Start with CSS. Reach for a library the first time you catch yourself computing delays by hand, or syncing two animations with `setTimeout`. That is the moment it pays for itself. When it does, start with [getting started](/docs/getting-started) and the [examples](/examples/).
