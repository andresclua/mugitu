---
title: Reduced motion without turning motion off
description: "Reduce motion" does not mean "no motion". How to give those users a calmer page, and how to switch it live.
date: 2026-12-09
---

Every major operating system has a setting to reduce motion, and browsers pass it on as `prefers-reduced-motion`. People turn it on for many reasons: vestibular disorders, migraines, attention, or simply taste.

The easy answer is to switch every animation off. It works, but it often throws away things that help: a fade that shows what just changed, a highlight that tells you where to look. What hurts is large movement, zooming, spinning and parallax. A short fade rarely does.

## Two versions of the same animation

mugitu does not check the setting for you. You decide, with [`responsive`](/docs/getting-started#change-with-the-screen-responsive) from the core. It runs a function while a media query matches, and cleans up when it stops matching:

```js
import { responsive, tweenFrom } from 'mugitu'

responsive({
  conditions: {
    reduce: '(prefers-reduced-motion: reduce)',
    full: '(prefers-reduced-motion: no-preference)'
  }
}, c => {
  if (c.reduce) tweenFrom('.panel', { autoAlpha: 0, duration: 0.3 })
  else tweenFrom('.panel', { x: -80, rotate: -4, autoAlpha: 0, duration: 0.8, easing: 'outBack' })
})
```

Both versions say "this panel just arrived". One slides and tips in with a bounce, the other just appears softly.

If the user flips the setting while the page is open, `responsive` reverts what it made and runs again with the new answer. Inline styles go back to how they were, so nothing is left half-animated.

## What to calm down, what to keep

- **Keep:** short fades, color changes, small highlights, progress that shows something is loading.
- **Calm down:** slides and scales into a fade. Long durations into short ones.
- **Remove:** parallax, scroll-linked zooms, spinning, physics scenes, anything that moves a lot of the screen at once.

For scroll reveals, the reduced version can still fade in. For a [pinned section](/docs/pin), let it scroll normally. For a [physics world](/blog/physics-with-no-javascript), skip it: put the content in its resting place.

## Check it

On macOS the setting is in Accessibility › Display › Reduce motion, and on Windows in Accessibility › Visual effects › Animation effects. In Chrome DevTools you can emulate it from the Rendering panel, without touching your system.

The [accessibility guide](/docs/accessibility#reduced-motion) has a demo with both branches side by side, plus what mugitu does for screen readers in [split](/docs/split) and [text](/docs/text), and keyboard notes for [drag](/docs/drag).

And if the page only needs a couple of transitions, remember that CSS handles this media query too. See [You might not need an animation library](/blog/you-might-not-need-an-animation-library).
