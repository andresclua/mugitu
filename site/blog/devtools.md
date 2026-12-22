---
title: A panel over your page for every animation
description: mugitu/devtools lists every animation on the page, scrubs it, shows what it writes and copies it back as code. Dev-only: visitors never download it.
date: 2026-12-22
---

"Is it still running?" "What's it actually doing to that element?" "Why does this one feel off by two frames?" Questions like these used to mean a `console.log` in the right callback. `mugitu/devtools` answers them with a panel instead.

```js
import 'mugitu/devtools'
```

That line is the whole setup. The panel opens as soon as the page is ready, lists every animation that is running — tweens, sequences, scroll zones — and stays out of the way until you press **Alt+Shift+D**.

## What you get

A **Timeline** with every running animation: play it, pause it, step a frame, drag the playhead, loop a stretch of it, slow it to 0.1×. An **Inspector** for one animation at a time: the values it writes, live, its curve drawn out, a slider for its duration and delay — and a button that copies the whole thing back as mugitu code, your tweaks included.

```html demo
<div class="row">
  <div class="box"></div>
  <div class="box pink"></div>
  <div class="box ink"></div>
</div>
<button type="button" id="open">Show / hide devtools</button>
```

```css demo
body { justify-content: flex-start; padding-top: 90px }
```

```js demo
import { sequence } from 'mugitu'
import { devtools } from 'mugitu/devtools'

sequence({ repeat: -1, yoyo: true, defaults: { duration: 0.6, easing: 'inOut2' } })
  .tweenTo('.box', { y: -60, lag: 0.1 })
  .tweenTo('.box', { rotate: 180, scale: 0.8 }, '<0.2')
  .tweenTo('.box', { y: 0, rotate: 360, scale: 1 })

document.querySelector('#open').onclick = () => devtools.toggle()
```

Open the panel in the demo above and scrub the timeline while the three boxes loop. The same panel in your own page sits at the bottom of the window.

Two more tabs round it out: **Frame** plots the last 120 frames against the 16.6 ms budget and names the one layout read that happened outside the read phase; **Warnings** flags a selector that matched nothing, two tweens fighting over the same property, or a tween still moving an element that left the page — each with the file and line that made it.

## Nothing your visitors load

`mugitu/devtools` is its own import, 16.89 kB gz on top of the core. Nothing imports it for you, and nothing reads the URL on its own — you load it on your machine, or gate it behind a parameter you choose:

```js
if (new URLSearchParams(location.search).has('mugitu-devtools')) await import('mugitu/devtools')
```

Ship that, and only people who ask for the parameter ever download the panel. Everyone else gets the same bundle as before.

[Full API, the five tabs and their limits →](/docs/devtools)
