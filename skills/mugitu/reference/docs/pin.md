---
title: Pin
description: Hold an element in place while its scroll zone is active, with a spacer that keeps the layout and works without CSS changes.
group: Scroll
order: 2
import: import 'mugitu/pin'
size: +0.94 kB gz over core + scroll
---

## Pin

`mugitu/pin` adds the `pin` option to a scroll zone. The element stays fixed on screen from the zone's start to its end, then scrolls away with the page. You don't need to change your CSS.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

tweenTo('.intro h2', {
  scale: 1.5,
  scroll: {
    el: '.intro',
    pin: true,
    to: '+=800',
    attached: true
  }
})
```

`.intro` sticks to the top of the screen for 800 px of scrolling while the heading grows. Then it moves on with the page.

The demo below runs the same code with `to: '+=400'`, so it fits a small panel. Scroll inside it: `.intro` stays while the heading grows.

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<section class="intro panel"><h2>Pinned</h2></section>
<div class="space"></div>
<div class="space"></div>
```

```css demo
.intro { min-height: 240px }
h2 { font-size: 40px; margin: 0 }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/markers'

tweenTo('.intro h2', {
  scale: 1.5,
  scroll: {
    markers: true,
    el: '.intro',
    pin: true,
    to: '+=400',
    attached: true
  }
})
```

Pin needs `mugitu/scroll`. Using `pin` without importing `mugitu/pin` throws a clear error.

## How it works

1. The pinned element is wrapped in a `div.pin-spacer`. The spacer keeps the element's slot in the layout. It copies the element's margin, float, flex, grid and `z-index` values, so the layout around it does not move.
2. The spacer gets extra padding as long as the zone (`padding-bottom`, or `padding-right` with `axis: 'x'`). That is the room you scroll through while the element is held.
3. While the zone is active, the element becomes `position: fixed` with its measured `top`, `left`, `width` and `height`.
4. After the end, it goes back into the spacer, moved down by the zone's length with `translate`, so it continues from where it was held.
5. Inside a `scroller` other than the window, the element is not fixed: it follows the scroll with `translate`.

Everything is measured on refresh only: when the zone is created, when sizes change, or when you call `scrollZone.refresh()`.

## Options

These go in the same `scroll` object (or `scrollZone()` object) as the other [scroll options](/docs/scroll).

| option | type | default | what it does |
| --- | --- | --- | --- |
| `pin` | `true` \| element or selector | `false` | `true` pins the zone's `el`; an element or selector pins that element instead |
| `pinSpacing` | boolean | `true`, or `false` when the parent has `display: flex` | `false` adds no padding: the content after the element scrolls up underneath it |
| `pinReparent` | boolean | `false` | moves the element to `<body>` while it is pinned, carrying its computed style inline |
| `anticipatePin` | number | none | pins slightly early when you scroll fast, to avoid a visible jump; `1` is a good start |
| `inPin` | element or selector | none | on another zone: the pinned element it sits inside, so it is measured correctly |

With `pin`, the default `from` changes: the zone starts when the element's top meets the screen's top. Set `from` yourself to pin at another point.

```js
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'

// pinned 100 px below the top of the screen, for the height of .steps
scrollZone({
  el: '.steps',
  pin: '.steps .visual',
  from: { element: 'top', screen: 'top+=100' },
  to: { element: 'bottom', screen: 'bottom' }
})
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="space"></div>
<div class="steps"><div class="panel visual"><div class="box"></div></div><p>one</p><p>two</p><p>three</p></div>
<div class="space"></div>
```

```css demo
.steps { width: min(100%, 520px); flex: none }
.visual { min-height: 100px }
.steps p { height: 180px; margin: 0; font-size: 28px; font-weight: 800; color: #b3ae9f }
```

```js demo
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/markers'

// pinned 20 px below the top of the demo, for the height of .steps
scrollZone({
  markers: true,
  el: '.steps',
  pin: '.steps .visual',
  from: { element: 'top', screen: 'top+=20' },
  to: { element: 'bottom', screen: 'bottom' }
})
```

## The zone and revert

A pin belongs to its zone. The zone object (see [Scroll](/docs/scroll)) works as usual:

| method | what it does to the pin |
| --- | --- |
| `zone.refresh()` | unpins, measures the natural layout, then pins again where the scroll is |
| `zone.disable()` | removes the spacer and puts the element back |
| `zone.enable()` | wraps and measures again |
| `zone.kill()` / `zone.revert()` | removes the spacer for good |

On revert, only the styles the pin wrote are put back. Style written after the pin was made (by a tween, for example) stays. If the element had no `style` attribute before, it has none after.

## When an ancestor breaks `position: fixed`

An ancestor with `transform`, `filter` or `perspective` makes `position: fixed` behave like `absolute`. The pinned element then scrolls away. Use `pinReparent: true` to move it to `<body>` while it is pinned.

```js
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'

scrollZone({ el: '.card-stack', pin: true, to: '+=600', pinReparent: true })
```

Outside its parents the element can lose inherited styles, so its computed style is copied inline while it is away. Prefer removing the transform from the ancestor when you can.

## Recipes

### Horizontal scroll inside a pin

Pin the section and move the track sideways with the scroll. With four panels of `100vw`, `xPercent: -75` shows the last one at the end.

```js
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

tweenTo('.gallery .track', {
  xPercent: -75,
  easing: 'linear',
  scroll: {
    el: '.gallery',
    pin: true,
    to: '+=3000',
    attached: true
  }
})
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<section class="gallery"><div class="track"><b>1</b><b>2</b><b>3</b><b>4</b></div></section>
<div class="space"></div>
<div class="space"></div>
```

```css demo
.gallery { width: 100%; height: 240px; overflow: hidden; flex: none }
.track { display: flex; width: 400%; height: 100% }
.track b { flex: 1; display: grid; place-items: center; font-size: 64px; background: #fff447; color: #050505; border-right: 4px solid #050505 }
.track b:nth-child(even) { background: #e02bd1 }
```

```js demo
import { tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/markers'

tweenTo('.gallery .track', {
  xPercent: -75,
  easing: 'linear',
  scroll: {
    markers: true,
    el: '.gallery',
    pin: true,
    to: '+=1200',
    attached: true
  }
})
```

### A sequence while pinned

```js
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

sequence({ scroll: { el: '.chapter', pin: true, to: '+=1500', attached: true, anticipatePin: 1 } })
  .tweenFrom('.chapter .title', { y: 60, autoAlpha: 0 })
  .tweenFrom('.chapter .image', { scale: 0.8, autoAlpha: 0 }, '<0.2')
  .tweenTo('.chapter .title', { autoAlpha: 0 }, '+=0.5')
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<section class="chapter panel"><h2 class="title">Chapter</h2><div class="box pink image"></div></section>
<div class="space"></div>
<div class="space"></div>
```

```css demo
h2 { font-size: 40px; margin: 0 }
```

```js demo
import { sequence } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/markers'

sequence({ scroll: { markers: true, el: '.chapter', pin: true, to: '+=900', attached: true, anticipatePin: 1 } })
  .tweenFrom('.chapter .title', { y: 60, autoAlpha: 0 })
  .tweenFrom('.chapter .image', { scale: 0.4, autoAlpha: 0 }, '<0.2')
  .tweenTo('.chapter .title', { autoAlpha: 0 }, '+=0.5')
```

### Zones after or inside a pinned section

A zone measured inside a pinned section must know about the pin, or its positions are off by the pin's distance. Pass the pinned element as `inPin`.

```js
import { tweenFrom, tweenTo } from 'mugitu'
import 'mugitu/scroll'
import 'mugitu/pin'

tweenTo('.showcase .phone', { rotate: 10, scroll: { el: '.showcase', pin: true, to: '+=1000', attached: true } })

tweenFrom('.showcase .caption', {
  y: 30,
  autoAlpha: 0,
  scroll: { el: '.showcase .caption', inPin: '.showcase' }
})
```

### Overlapping cards

With `pinSpacing: false` the next card slides over the pinned one. A distance in `%` is a share of the screen height, measured again on every refresh.

```js
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'

document.querySelectorAll('.stack .card').forEach(card => {
  scrollZone({ el: card, pin: true, pinSpacing: false, to: '+=100%' })
})
```

```html demo
<p class="scroll-hint">scroll inside ↓</p>
<div class="stack"><div class="card">one</div><div class="card">two</div><div class="card">three</div></div>
<div class="space"></div>
```

```css demo
.stack { width: min(100%, 480px); flex: none }
.card { height: 100vh; display: grid; place-items: center; font-size: 44px; font-weight: 900; color: #050505; background: #fff447; border-radius: 16px }
.card:nth-child(2) { background: #e02bd1 }
.card:nth-child(3) { background: #f4f1e6 }
```

```js demo
import { scrollZone } from 'mugitu/scroll'
import 'mugitu/pin'
import 'mugitu/markers'

document.querySelectorAll('.stack .card').forEach(card => {
  scrollZone({ markers: true, el: card, pin: true, pinSpacing: false, to: '+=100%' })
})
```

## Tips

- Pin a wrapper, not the element you animate with `x`, `y` or `scale`. The pin writes `position`, `top`, `left`, size and `translate`; your tween writes `transform`. They don't clash, but a wrapper keeps the layout easier to reason about.
- Turn on `markers: true` (with `import 'mugitu/markers'`) while you build. It shows where each zone starts and ends.
- Create pins from top to bottom, in page order. Each pin changes the height of the page below it.

See it in a real layout → [steps that stay](/examples/pin/).

## Not supported

| feature | why | use instead |
| --- | --- | --- |
| Choosing between fixed and transform pinning by hand | chosen for you: fixed on the window, `translate` inside a scroller | `pinReparent` when an ancestor breaks `position: fixed` |
| Saving and restoring other inline styles around a pin | the pin restores what it wrote, and `scope().revert()` restores the rest | create the zone inside `scope()` |

## See also

- [Scroll](/docs/scroll): every zone option, events and snapping.
- [Sequence](/docs/sequence): several steps in one pinned zone.
- [Tween](/docs/tween).
